import {
    fetchEventSource,
    EventStreamContentType,
    type EventSourceMessage,
} from "@microsoft/fetch-event-source"
import { isAxiosError } from "axios"
import { ensureFreshSession } from "@/services/api"
import type { Notification } from "@/types/notification.types"

/**
 * URL do endpoint SSE do backend — `iot-stream.routes.ts` montado em
 * `/api/iot`, rota `GET /stream`. Sempre na mesma origem: o cookie de sessão
 * acompanha a conexão.
 */
const SSE_URL = "/api/iot/stream"

// Insistir depressa contra um limite atingido ou um servidor fora do ar só
// consome requisições.
const SLOW_RECONNECT_DELAY_MS = 30_000
const FIRST_NETWORK_RETRY_MS = 1000
const UNAUTHORIZED = 401
const FORBIDDEN = 403
const TOO_MANY_REQUESTS = 429
const SERVER_ERROR = 500

/** Falha passageira (limite, servidor ou rede fora): pede mais espera. */
class StreamUnavailableError extends Error {
    constructor(reason: string) {
        super(`SSE failed to open: ${reason}`)
        this.name = "StreamUnavailableError"
    }
}

/** Teto de streams da conta atingido. */
class StreamLimitError extends StreamUnavailableError {}

/** A conexão pode ser refeita já, no intervalo padrão da biblioteca. */
class StreamRetryError extends Error {
    constructor(reason: string) {
        super(`SSE reconnecting: ${reason}`)
        this.name = "StreamRetryError"
    }
}

/**
 * Contrato de eventos (ver backend/src/modules/iot/iot-stream.routes.ts):
 *   connected     { meterCount }
 *   reading       { meterId, voltage, current, powerW, receivedAt }; o medidor
 *                    de `?detail=` leva também `powerFactor` e as grandezas por
 *                    fase (ADR-0022)
 *   alert-firing  { type: "start"|"end", alertId, alertName, meterId, startedAt, endedAt? }
 *   notification  { ...Notification }
 */
const EVENT_CONNECTED = "connected"
const EVENT_READING = "reading"
const EVENT_ALERT_FIRING = "alert-firing"
const EVENT_NOTIFICATION = "notification"

export interface ConnectedPayload {
    meterCount: number
}

/**
 * Grandezas por fase (ADR-0022) — opcionais porque nem todo medidor as
 * mede; ausência é exibida como tal na UI, nunca como 0. `voltageUnbalance`
 * é sempre calculado no
 * backend a partir das 3 fases de tensão da própria amostra; não existe
 * campo de corrente de neutro (o medidor-alvo não mede nem permite
 * derivar com confiança).
 */
export interface OptionalElectricalFields {
    voltagePhaseA?: number
    voltagePhaseB?: number
    voltagePhaseC?: number
    voltageUnbalance?: number
    currentPhaseA?: number
    currentPhaseB?: number
    currentPhaseC?: number
    activePowerPhaseA?: number
    activePowerPhaseB?: number
    activePowerPhaseC?: number
    reactivePowerVar?: number
    apparentPowerVa?: number
    frequencyHz?: number
    powerFactorPhaseA?: number
    powerFactorPhaseB?: number
    powerFactorPhaseC?: number
    thdVoltagePhaseA?: number
    thdVoltagePhaseB?: number
    thdVoltagePhaseC?: number
    thdCurrentPhaseA?: number
    thdCurrentPhaseB?: number
    thdCurrentPhaseC?: number
}

export interface ReadingPayload extends OptionalElectricalFields {
    meterId: string
    voltage: number
    current: number
    powerW: number
    /** Só vem no medidor cujo detalhe foi pedido, como as grandezas por fase. */
    powerFactor?: number
    receivedAt: string
}

export type DetailedReadingPayload = ReadingPayload & { powerFactor: number }

export const isDetailedReading = (reading: ReadingPayload): reading is DetailedReadingPayload =>
    reading.powerFactor !== undefined

export interface AlertFiringPayload {
    type: "start" | "end"
    alertId: string
    alertName: string
    meterId: string
    startedAt: string
    endedAt?: string
}

export interface AppStreamOptions {
    /** Medidor que deve chegar com todas as grandezas. */
    detailMeterId?: string | undefined
    onConnected?: (payload: ConnectedPayload) => void
    onReading?: (payload: ReadingPayload) => void
    onAlertFiring?: (payload: AlertFiringPayload) => void
    onNotification?: (payload: Notification) => void
    /**
     * Erros de parsing/conexão. NÃO fatal por padrão — a lib reconecta
     * sozinha, exceto quando o erro é FatalStreamError (sessão encerrada ou
     * resposta que não é um event-stream).
     */
    onError?: (error: unknown) => void
    onOpen?: () => void
}

/**
 * Sentinela: não adianta tentar de novo. O `onerror` a relança, e
 * `fetch-event-source` desiste da conexão.
 */
class FatalStreamError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "FatalStreamError"
    }
}

function parseAndDispatch<T>(
    raw: string,
    dispatch: ((payload: T) => void) | undefined,
    onError: ((error: unknown) => void) | undefined,
): void {
    if (!dispatch) return
    try {
        dispatch(JSON.parse(raw) as T)
    } catch (parseError) {
        onError?.(parseError)
    }
}

// Só a recusa do servidor encerra o stream; uma renovação que falha por rede,
// limite ou erro interno é tentada de novo.
async function renewSession(): Promise<void> {
    try {
        await ensureFreshSession()
    } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined
        if (status === UNAUTHORIZED || status === FORBIDDEN) {
            throw new FatalStreamError("SSE session ended")
        }
        throw new StreamUnavailableError("session renewal failed")
    }
}

// O token de acesso vence com a página aberta, e o 401 renova a sessão uma vez.
// Outro 401 antes de uma abertura bem-sucedida significa que renovar não basta.
function buildOpenHandler(onOpen: (() => void) | undefined): StreamHandlers["onopen"] {
    let renewed = false

    return async (response) => {
        if (
            response.ok &&
            response.headers.get("content-type")?.startsWith(EventStreamContentType)
        ) {
            renewed = false
            onOpen?.()
            return
        }

        const { status } = response
        if (status === TOO_MANY_REQUESTS) throw new StreamLimitError(`HTTP ${status}`)
        if (status >= SERVER_ERROR) throw new StreamUnavailableError(`HTTP ${status}`)
        if (status === UNAUTHORIZED && !renewed) {
            await renewSession()
            renewed = true
            throw new StreamRetryError("session renewed")
        }
        throw new FatalStreamError(`SSE failed to open: HTTP ${status}`)
    }
}

/**
 * Abre uma conexão SSE única com o backend, despachando por nome de evento.
 * Substitui `createAlertStream` — o contrato deixou de ter um único evento
 * `alert` e passou a ter `connected`/`reading`/`alert-firing`/`notification`.
 *
 * `openWhenHidden: true` — leituras/alertas em tempo real devem continuar
 * chegando mesmo com a aba em background (o RealTimeCard e o WarningBadge
 * são exatamente para serem vistos quando o usuário volta à aba).
 *
 * Retorna uma função de cleanup que aborta a conexão.
 */
interface StreamHandlers {
    onmessage: (event: EventSourceMessage) => void
    onopen: (response: Response) => Promise<void>
    onclose: () => void
}

function buildHandlers(options: AppStreamOptions): StreamHandlers {
    const { onConnected, onReading, onAlertFiring, onNotification, onError, onOpen } = options

    return {
        onmessage: (event) => {
            switch (event.event) {
                case EVENT_CONNECTED:
                    parseAndDispatch(event.data, onConnected, onError)
                    return
                case EVENT_READING:
                    parseAndDispatch(event.data, onReading, onError)
                    return
                case EVENT_ALERT_FIRING:
                    parseAndDispatch(event.data, onAlertFiring, onError)
                    return
                case EVENT_NOTIFICATION:
                    parseAndDispatch(event.data, onNotification, onError)
                    return
                default:
                    // Keep-alive (":") e eventos desconhecidos são ignorados.
                    return
            }
        },
        onopen: buildOpenHandler(onOpen),
        // O servidor encerra a resposta quando o token vence, e a biblioteca
        // só reconecta se o encerramento virar erro.
        onclose: () => {
            throw new StreamRetryError("closed by server")
        },
    }
}

// Espera antes da próxima tentativa; `undefined` mantém o intervalo padrão da
// biblioteca. Sem rede não há resposta que diga quanto esperar, então a espera
// dobra a cada falha seguida, até o intervalo lento.
function createRetryPolicy(): {
    delayFor: (error: unknown) => number | undefined
    reset: () => void
} {
    let failures = 0
    let limitHits = 0

    return {
        delayFor: (error) => {
            // Ao reabrir o stream, a vaga da conexão anterior pode ainda não
            // ter sido liberada no servidor: a primeira nova tentativa é curta.
            if (error instanceof StreamLimitError && limitHits++ === 0) {
                return FIRST_NETWORK_RETRY_MS
            }
            if (error instanceof StreamUnavailableError) return SLOW_RECONNECT_DELAY_MS
            if (error instanceof StreamRetryError) return undefined
            const delay = FIRST_NETWORK_RETRY_MS * 2 ** failures++
            return Math.min(delay, SLOW_RECONNECT_DELAY_MS)
        },
        reset: () => {
            failures = 0
            limitHits = 0
        },
    }
}

// A própria biblioteca reconecta, e o cookie de sessão vigente acompanha cada
// tentativa.
function connect(
    url: string,
    controller: AbortController,
    handlers: StreamHandlers,
    onError: ((error: unknown) => void) | undefined,
): void {
    const retry = createRetryPolicy()

    fetchEventSource(url, {
        signal: controller.signal,
        headers: { Accept: "text/event-stream" },
        credentials: "include",
        openWhenHidden: true,
        ...handlers,
        onopen: async (response) => {
            await handlers.onopen(response)
            retry.reset()
        },
        onerror: (err) => {
            onError?.(err)
            if (err instanceof FatalStreamError) {
                throw err
            }
            return retry.delayFor(err)
        },
    }).catch((err) => {
        if (controller.signal.aborted) return
        onError?.(err)
    })
}

export const createAppStream = (options: AppStreamOptions): (() => void) => {
    const controller = new AbortController()

    const { detailMeterId } = options
    const url = detailMeterId ? `${SSE_URL}?detail=${encodeURIComponent(detailMeterId)}` : SSE_URL

    connect(url, controller, buildHandlers(options), options.onError)

    return () => {
        controller.abort()
    }
}
