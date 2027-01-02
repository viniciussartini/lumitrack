// ─────────────────────────────────────────────────────────────────────────────
// reconnectBackoff — novas tentativas de conexão com backoff exponencial.
// Cobre a conexão inicial que falhou (IoTConnectionManager) e o transporte que
// caiu depois de conectado (polling ficando "não saudável" via PollingLoop, ou
// o evento de close/error nos protocolos orientados a evento).
// ─────────────────────────────────────────────────────────────────────────────

import { logger } from "@/shared/logger/logger.js"

// No teto de 30 s, um aviso a cada vinte falhas dá um a cada dez minutos.
const ATTEMPTS_PER_WARNING = 20

export interface ReconnectBackoffOptions {
    meterId: string
    moduleTag: string
    reconnect: () => Promise<void>
    // Interrompe as tentativas — true depois de um disconnect() intencional,
    // para uma reconexão em andamento não reviver uma conexão que o usuário
    // pediu para parar.
    isStopped: () => boolean
    baseDelayMs?: number
    maxDelayMs?: number
}

/**
 * Delay = min(baseDelayMs × 2^(tentativa-1), maxDelayMs). Tentativa 1 = delay base (ex.:
 * 1s), dobrando a cada falha até o teto (ex.: 30s) — evita tanto martelar um dispositivo
 * temporariamente fora do ar quanto esperar tempo demais para retomar um que já voltou.
 *
 * @param options - Como reconectar e quando desistir.
 */
export function scheduleReconnect(options: ReconnectBackoffOptions): void {
    const baseDelayMs = options.baseDelayMs ?? 1000
    const maxDelayMs = options.maxDelayMs ?? 30_000
    let attempt = 0

    const attemptReconnect = (): void => {
        if (options.isStopped()) {
            return
        }

        attempt += 1
        const delayMs = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs)

        setTimeout(() => {
            if (options.isStopped()) {
                return
            }

            options.reconnect().catch((err: unknown) => {
                // A queda já foi registrada como erro por quem agendou.
                const level = attempt % ATTEMPTS_PER_WARNING === 1 ? "warn" : "debug"
                logger[level](
                    { module: options.moduleTag, meterId: options.meterId, attempt, err },
                    "Tentativa de reconexão falhou",
                )
                attemptReconnect()
            })
        }, delayMs)
    }

    attemptReconnect()
}

export interface CleanupThenReconnectOptions extends ReconnectBackoffOptions {
    cleanup: () => Promise<void>
}

/**
 * Encerra a conexão morta antes de agendar a reconexão — usado pelos adaptadores de
 * polling em `onUnhealthy`. A reconexão precisa ser agendada mesmo se o `cleanup()`
 * falhar (ex.: `plc.disconnect()`/`client.Disconnect()` rejeitando/lançando porque o
 * transporte já está morto, o cenário mais comum de chegar aqui) — sem o `.catch`, a
 * rejeição não tratada podia derrubar o processo inteiro e, de quebra, a reconexão nunca
 * era agendada.
 *
 * @param options - Além da reconexão, como encerrar a conexão morta.
 */
export function cleanupThenReconnect(options: CleanupThenReconnectOptions): void {
    options
        .cleanup()
        .catch((err: unknown) => {
            logger.error(
                { module: options.moduleTag, meterId: options.meterId, err },
                "Falha ao limpar conexão antes de reconectar — reconectando mesmo assim",
            )
        })
        .finally(() => {
            scheduleReconnect(options)
        })
}
