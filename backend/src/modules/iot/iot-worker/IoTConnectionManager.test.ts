import { describe, it, expect, vi } from "vitest"
import { promises as dns } from "dns"
import { ModbusTcpConnection } from "@/modules/iot/iot-worker/protocols/ModbusTcpConnection.js"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { EthernetIpConnection } from "@/modules/iot/iot-worker/protocols/EthernetIpConnection.js"
import { ProfinetConnection } from "@/modules/iot/iot-worker/protocols/ProfinetConnection.js"

// Regressão de um risco residual: a validação de SSRF em MeterService só
// corria na escrita (create/update), não em toda tentativa de conexão real
// — um host cujo DNS mudasse para um endereço interno DEPOIS de validado
// reconectava sem checagem em todo restart do processo (server.ts restaura
// todo Meter do banco chamando manager.start()). Estes testes cobrem o
// funil único (start()), não o validador em si (já coberto por
// outboundHost.test.ts).
describe("IoTConnectionManager — revalidação de SSRF em start()", () => {
    it("recusa conectar a um host cujo endereço não é unicast público, sem registrar a conexão como ativa", async () => {
        const manager = IoTConnectionManager.getInstance()
        const before = manager.activeCount()

        // 169.254.169.254 (metadata de cloud, link-local) não está coberto
        // pelo IOT_ALLOWED_HOSTS de teste (vitest.config.ts) — precisa ser
        // recusado independente de allowlist.
        await manager.start({
            meterId: "meter-ssrf-test-metadata",
            demoAccount: true,
            protocol: "MQTT",
            host: "169.254.169.254",
            port: 1883,
            topic: "medidor/teste",
            address: null,
            extra: null,
        })

        expect(manager.activeCount()).toBe(before)
    })

    it("recusa conectar a um host em faixa RFC1918 não allowlistada", async () => {
        const manager = IoTConnectionManager.getInstance()
        const before = manager.activeCount()

        await manager.start({
            meterId: "meter-ssrf-test-rfc1918",
            demoAccount: true,
            protocol: "MODBUS_TCP",
            host: "10.20.30.40",
            port: 502,
            topic: null,
            address: "0",
            extra: null,
        })

        expect(manager.activeCount()).toBe(before)
    })

    it.each([
        ["ETHERNET_IP" as const, EthernetIpConnection, "Motor.Voltagem", "Motor.Outra"],
        ["PROFINET" as const, ProfinetConnection, "DB1", "DB2"],
    ])(
        "recusa %s sem porta apontando para rede interna, sem tentar conectar",
        async (protocol, adapter, address, other) => {
            const manager = IoTConnectionManager.getInstance()
            const connect = vi.spyOn(adapter.prototype, "connect").mockResolvedValue()
            const meterId = `meter-sem-porta-${protocol}`

            try {
                await manager.start({
                    meterId,
                    protocol,
                    host: "10.20.30.40",
                    port: null,
                    topic: null,
                    address,
                    extra: {
                        currentAddress: other,
                        powerAddress: other,
                        powerFactorAddress: other,
                    },
                })

                expect(connect).not.toHaveBeenCalled()
            } finally {
                await manager.stop(meterId)
                connect.mockRestore()
            }
        },
    )

    it("stop() num medidor que nunca chegou a conectar (recusado por SSRF) não lança", async () => {
        const manager = IoTConnectionManager.getInstance()

        await expect(manager.stop("meter-ssrf-test-metadata")).resolves.toBeUndefined()
    })
})

// Regressão: as 12 non-null assertions de createConnection()
// foram substituídas por validação Zod real (connectionConfigSchema) — um
// config com host/port válidos (passa SSRF) mas faltando campo obrigatório
// específico do protocolo agora falha fechado com log, em vez de coagir
// `null` para o tipo esperado silenciosamente ou lançar sem tratamento.
describe("IoTConnectionManager — validação de config em start()", () => {
    it("recusa iniciar MODBUS_TCP sem extra.currentAddress/powerAddress/powerFactorAddress, sem lançar e sem registrar conexão", async () => {
        const manager = IoTConnectionManager.getInstance()
        const before = manager.activeCount()

        await expect(
            manager.start({
                meterId: "meter-config-invalid-modbus-tcp",
                demoAccount: true,
                protocol: "MODBUS_TCP",
                host: "127.0.0.1",
                port: 502,
                topic: null,
                address: "10",
                extra: null, // faltam os 3 campos obrigatórios
            }),
        ).resolves.toBeUndefined()

        expect(manager.activeCount()).toBe(before)
    })

    it("recusa iniciar MQTT sem topic (campo obrigatório do protocolo), sem lançar", async () => {
        const manager = IoTConnectionManager.getInstance()
        const before = manager.activeCount()

        await expect(
            manager.start({
                meterId: "meter-config-invalid-mqtt",
                demoAccount: true,
                protocol: "MQTT",
                host: "127.0.0.1",
                port: 1883,
                topic: null,
                address: null,
                extra: null,
            }),
        ).resolves.toBeUndefined()

        expect(manager.activeCount()).toBe(before)
    })
})

describe("IoTConnectionManager — reconexão do adaptador não escapa da validação", () => {
    it("o adaptador resolve e valida o nome de novo a cada conexão", async () => {
        const manager = IoTConnectionManager.getInstance()
        const answers = ["93.184.216.34", "93.184.216.34", "10.0.0.5"]
        const lookup = vi
            .spyOn(dns, "lookup")
            .mockImplementation((async () => [
                { address: answers.shift() ?? "10.0.0.5", family: 4 },
            ]) as unknown as typeof dns.lookup)
        let resolveHost: (() => Promise<string>) | undefined
        const connect = vi
            .spyOn(ModbusTcpConnection.prototype, "connect")
            .mockImplementation(async function (this: ModbusTcpConnection) {
                resolveHost = (
                    this as unknown as { config: { resolveHost?: () => Promise<string> } }
                ).config.resolveHost
            })
        const meterId = "meter-rebinding"

        try {
            await manager.start({
                meterId,
                demoAccount: true,
                protocol: "MODBUS_TCP",
                host: "medidor.exemplo.com",
                port: 502,
                topic: null,
                address: "0",
                extra: { currentAddress: "1", powerAddress: "2", powerFactorAddress: "3" },
            })

            await expect(resolveHost?.()).resolves.toBe("93.184.216.34")
            await expect(resolveHost?.()).rejects.toThrow("endereço interno")
        } finally {
            await manager.stop(meterId)
            connect.mockRestore()
            lookup.mockRestore()
        }
    })
})
