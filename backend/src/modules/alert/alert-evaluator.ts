/**
 * AlertEvaluator — avalia cada amostra elétrica recebida contra os alertas
 * por faixa de potência habilitados do medidor (singleton no server.ts,
 * registrado como listener de `IoTDataProcessor.addSampleListener`).
 *
 * Cache em memória `meterId → Alert[]` (só os habilitados), carregado no
 * boot (`loadCache`) e invalidado seletivamente pelo `AlertService` a cada
 * create/update/delete/toggle — o mesmo padrão de injeção de invalidação já
 * usado no restante do projeto (ex.: RBAC lido do banco a cada requisição).
 *
 * Anti-flapping por contagem de amostras consecutivas (não por tempo): abre
 * um episódio de disparo após N amostras seguidas fora da faixa, fecha após
 * M amostras seguidas dentro dela. Isso absorve ruído de curta duração sem
 * disparar/encerrar a cada amostra individual.
 */
import type { AlertRepository, AlertResponse } from "@/modules/alert/alert.repository.js"
import type { AlertTriggerEventRepository } from "@/modules/alert/alert-trigger-event.repository.js"
import { resolveMeterTarget, type MeterTargetRepos } from "@/modules/meter/meter-target.js"
import type { UserEventHub } from "@/shared/sse/user-event-hub.js"
import type { NotificationStore } from "@/shared/notifications/notification-store.js"
import { logger } from "@/shared/logger/logger.js"

// 3 amostras fora abrem o episódio, 5 amostras dentro o fecham —
// assimetria proposital, é mais barato continuar "em alerta" por mais um
// pouco do que apagar e reacender à toa.
const OPEN_AFTER_CONSECUTIVE_OUTSIDE = 3
const CLOSE_AFTER_CONSECUTIVE_INSIDE = 5

interface EpisodeState {
    alertId: string
    userId: string
    meterId: string
    alertName: string
    /** Lado vigiado quando a contagem começou. */
    onlyAbove: boolean
    outsideStreak: number
    insideStreak: number
    firing: boolean
    /** Gravação do evento em andamento: o episódio não aceita amostras nem outro fechamento. */
    closing: boolean
    startedAt: Date | undefined
    minPowerW: number
    maxPowerW: number
    sumPowerW: number
    sampleCount: number
}

export type FiringAlert = {
    alertId: string
    meterId: string
    alertName: string
    startedAt: Date
}

/**
 * Avalia cada amostra contra os alertas do medidor e mantém em memória os episódios em
 * andamento: um disparo começa, dura e se encerra.
 */
export class AlertEvaluator {
    private readonly cache = new Map<string, AlertResponse[]>() // meterId → alertas habilitados
    private readonly episodes = new Map<string, EpisodeState>() // alertId → episódio em andamento

    /**
     * @param alertRepository - Alertas habilitados.
     * @param alertTriggerEventRepository - Histórico dos disparos.
     * @param meterTargetRepos - Dono e alvo de cada medidor.
     * @param userEventHub - Avisos em tempo real.
     * @param notificationStore - Notificações do sino.
     */
    constructor(
        private readonly alertRepository: AlertRepository,
        private readonly alertTriggerEventRepository: AlertTriggerEventRepository,
        private readonly meterTargetRepos: MeterTargetRepos,
        private readonly userEventHub: UserEventHub,
        private readonly notificationStore: NotificationStore,
    ) {}

    /**
     * Popula o cache inteiro — chamado uma vez no boot do servidor, antes de restaurar
     * as conexões IoT (para não perder avaliação das primeiras amostras que chegarem).
     */
    async loadCache(): Promise<void> {
        const alerts = await this.alertRepository.findAllEnabled()
        this.cache.clear()
        for (const alert of alerts) {
            const list = this.cache.get(alert.meterId) ?? []
            list.push(alert)
            this.cache.set(alert.meterId, list)
        }
    }

    /**
     * Recarrega só os alertas de um medidor — chamado pelo AlertService após
     * create/update/delete/toggle. Se um alerta em disparo for desabilitado ou trocar o
     * lado vigiado, o episódio é encerrado imediatamente (persiste o evento e notifica),
     * em vez de continuar sob uma regra que não vale mais. A contagem feita sob essa
     * regra é descartada junto.
     *
     * @param meterId - Medidor cujos alertas mudaram.
     */
    async invalidateMeter(meterId: string): Promise<void> {
        const alerts = await this.alertRepository.findAllEnabledByMeter(meterId)
        if (alerts.length === 0) {
            this.cache.delete(meterId)
        } else {
            this.cache.set(meterId, alerts)
        }

        const sides = new Map(alerts.map((a) => [a.id, a.onlyAbove]))
        for (const [alertId, state] of this.episodes) {
            if (state.meterId === meterId && sides.get(alertId) !== state.onlyAbove) {
                if (state.firing) await this.closeEpisode(state, new Date())
                this.episodes.delete(alertId)
            }
        }
    }

    /**
     * Alerta excluído: os eventos saíram do banco junto com ele, então o episódio é
     * descartado sem persistir o encerramento.
     *
     * @param alertId - Alerta excluído.
     */
    forgetAlert(alertId: string): void {
        this.episodes.delete(alertId)
    }

    /**
     * Medidor excluído: os alertas e os eventos saíram do banco junto com ele, então os
     * episódios são descartados sem persistir o encerramento.
     *
     * @param meterId - Medidor excluído.
     */
    forgetMeter(meterId: string): void {
        this.cache.delete(meterId)
        for (const [alertId, state] of this.episodes) {
            if (state.meterId === meterId) this.episodes.delete(alertId)
        }
    }

    /**
     * Aplica os alertas do medidor a uma amostra. Não propaga erro, para não interromper
     * a ingestão.
     *
     * @param meterId - Medidor que enviou a amostra.
     * @param powerW - Potência lida, em W.
     * @param at - Instante da amostra.
     */
    async evaluate(meterId: string, powerW: number, at: Date): Promise<void> {
        const alerts = this.cache.get(meterId)
        if (!alerts || alerts.length === 0) return

        for (const alert of alerts) {
            try {
                await this.evaluateAlert(alert, powerW, at)
            } catch (err) {
                // Um alerta com erro não deve impedir a avaliação dos demais
                // nem derrubar o pipeline de ingestão (mesmo raciocínio do
                // IoTDataProcessor: código de worker não propaga exceção).
                logger.error(
                    { module: "AlertEvaluator", alertId: alert.id, err },
                    "Erro ao avaliar alerta",
                )
            }
        }
    }

    /**
     * Diz se o alerta está disparado agora.
     *
     * @param alertId - Alerta consultado.
     * @returns `true` enquanto o episódio estiver aberto.
     */
    isFiring(alertId: string): boolean {
        return !!this.episodes.get(alertId)?.firing
    }

    /**
     * Lista os disparos em andamento de um usuário, para a tela que abre depois do
     * início.
     *
     * @param userId - Dono.
     * @returns Um item por alerta disparado.
     */
    getFiringByUser(userId: string): FiringAlert[] {
        const result: FiringAlert[] = []
        for (const [alertId, state] of this.episodes) {
            if (state.firing && state.userId === userId) {
                result.push({
                    alertId,
                    meterId: state.meterId,
                    alertName: state.alertName,
                    startedAt: state.startedAt!,
                })
            }
        }
        return result
    }

    // Devolve o acompanhamento do alerta, criando um na primeira amostra.
    private episodeFor(alert: AlertResponse, powerW: number): EpisodeState {
        const existing = this.episodes.get(alert.id)
        if (existing) return existing

        const state: EpisodeState = {
            alertId: alert.id,
            userId: alert.userId,
            meterId: alert.meterId,
            alertName: alert.name,
            onlyAbove: alert.onlyAbove,
            outsideStreak: 0,
            insideStreak: 0,
            firing: false,
            closing: false,
            startedAt: undefined,
            minPowerW: powerW,
            maxPowerW: powerW,
            sumPowerW: 0,
            sampleCount: 0,
        }
        this.episodes.set(alert.id, state)
        return state
    }

    private async evaluateAlert(alert: AlertResponse, powerW: number, at: Date): Promise<void> {
        const referenceW = alert.referencePowerKw * 1000
        const tolerance = alert.tolerancePercent / 100
        const minW = referenceW * (1 - tolerance)
        const maxW = referenceW * (1 + tolerance)
        const outside = powerW > maxW || (!alert.onlyAbove && powerW < minW)

        const state = this.episodeFor(alert, powerW)

        if (state.closing) return

        // Mantém o snapshot do nome atualizado (pode ter sido renomeado).
        state.alertName = alert.name

        if (outside) {
            state.outsideStreak += 1
            state.insideStreak = 0
        } else {
            state.insideStreak += 1
            state.outsideStreak = 0
        }

        if (!state.firing) {
            if (state.outsideStreak >= OPEN_AFTER_CONSECUTIVE_OUTSIDE) {
                state.firing = true
                state.startedAt = at
                state.minPowerW = powerW
                state.maxPowerW = powerW
                state.sumPowerW = powerW
                state.sampleCount = 1

                this.userEventHub.emit(alert.userId, "alert-firing", {
                    type: "start",
                    alertId: alert.id,
                    alertName: alert.name,
                    meterId: alert.meterId,
                    startedAt: state.startedAt,
                })
            }
            return
        }

        // Episódio em andamento — acumula estatísticas da faixa.
        state.minPowerW = Math.min(state.minPowerW, powerW)
        state.maxPowerW = Math.max(state.maxPowerW, powerW)
        state.sumPowerW += powerW
        state.sampleCount += 1

        if (state.insideStreak >= CLOSE_AFTER_CONSECUTIVE_INSIDE) {
            await this.closeEpisode(state, at)
        }
    }

    // Fecha o episódio: persiste o AlertTriggerEvent, emite alert-firing (end)
    // e SÓ ENTÃO cria a notificação — ordem exigida pelo plano (4.1).
    private async closeEpisode(state: EpisodeState, endedAt: Date): Promise<void> {
        if (state.closing) return

        const startedAt = state.startedAt!
        const durationSeconds = Math.max(
            0,
            Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
        )
        const avgPowerW = state.sumPowerW / state.sampleCount

        // Se a gravação falhar, o episódio segue em disparo e a próxima amostra
        // dentro da faixa tenta de novo.
        state.closing = true
        try {
            await this.alertTriggerEventRepository.create({
                alertId: state.alertId,
                startedAt,
                endedAt,
                durationSeconds,
                minPowerW: state.minPowerW,
                maxPowerW: state.maxPowerW,
                avgPowerW,
                sampleCount: state.sampleCount,
            })
        } finally {
            state.closing = false
        }

        // Reseta o episódio assim que o evento existe, para uma falha adiante
        // não o gravar outra vez. O alerta não desarma: um novo ciclo pode
        // abrir a qualquer momento enquanto o medidor continuar reportando.
        state.firing = false
        state.outsideStreak = 0
        state.insideStreak = 0
        state.startedAt = undefined

        this.userEventHub.emit(state.userId, "alert-firing", {
            type: "end",
            alertId: state.alertId,
            alertName: state.alertName,
            meterId: state.meterId,
            startedAt,
            endedAt,
        })

        const target = await resolveMeterTarget(this.meterTargetRepos, state.meterId)
        const notification = this.notificationStore.add(state.userId, {
            sourceId: state.alertId,
            sourceType: "ALERT",
            alertName: state.alertName,
            meterId: state.meterId,
            targetType: target?.targetType ?? "PROPERTY",
            targetPath: target?.targetPath ?? "/",
            message: `Alerta "${state.alertName}" foi disparado. Clique aqui para ver.`,
        })
        this.userEventHub.emit(state.userId, "notification", notification)
    }
}
