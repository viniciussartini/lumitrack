import {
    fetchEventSource,
    EventStreamContentType,
    type EventSourceMessage,
} from "@microsoft/fetch-event-source"
import type { Notification } from "@/types/notification.types"

/**
 * URL do endpoint SSE do backend — `iot-stream.routes.ts` montado em
 * `/api/iot`, rota `GET /stream`. Sempre na mesma origem: o cookie de sessão
 * acompanha a conexão.
 */
const SSE_URL = "/api/iot/stream"

// Insistir depressa contra um 429 só consome o limite de requisições.
const LIMITED_RECONNECT_DELAY_MS = 30_000
const TOO_MANY_REQUESTS = 429

/** Limite de streams ou de requisições atingido: passageiro, pede mais espera. */
class StreamLimitError extends Error {
    constructor() {
        super(`SSE failed to open: HTTP ${TOO_MANY_REQUESTS}`)
        this.name = "StreamLimitError"
    }
}

/**
 * Contrato de eventos (ver backend/src/modules/iot/iot-stream.routes.ts):
 *   connected     { meterCount }
 *   reading       { meterId, voltage, current, powerW, powerFactor, receivedAt,
 *                    ...grandezas por fase opcionais (ADR-0022) }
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
    powerFactor: number
    receivedAt: string
}

export interface AlertFiringPayload {
    type: "start" | "end"
    alertId: string
    alertName: string
    meterId: string
    startedAt: string
    endedAt?: string
}

export interface AppStreamOptions {
    onConnected?: (payload: ConnectedPayload) => void
    onReading?: (payload: ReadingPayload) => void
    onAlertFiring?: (payload: AlertFiringPayload) => void
    onNotification?: (payload: Notification) => void
    /**
     * Erros de parsing/conexão. NÃO fatal por padrão — a lib reconecta
     * sozinha, exceto quando o erro é FatalStreamError (401 ou content-type
     * inválido).
     */
    onError?: (error: unknown) => void
    onOpen?: () => void
}

/**
 * Sentinela: erro lançado pelo onopen quando a resposta inicial é
 * inválida. `fetch-event-source` trata como fatal e NÃO retenta.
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
        onopen: async (response) => {
            if (
                response.ok &&
                response.headers.get("content-type")?.startsWith(EventStreamContentType)
            ) {
                onOpen?.()
                return
            }
            if (response.status === TOO_MANY_REQUESTS) throw new StreamLimitError()
            throw new FatalStreamError(`SSE failed to open: HTTP ${response.status}`)
        },
    }
}

// A própria biblioteca reconecta. O cookie de sessão acompanha cada tentativa,
// então não há nada a renovar entre elas.
function connect(
    controller: AbortController,
    handlers: StreamHandlers,
    onError: ((error: unknown) => void) | undefined,
): void {
    fetchEventSource(SSE_URL, {
        signal: controller.signal,
        headers: { Accept: "text/event-stream" },
        credentials: "include",
        openWhenHidden: true,
        ...handlers,
        onerror: (err) => {
            onError?.(err)
            if (err instanceof FatalStreamError) {
                throw err
            }
            // undefined mantém o intervalo padrão da biblioteca.
            return err instanceof StreamLimitError ? LIMITED_RECONNECT_DELAY_MS : undefined
        },
    }).catch((err) => {
        if (controller.signal.aborted) return
        onError?.(err)
    })
}

export const createAppStream = (options: AppStreamOptions): (() => void) => {
    const controller = new AbortController()

    connect(controller, buildHandlers(options), options.onError)

    return () => {
        controller.abort()
    }
}
