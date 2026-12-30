import { promises as dns } from "dns"
import type { LookupFunction } from "net"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { env } from "@/config/env.js"
import { checkOutboundHost } from "@/shared/security/outboundHost.js"

const attempts = vi.hoisted(() => ({
    lookups: [] as (LookupFunction | undefined)[],
    connect: vi.fn<() => Promise<void>>(),
}))

vi.mock("@/modules/iot/iot-worker/protocols/MqttConnection.js", () => ({
    MqttConnection: class {
        constructor(config: { lookup?: LookupFunction }) {
            attempts.lookups.push(config.lookup)
        }
        onData(): void {}
        connect = attempts.connect
        disconnect = async (): Promise<void> => {}
    },
}))

vi.mock("@/shared/security/outboundHost.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/shared/security/outboundHost.js")>()),
    checkOutboundHost: vi.fn(),
}))

// Endereço de cada nome; o que não estiver aqui não resolve.
const addresses: Record<string, string> = {}

const meter = {
    meterId: "meter-simulador",
    protocol: "MQTT" as const,
    host: "simulador.test",
    port: 1883,
    topic: "medidor/teste",
    address: null,
    extra: null,
}

describe("IoTConnectionManager — simulador só para contas de demonstração", () => {
    const manager = IoTConnectionManager.getInstance()

    beforeEach(() => {
        vi.useFakeTimers()
        attempts.lookups = []
        attempts.connect.mockReset().mockResolvedValue(undefined)
        vi.mocked(checkOutboundHost).mockReset().mockResolvedValue({ allowed: true })
        Object.assign(addresses, { "simulador.test": "172.20.0.5" })
        vi.spyOn(dns, "lookup").mockImplementation((async (host: string) => {
            const address = addresses[host]
            if (!address) throw new Error("ENOTFOUND")
            return [{ address, family: 4 }]
        }) as unknown as typeof dns.lookup)
    })

    afterEach(async () => {
        env.SIMULATOR_ALLOW_REGULAR_ACCOUNTS = false
        await manager.stopAll()
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it.each([
        ["de conta comum", { demoAccount: false }],
        ["sem dono informado", {}],
    ])("não conecta nem tenta de novo o medidor %s", async (_caso, owner) => {
        await manager.start({ ...meter, ...owner })
        await vi.advanceTimersByTimeAsync(5 * 60_000)

        expect(attempts.connect).not.toHaveBeenCalled()
        expect(manager.monitoredCount()).toBe(0)
    })

    it("conecta o medidor de conta de demonstração", async () => {
        await manager.start({ ...meter, demoAccount: true })

        expect(attempts.connect).toHaveBeenCalledOnce()
        expect(manager.activeCount()).toBe(1)
    })

    it("conecta o de conta comum quando o desenvolvimento libera", async () => {
        env.SIMULATOR_ALLOW_REGULAR_ACCOUNTS = true

        await manager.start({ ...meter, demoAccount: false })

        expect(attempts.connect).toHaveBeenCalledOnce()
    })

    it("recusa na reconexão um nome que passou a apontar para o simulador", async () => {
        addresses["meu-broker.exemplo"] = "93.184.216.34"
        await manager.start({ ...meter, host: "meu-broker.exemplo" })
        const lookup = attempts.lookups[0]!

        // O nome do medidor passa a resolver para o mesmo endereço do simulador.
        addresses["meu-broker.exemplo"] = "93.184.216.99"
        addresses["simulador.test"] = "93.184.216.99"
        const error = await new Promise<Error | null>((done) =>
            lookup("meu-broker.exemplo", { all: false }, (failure) => done(failure)),
        )

        expect(error?.message).toBe(
            "Só as contas de demonstração podem ligar um medidor ao simulador",
        )
    })
})
