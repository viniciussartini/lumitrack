/**
 * UserEventHub — registro de listeners SSE por usuário, para qualquer evento
 * nomeado (generaliza o antigo `AlertNotifier`, que só sabia notificar
 * alertas). Usado hoje por dois eventos: `alert-firing` (AlertEvaluator) e
 * `notification` (idem, ao fechar um episódio). O evento `reading` continua
 * fora daqui — é por medidor, não por usuário, e já tem seu próprio
 * mecanismo em `IoTDataProcessor.addSampleListener`.
 *
 * Ciclo de vida de um listener:
 * 1. Cliente abre GET /api/iot/stream
 * 2. iot-stream.routes chama userEventHub.addListener(userId, fn)
 * 3. Qualquer parte do sistema chama userEventHub.emit(userId, evento, payload)
 * 4. O hub encontra os listeners do userId e os chama com (evento, payload)
 * 5. Quando o cliente desconecta, a função de cleanup remove o listener
 */

import { logger } from "@/shared/logger/logger.js"

export type UserEventListener = (event: string, payload: unknown) => void

interface Revalidation {
    listener: () => void
    sessionId: string | undefined
}

/** Distribui eventos às conexões SSE abertas de cada usuário, em memória. */
export class UserEventHub {
    private readonly listeners = new Map<string, Set<UserEventListener>>()
    private readonly revalidations = new Map<string, Set<Revalidation>>()

    /**
     * Registra um listener para o userId.
     * Retorna uma função de cleanup que remove o listener quando chamada.
     *
     * @param userId - Dono da conexão.
     * @param listener - Recebe nome e conteúdo de cada evento.
     * @returns Função que desfaz o registro.
     */
    addListener(userId: string, listener: UserEventListener): () => void {
        let userListeners = this.listeners.get(userId)

        if (!userListeners) {
            userListeners = new Set()
            this.listeners.set(userId, userListeners)
        }

        userListeners.add(listener)

        return () => {
            const set = this.listeners.get(userId)
            if (!set) return
            set.delete(listener)
            if (set.size === 0) {
                this.listeners.delete(userId)
            }
        }
    }

    /**
     * Emite um evento nomeado para todos os listeners do userId.
     * Fire-and-forget por listener: um listener quebrado não impede os demais.
     *
     * @param userId - Destinatário.
     * @param event - Nome do evento SSE.
     * @param payload - Conteúdo.
     */
    emit(userId: string, event: string, payload: unknown): void {
        const userListeners = this.listeners.get(userId)
        if (!userListeners || userListeners.size === 0) return

        for (const listener of userListeners) {
            try {
                listener(event, payload)
            } catch (err) {
                logger.error({ module: "UserEventHub", userId, event, err }, "Erro em listener SSE")
            }
        }
    }

    /**
     * Registra quem precisa conferir de novo o acesso do userId. Canal à parte
     * dos eventos: nada daqui é escrito no stream.
     *
     * @param userId - Conta observada.
     * @param listener - Chamado a cada pedido de conferência que o alcança.
     * @param sessionId - Sessão da conexão; sem ela, todo pedido da conta chega.
     * @returns Função que remove o registro.
     */
    addRevalidationListener(userId: string, listener: () => void, sessionId?: string): () => void {
        const registered = this.revalidations.get(userId) ?? new Set<Revalidation>()
        const entry = { listener, sessionId }
        this.revalidations.set(userId, registered.add(entry))

        return () => {
            registered.delete(entry)
            if (registered.size === 0 && this.revalidations.get(userId) === registered) {
                this.revalidations.delete(userId)
            }
        }
    }

    /**
     * Pede que as conexões do userId confiram já a sessão e os medidores, depois
     * de uma revogação ou de uma mudança no cadastro.
     *
     * @param userId - Conta afetada.
     * @param sessionIds - Sessões afetadas; sem elas, todas as da conta.
     */
    requestRevalidation(userId: string, sessionIds?: string[]): void {
        for (const { listener, sessionId } of this.revalidations.get(userId) ?? []) {
            if (sessionIds && sessionId && !sessionIds.includes(sessionId)) continue
            listener()
        }
    }

    /**
     * Retorna o número total de listeners ativos — útil para health checks e logs.
     *
     * @returns Conexões abertas, somando todos os usuários.
     */
    activeListenerCount(): number {
        let count = 0
        for (const set of this.listeners.values()) {
            count += set.size
        }
        return count
    }
}
