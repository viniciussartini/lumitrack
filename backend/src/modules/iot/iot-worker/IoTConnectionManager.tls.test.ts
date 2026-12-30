import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { checkOutboundHost, createValidatedLookup } from "@/shared/security/outboundHost.js"

const created = vi.hoisted(() => ({ tls: [] as unknown[] }))

vi.mock("@/modules/iot/iot-worker/protocols/MqttConnection.js", () => ({
    MqttConnection: class {
        constructor(config: { tls?: boolean }) {
            created.tls.push(config.tls)
        }
        onData(): void {}
        connect = async (): Promise<void> => {}
        disconnect = async (): Promise<void> => {}
    },
}))

vi.mock("@/shared/security/outboundHost.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/shared/security/outboundHost.js")>()),
    checkOutboundHost: vi.fn(),
    createValidatedLookup: vi.fn(),
}))

describe("IoTConnectionManager — cifra da conexão MQTT", () => {
    const manager = IoTConnectionManager.getInstance()

    beforeEach(() => {
        created.tls = []
    })

    afterEach(async () => {
        await manager.stopAll()
    })

    it.each([
        { internal: false, extra: null, expected: true },
        { internal: false, extra: { tls: false }, expected: true },
        { internal: true, extra: null, expected: false },
        { internal: true, extra: { tls: true }, expected: true },
    ])(
        "destino interno=$internal com extra=$extra conecta com tls=$expected",
        async ({ internal, extra, expected }) => {
            vi.mocked(checkOutboundHost).mockResolvedValue({ allowed: true, internal })

            await manager.start({
                meterId: "meter-tls",
                demoAccount: true,
                protocol: "MQTT",
                host: "broker.example",
                port: 8883,
                topic: "medidor/teste",
                address: null,
                extra,
            })

            expect(created.tls).toEqual([expected])
            // Sem cifra, cada reconexão tem de continuar dentro da rede permitida.
            expect(createValidatedLookup).toHaveBeenLastCalledWith(
                process.env["IOT_ALLOWED_HOSTS"] || undefined,
                undefined,
                { requireInternal: !expected },
            )
        },
    )

    it("conta o monitoramento desde o primeiro medidor, e zera quando não sobra nenhum", async () => {
        vi.mocked(checkOutboundHost).mockResolvedValue({ allowed: true, internal: true })
        const config = {
            protocol: "MQTT" as const,
            host: "broker.example",
            port: 1883,
            topic: "medidor/teste",
            address: null,
            extra: null,
        }
        expect(manager.monitoringSince).toBeNull()

        await manager.start({ ...config, meterId: "primeiro" })
        const since = manager.monitoringSince
        await manager.start({ ...config, meterId: "segundo" })

        expect(since).toBeInstanceOf(Date)
        expect(manager.monitoringSince).toBe(since)
        await manager.stopAll()
        expect(manager.monitoringSince).toBeNull()
    })
})
