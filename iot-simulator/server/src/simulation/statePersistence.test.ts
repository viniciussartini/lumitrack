import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { logger } from "@/shared/logger.js"
import { RETRY_INTERVAL_MS, StatePersistence } from "./statePersistence.js"
import { SimulationStore } from "./store.js"
import type { ElectricalSample } from "./types.js"

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

function setup(write = vi.fn(async (_content: string) => {})) {
    const store = new SimulationStore()
    const persistence = new StatePersistence(store, write)
    persistence.start()
    return { store, persistence, write }
}

const networkNames = (content: string): string[] =>
    (JSON.parse(content) as { networks: { name: string }[] }).networks.map((item) => item.name)

describe("StatePersistence", () => {
    it("grava a mudança e junta as que chegam durante uma gravação", async () => {
        let release = () => {}
        const write = vi.fn(
            (_content: string) => new Promise<void>((resolve) => (release = resolve)),
        )
        const { store } = setup(write)

        store.createNetwork("primeira")
        await vi.advanceTimersByTimeAsync(0)
        store.createNetwork("segunda")
        store.createNetwork("terceira")
        await vi.advanceTimersByTimeAsync(0)
        expect(write).toHaveBeenCalledTimes(1)

        release()
        await vi.advanceTimersByTimeAsync(0)

        expect(write).toHaveBeenCalledTimes(2)
        expect(networkNames(write.mock.calls[1]![0])).toEqual(["primeira", "segunda", "terceira"])
    })

    it("não grava quando chega uma amostra", async () => {
        const { store, write } = setup()
        const network = store.createNetwork("rede")
        const device = store.createDevice(network.id, { name: "d", topic: "t" })!
        await vi.advanceTimersByTimeAsync(0)
        write.mockClear()

        store.recordSample(device.id, {} as ElectricalSample, Date.now())
        await vi.runAllTimersAsync()

        expect(write).not.toHaveBeenCalled()
    })

    it("registra a falha, avisa no status e tenta de novo até conseguir", async () => {
        const log = vi.spyOn(logger, "error")
        const write = vi.fn(async (_content: string) => {})
        write.mockRejectedValueOnce(new Error("disco cheio"))
        const { store, persistence } = setup(write)

        store.createNetwork("rede")
        await vi.advanceTimersByTimeAsync(0)
        expect(persistence.status()).toBe("failing")
        expect(log).toHaveBeenCalledOnce()

        await vi.advanceTimersByTimeAsync(RETRY_INTERVAL_MS)

        expect(write).toHaveBeenCalledTimes(2)
        expect(persistence.status()).toBe("ok")
    })

    it("ao parar, espera a gravação pendente e deixa de observar", async () => {
        const written: string[] = []
        const write = vi.fn(async (content: string) => {
            await new Promise((resolve) => setTimeout(resolve, 100))
            written.push(content)
        })
        const { store, persistence } = setup(write)
        store.createNetwork("antes")

        const stopped = persistence.stop()
        await vi.advanceTimersByTimeAsync(100)
        await stopped
        store.createNetwork("depois")
        await vi.runAllTimersAsync()

        expect(written.map(networkNames)).toEqual([["antes"]])
    })
})
