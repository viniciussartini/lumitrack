import { useEffect, useState } from "react"
import { api, reportSessionLost } from "@/services/api"
import type { NetworkSnapshot } from "@/types"

const RECONNECT_DELAY_MS = 5_000
// O simulador manda um sinal a cada 5 segundos; sem dois seguidos, caiu.
const SILENCE_LIMIT_MS = 12_000

export interface LiveStatus {
    networks: NetworkSnapshot[]
    connected: boolean
    /** Ainda sem o primeiro estado e sem falha que o explique. */
    connecting: boolean
    /** Instante do último estado recebido, ou `null` antes do primeiro. */
    receivedAt: number | null
}

interface StatusHandlers {
    onSnapshot: (networks: NetworkSnapshot[]) => void
    onDisconnect: () => void
}

// O EventSource não informa por que caiu, e sozinho ele insistiria mesmo sem
// sessão. Por isso, a cada queda, fecha, confere a sessão e só então reabre.
function connectStatusStream({ onSnapshot, onDisconnect }: StatusHandlers): () => void {
    let source: EventSource | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let silence: ReturnType<typeof setTimeout> | undefined
    let closed = false

    function expectSignal(): void {
        clearTimeout(silence)
        silence = setTimeout(reconnectLater, SILENCE_LIMIT_MS)
    }

    function reconnectLater(): void {
        clearTimeout(silence)
        source?.close()
        onDisconnect()
        if (!closed) retry = setTimeout(() => void open(), RECONNECT_DELAY_MS)
    }

    async function open(): Promise<void> {
        try {
            const session = await api.getSession()
            if (closed) return
            if (!session) {
                reportSessionLost()
                return
            }
            source = new EventSource("/api/status/stream")
            expectSignal()
            source.addEventListener("ping", expectSignal)
            source.addEventListener("snapshot", (event) => {
                expectSignal()
                onSnapshot(JSON.parse((event as MessageEvent).data) as NetworkSnapshot[])
            })
            source.onerror = reconnectLater
        } catch {
            reconnectLater()
        }
    }

    void open()

    return () => {
        closed = true
        clearTimeout(retry)
        clearTimeout(silence)
        source?.close()
    }
}

/**
 * Consome GET /api/status/stream (SSE) — o servidor reenvia o snapshot
 * completo a cada mudança, então não há necessidade de merge/diff local,
 * nem de polling: `networks` sempre reflete o estado atual do simulador.
 *
 * Usa o EventSource nativo do browser, autenticado pelo cookie de sessão.
 *
 * @returns O snapshot atual das redes/devices e se o stream SSE está conectado.
 */
export function useLiveStatus(): LiveStatus {
    const [networks, setNetworks] = useState<NetworkSnapshot[]>([])
    const [connected, setConnected] = useState(false)
    const [dropped, setDropped] = useState(false)
    const [receivedAt, setReceivedAt] = useState<number | null>(null)

    useEffect(
        () =>
            connectStatusStream({
                onSnapshot: (snapshot) => {
                    setConnected(true)
                    setNetworks(snapshot)
                    setReceivedAt(Date.now())
                },
                onDisconnect: () => {
                    setConnected(false)
                    setDropped(true)
                },
            }),
        [],
    )

    const connecting = receivedAt === null && !dropped

    return { networks, connected, connecting, receivedAt }
}
