import { useEffect, useState } from "react"
import { api } from "@/services/api"
import type { NetworkSnapshot } from "@/types"

const RECONNECT_DELAY_MS = 5_000

export interface LiveStatus {
    networks: NetworkSnapshot[]
    connected: boolean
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
    let closed = false

    function reconnectLater(): void {
        source?.close()
        onDisconnect()
        if (!closed) retry = setTimeout(() => void open(), RECONNECT_DELAY_MS)
    }

    async function open(): Promise<void> {
        try {
            const { ticket } = await api.createStreamTicket()
            if (closed) return
            source = new EventSource(`/api/status/stream?ticket=${encodeURIComponent(ticket)}`)
            source.addEventListener("snapshot", (event) => {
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

    useEffect(
        () =>
            connectStatusStream({
                onSnapshot: (snapshot) => {
                    setConnected(true)
                    setNetworks(snapshot)
                },
                onDisconnect: () => setConnected(false),
            }),
        [],
    )

    return { networks, connected }
}
