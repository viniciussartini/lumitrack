import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { act, renderHook, waitFor } from "@testing-library/react"
import { useLiveStatus } from "@/hooks/useLiveStatus"
import { api, reportSessionLost } from "@/services/api"
import { FakeEventSource } from "@/tests/fakeEventSource"

vi.mock("@/services/api", () => ({
    api: { getSession: vi.fn() },
    reportSessionLost: vi.fn(),
}))

describe("useLiveStatus", () => {
    beforeEach(() => {
        FakeEventSource.instances = []
        vi.stubGlobal("EventSource", FakeEventSource)
        vi.clearAllMocks()
        vi.mocked(api.getSession).mockResolvedValue({ expiresAt: 1 })
    })

    afterEach(() => vi.useRealTimers())

    async function renderConnected() {
        const rendered = renderHook(() => useLiveStatus())
        await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1))
        return rendered
    }

    it("conecta e atualiza networks a cada evento 'snapshot'", async () => {
        const { result } = await renderConnected()

        expect(FakeEventSource.instances[0]!.url).toBe("/api/status/stream")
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

    it("reabre depois de um erro", async () => {
        vi.useFakeTimers()
        renderHook(() => useLiveStatus())
        await vi.advanceTimersByTimeAsync(0)

        FakeEventSource.instances[0]!.triggerError()
        await vi.advanceTimersByTimeAsync(5_000)

        expect(FakeEventSource.instances[0]!.closed).toBe(true)
        expect(FakeEventSource.instances[1]!.url).toBe("/api/status/stream")
    })

    it("tenta de novo quando o simulador não responde", async () => {
        vi.useFakeTimers()
        vi.mocked(api.getSession).mockRejectedValueOnce(new Error("fora do ar"))
        renderHook(() => useLiveStatus())

        await vi.advanceTimersByTimeAsync(5_000)

        expect(FakeEventSource.instances).toHaveLength(1)
    })

    it("não abre o stream sem sessão e avisa que ela terminou", async () => {
        vi.useFakeTimers()
        vi.mocked(api.getSession).mockResolvedValue(null)
        renderHook(() => useLiveStatus())

        await vi.advanceTimersByTimeAsync(5_000)

        expect(reportSessionLost).toHaveBeenCalled()
        expect(FakeEventSource.instances).toHaveLength(0)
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
