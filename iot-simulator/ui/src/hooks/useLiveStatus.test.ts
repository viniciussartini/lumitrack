import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { act, renderHook, waitFor } from "@testing-library/react"
import { useLiveStatus } from "@/hooks/useLiveStatus"
import { api } from "@/services/api"

vi.mock("@/services/api", () => ({ api: { createStreamTicket: vi.fn() } }))

type Listener = (event: { data: string }) => void

class FakeEventSource {
    static instances: FakeEventSource[] = []
    listeners: Record<string, Listener[]> = {}
    onerror: (() => void) | null = null
    closed = false

    constructor(public url: string) {
        FakeEventSource.instances.push(this)
    }

    addEventListener(type: string, listener: Listener): void {
        ;(this.listeners[type] ??= []).push(listener)
    }

    close(): void {
        this.closed = true
    }

    emit(type: string, data: unknown): void {
        for (const listener of this.listeners[type] ?? []) {
            listener({ data: JSON.stringify(data) })
        }
    }

    triggerError(): void {
        this.onerror?.()
    }
}

describe("useLiveStatus", () => {
    beforeEach(() => {
        FakeEventSource.instances = []
        vi.stubGlobal("EventSource", FakeEventSource)
        let issued = 0
        vi.mocked(api.createStreamTicket).mockImplementation(async () => ({
            ticket: `t${++issued}`,
        }))
    })

    afterEach(() => vi.useRealTimers())

    async function renderConnected() {
        const rendered = renderHook(() => useLiveStatus())
        await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1))
        return rendered
    }

    it("conecta com um ticket e atualiza networks a cada evento 'snapshot'", async () => {
        const { result } = await renderConnected()

        expect(FakeEventSource.instances[0]!.url).toBe("/api/status/stream?ticket=t1")
        expect(result.current.connected).toBe(false)
        expect(result.current.networks).toEqual([])

        const snapshot = [{ id: "net-1", name: "Casa Teste", devices: [] }]
        FakeEventSource.instances[0]!.emit("snapshot", snapshot)

        await waitFor(() => {
            expect(result.current.connected).toBe(true)
            expect(result.current.networks).toEqual(snapshot)
        })
    })

    it("marca connected como false quando o EventSource dispara erro", async () => {
        const { result } = await renderConnected()
        FakeEventSource.instances[0]!.emit("snapshot", [])
        await waitFor(() => expect(result.current.connected).toBe(true))

        FakeEventSource.instances[0]!.triggerError()

        await waitFor(() => expect(result.current.connected).toBe(false))
    })

    it("reabre com um ticket novo depois de um erro", async () => {
        vi.useFakeTimers()
        renderHook(() => useLiveStatus())
        await vi.advanceTimersByTimeAsync(0)

        FakeEventSource.instances[0]!.triggerError()
        await vi.advanceTimersByTimeAsync(5_000)

        expect(FakeEventSource.instances[0]!.closed).toBe(true)
        expect(FakeEventSource.instances[1]!.url).toBe("/api/status/stream?ticket=t2")
    })

    it("tenta de novo quando o ticket não sai", async () => {
        vi.useFakeTimers()
        vi.mocked(api.createStreamTicket).mockRejectedValueOnce(new Error("fora do ar"))
        renderHook(() => useLiveStatus())

        await vi.advanceTimersByTimeAsync(5_000)

        expect(FakeEventSource.instances).toHaveLength(1)
    })

    it("dá a conexão por perdida quando o sinal para, mesmo sem erro", async () => {
        vi.useFakeTimers()
        const { result } = renderHook(() => useLiveStatus())
        await vi.advanceTimersByTimeAsync(0)
        const source = FakeEventSource.instances[0]!
        await act(async () => source.emit("snapshot", []))

        await act(() => vi.advanceTimersByTimeAsync(10_000))
        await act(async () => source.emit("ping", {}))
        await act(() => vi.advanceTimersByTimeAsync(10_000))
        expect(result.current.connected).toBe(true)

        await act(() => vi.advanceTimersByTimeAsync(2_000))
        expect(result.current.connected).toBe(false)
        expect(source.closed).toBe(true)
    })

    it("fecha a conexão ao desmontar", async () => {
        const { unmount } = await renderConnected()
        const instance = FakeEventSource.instances[0]!

        expect(instance.closed).toBe(false)
        unmount()
        expect(instance.closed).toBe(true)
    })
})
