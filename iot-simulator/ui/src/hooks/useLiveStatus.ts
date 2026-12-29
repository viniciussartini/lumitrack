import { useEffect, useState } from "react"
import { api } from "@/services/api"
import type { NetworkSnapshot } from "@/types"

const RECONNECT_DELAY_MS = 5_000
// O simulador manda um sinal a cada 5 segundos; sem dois seguidos, caiu.
const SILENCE_LIMIT_MS = 12_000

export interface LiveStatus {
    networks: NetworkSnapshot[]
    connected: boolean
    /** Instante do último estado recebido, ou `null` antes do primeiro. */
    receivedAt: number | null
}

interface StatusHandlers {
    onSnapshot: (networks: NetworkSnapshot[]) => void
    onDisconnect: () => void
}

// Cada ticket abre uma conexão só, então a reconexão automática do
// EventSource não serve: a cada queda, fecha, pede outro ticket e reabre.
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
            const { ticket } = await api.createStreamTicket()
            if (closed) return
            source = new EventSource(`/api/status/stream?ticket=${encodeURIComponent(ticket)}`)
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
 * Usa o EventSource nativo do browser, autenticado por um ticket de uso único
 * na URL, já que ele não envia cabeçalho.
 *
 * @returns O snapshot atual das redes/devices e se o stream SSE está conectado.
 */
export function useLiveStatus(): LiveStatus {
    const [networks, setNetworks] = useState<NetworkSnapshot[]>([])
    const [connected, setConnected] = useState(false)
    const [receivedAt, setReceivedAt] = useState<number | null>(null)

    useEffect(
        () =>
            connectStatusStream({
                onSnapshot: (snapshot) => {
                    setConnected(true)
                    setNetworks(snapshot)
                    setReceivedAt(Date.now())
                },
                onDisconnect: () => setConnected(false),
            }),
        [],
    )

    return { networks, connected, receivedAt }
}
