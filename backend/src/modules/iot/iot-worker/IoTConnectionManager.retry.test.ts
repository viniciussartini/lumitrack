import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { checkOutboundHost } from "@/shared/security/outboundHost.js"

// Adaptador MQTT controlável: cada instância é uma tentativa de conexão, e o
// teste decide o resultado de cada connect().
const attempts = vi.hoisted(() => ({
    hosts: [] as string[],
    connect: vi.fn<() => Promise<void>>(),
    disconnect: vi.fn<() => Promise<void>>(),
    emit: (_data: Record<string, unknown>): void => {},
}))

vi.mock("@/modules/iot/iot-worker/protocols/MqttConnection.js", () => ({
    MqttConnection: class {
        constructor(config: { host: string }) {
            attempts.hosts.push(config.host)
        }
        onData(handler: (data: Record<string, unknown>) => void): void {
            attempts.emit = handler
        }
        connect = attempts.connect
        disconnect = attempts.disconnect
    },
}))

vi.mock("@/shared/security/outboundHost.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/shared/security/outboundHost.js")>()),
    checkOutboundHost: vi.fn(),
}))

const meter = {
    meterId: "meter-retry",
    demoAccount: true,
    protocol: "MQTT" as const,
    host: "broker.local",
    port: 1883,
    topic: "medidor/teste",
    address: null,
    extra: null,
}

// Tempo suficiente para várias tentativas, mesmo no teto da espera.
const LONG_WAIT_MS = 5 * 60_000

describe("IoTConnectionManager — nova tentativa da conexão inicial", () => {
    const manager = IoTConnectionManager.getInstance()

    beforeEach(() => {
        vi.useFakeTimers()
        attempts.hosts = []
        attempts.connect.mockReset().mockResolvedValue(undefined)
        attempts.disconnect.mockReset().mockResolvedValue(undefined)
        vi.mocked(checkOutboundHost).mockReset().mockResolvedValue({ allowed: true })
    })

    afterEach(async () => {
        await manager.stopAll()
        vi.useRealTimers()
    })

    // Um medidor que ainda não conectou também deve leitura.
    it("conta como monitorado o medidor conectado e o que ainda tenta conectar", async () => {
        attempts.connect.mockRejectedValueOnce(new Error("fora do ar"))

        await manager.start(meter)
        expect(manager.monitoredCount()).toBe(1)

        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)
        expect(manager.monitoredCount()).toBe(1)

        await manager.stop(meter.meterId)
        expect(manager.monitoredCount()).toBe(0)
    })

    it("tenta de novo com espera crescente até conectar, e então para", async () => {
        attempts.connect
            .mockRejectedValueOnce(new Error("fora do ar"))
            .mockRejectedValueOnce(new Error("fora do ar"))

        await manager.start(meter)
        await vi.advanceTimersByTimeAsync(1000)
        expect(attempts.connect).toHaveBeenCalledTimes(2)

        await vi.advanceTimersByTimeAsync(1999)
        expect(attempts.connect).toHaveBeenCalledTimes(2)
        await vi.advanceTimersByTimeAsync(1)

        expect(attempts.connect).toHaveBeenCalledTimes(3)
        expect(manager.activeCount()).toBe(1)
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)
        expect(attempts.connect).toHaveBeenCalledTimes(3)
    })

    it("um segundo start() durante a espera não abre uma segunda conexão", async () => {
        attempts.connect.mockRejectedValueOnce(new Error("fora do ar"))

        await manager.start(meter)
        await manager.start(meter)
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)

        expect(attempts.connect).toHaveBeenCalledTimes(2)
        expect(manager.activeCount()).toBe(1)
    })

    it("stopAll() cancela as tentativas pendentes", async () => {
        attempts.connect.mockRejectedValue(new Error("fora do ar"))

        await manager.start(meter)
        await manager.stopAll()
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)

        expect(attempts.connect).toHaveBeenCalledTimes(1)
    })

    it("restart() durante a espera passa a usar só a config nova", async () => {
        attempts.connect.mockRejectedValueOnce(new Error("fora do ar"))

        await manager.start(meter)
        await manager.restart({ ...meter, host: "broker-novo.local" })
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)

        expect(attempts.hosts).toEqual(["broker.local", "broker-novo.local"])
        expect(manager.activeCount()).toBe(1)
    })

    it("stop() com a conexão inicial em andamento encerra o que conectar depois", async () => {
        let finishConnect = (): void => {}
        attempts.connect.mockReturnValue(
            new Promise<void>((resolve) => {
                finishConnect = resolve
            }),
        )

        const starting = manager.start(meter)
        await vi.advanceTimersByTimeAsync(0)
        await manager.stop(meter.meterId)
        finishConnect()
        await starting

        expect(attempts.disconnect).toHaveBeenCalledTimes(1)
        expect(manager.activeCount()).toBe(0)
    })

    it("descarta o que chegar de uma conexão cancelada antes de terminar", async () => {
        const received = vi.fn()
        manager.onData(received)
        let finishConnect = (): void => {}
        attempts.connect.mockReturnValue(
            new Promise<void>((resolve) => {
                finishConnect = resolve
            }),
        )

        const starting = manager.start(meter)
        await vi.advanceTimersByTimeAsync(0)
        attempts.emit({ powerW: 1 })
        await manager.stop(meter.meterId)
        attempts.emit({ powerW: 2 })
        finishConnect()
        await starting

        expect(received.mock.calls).toEqual([[meter.meterId, { powerW: 1 }]])
    })

    it("revalida o destino a cada tentativa e desiste se ele passar a ser recusado", async () => {
        attempts.connect.mockRejectedValue(new Error("fora do ar"))
        vi.mocked(checkOutboundHost)
            .mockResolvedValueOnce({ allowed: true })
            .mockResolvedValue({ allowed: false, reason: "destino interno" })

        await manager.start(meter)
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS)

        expect(checkOutboundHost).toHaveBeenCalledTimes(2)
        expect(attempts.connect).toHaveBeenCalledTimes(1)
    })

    it("tenta de novo quando o host não pôde ser resolvido no boot", async () => {
        vi.mocked(checkOutboundHost).mockResolvedValueOnce({
            allowed: false,
            reason: "sem DNS",
            unresolved: true,
        })

        await manager.start(meter)
        await vi.advanceTimersByTimeAsync(1000)

        expect(attempts.connect).toHaveBeenCalledTimes(1)
        expect(manager.activeCount()).toBe(1)
    })

    it("não insiste num protocolo sem implementação", async () => {
        const spy = vi.spyOn(globalThis, "setTimeout")

        await manager.start({ ...meter, protocol: "PROFIBUS", address: "1" })

        expect(spy).not.toHaveBeenCalled()
        spy.mockRestore()
    })
})
