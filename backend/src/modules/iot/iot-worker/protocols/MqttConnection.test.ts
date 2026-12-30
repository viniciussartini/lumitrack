import { describe, it, expect, vi, afterEach } from "vitest"
import { EventEmitter } from "events"
import { createValidatedLookup } from "@/shared/security/outboundHost.js"
import { MqttConnection } from "@/modules/iot/iot-worker/protocols/MqttConnection.js"
import net, { type LookupFunction } from "net"
import tls from "tls"
import { generateSelfSignedCert } from "@/shared/test/selfSignedCert.js"
import {
    reserveFreePort,
    startFakeMqttBroker,
    type FakeMqttBroker,
} from "@/shared/test/fakeMqttBroker.js"

const baseConfig = {
    host: "127.0.0.1",
    port: 1, // porta privilegiada, nada deve estar escutando nela em teste
    topic: "medidor/teste",
}

// `_handleMessage` é privado — chamado diretamente pelo teste porque
// exercitar o parsing real exigiria um broker MQTT publicando de verdade.
// Mesmo padrão de extração já usado em `_handleSerialData` (RS-232/RS-485)
// e `_readSample` (Modbus/EtherNet-IP/Profinet) neste diretório.
interface MessageHandlerHarness {
    dataHandler: ((data: Record<string, unknown>) => void) | null
    onData(handler: (data: Record<string, unknown>) => void): void
    _handleMessage(payload: Buffer): void
}

interface MqttClientHarness {
    client: {
        options: { reconnectPeriod: number }
        disconnecting: boolean
        reconnecting: boolean
    } | null
}

// Teste de caracterização — MqttConnection é a implementação
// de referência do worker IoT (comentário no topo do arquivo) e, mesmo
// assim, nunca teve teste próprio até esta issue.
describe("MqttConnection", () => {
    it("connect() contra um broker inalcançável rejeita com Error de conexão, não TypeError", async () => {
        const connection = new MqttConnection({ meterId: "meter-mqtt-test", ...baseConfig })

        let caught: unknown
        try {
            await connection.connect()
        } catch (err) {
            caught = err
        }

        expect(caught).toBeInstanceOf(Error)
        expect(caught).not.toBeInstanceOf(TypeError)
    })

    it("connect() usa reconnectPeriod positivo — issue #310, reconnectPeriod: 0 desabilitava a reconexão automática do client", async () => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-test-reconnect",
            ...baseConfig,
        }) as unknown as MqttClientHarness

        await expect(
            (connection as unknown as { connect(): Promise<void> }).connect(),
        ).rejects.toBeInstanceOf(Error)

        expect(connection.client?.options.reconnectPeriod).toBe(1000)
    })

    it("connect() contra broker inalcançável encerra o client — sem dono para pará-lo depois, reconnectPeriod positivo o deixaria reconectando para sempre", async () => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-test-orphan",
            ...baseConfig,
        }) as unknown as MqttClientHarness

        await expect(
            (connection as unknown as { connect(): Promise<void> }).connect(),
        ).rejects.toBeInstanceOf(Error)

        expect(connection.client?.disconnecting).toBe(true)
        expect(connection.client?.reconnecting).toBe(false)
    })

    // Um broker real inalcançável (os 2 testes acima) só exercita a falha de
    // TRANSPORTE (nunca chega no CONNACK). A falha de SUBACK — o broker
    // aceita a conexão mas recusa a assinatura do tópico (ACL) — exige
    // controlar o client MQTT diretamente; um `EventEmitter` fake no lugar
    // do client real do `mqtt.connect()` permite disparar exatamente essa
    // sequência de forma determinística, sem broker.
    describe("connect() com o transporte estabelecido mas o subscribe falhando", () => {
        afterEach(() => {
            vi.doUnmock("mqtt")
        })

        function createFakeMqttClient(): EventEmitter & {
            subscribe: ReturnType<typeof vi.fn>
            end: ReturnType<typeof vi.fn>
            disconnecting: boolean
        } {
            const client = new EventEmitter() as EventEmitter & {
                subscribe: ReturnType<typeof vi.fn>
                end: ReturnType<typeof vi.fn>
                disconnecting: boolean
            }
            client.disconnecting = false
            Object.assign(client, { options: { reconnectPeriod: 1000 } })
            client.end = vi.fn(() => {
                client.disconnecting = true
            })
            client.subscribe = vi.fn()
            return client
        }

        it("rejeita e encerra o client — sem isto, ficaria reconectando sozinho para sempre sem dono", async () => {
            const fakeClient = createFakeMqttClient()
            fakeClient.subscribe.mockImplementation((_topic: string, cb: (err: Error) => void) => {
                cb(new Error("ACL negada para este tópico"))
            })

            vi.doMock("mqtt", () => ({ connect: () => fakeClient }))
            const { MqttConnection: MockedMqttConnection } =
                await import("@/modules/iot/iot-worker/protocols/MqttConnection.js")

            const connection = new MockedMqttConnection({
                meterId: "meter-mqtt-test-subscribe-fail",
                ...baseConfig,
            })

            const connectPromise = connection.connect()
            // `connect()` faz `await import("mqtt")` antes de registrar os
            // listeners — precisa de uma volta do event loop antes que o
            // listener de "connect" já esteja registrado para receber isto.
            await new Promise<void>((resolve) => setImmediate(resolve))
            fakeClient.emit("connect")

            await expect(connectPromise).rejects.toThrow("ACL negada para este tópico")
            expect(fakeClient.end).toHaveBeenCalledWith(true)
            expect(connection.isConnected()).toBe(false)
        })

        it("uma falha ao resubscrever após reconexão automática (não a primeira) não encerra o client nem rejeita de novo", async () => {
            const fakeClient = createFakeMqttClient()
            let subscribeCallCount = 0
            fakeClient.subscribe.mockImplementation(
                (_topic: string, cb: (err: Error | null) => void) => {
                    subscribeCallCount += 1
                    // 1ª chamada (conexão inicial): sucesso. 2ª chamada (depois
                    // do "connect" reemitido por uma reconexão automática):
                    // falha — cenário que não deve reencerrar um client que já
                    // está conectado e funcionando.
                    cb(subscribeCallCount === 1 ? null : new Error("ACL negada de novo"))
                },
            )

            vi.doMock("mqtt", () => ({ connect: () => fakeClient }))
            const { MqttConnection: MockedMqttConnection } =
                await import("@/modules/iot/iot-worker/protocols/MqttConnection.js")

            const connection = new MockedMqttConnection({
                meterId: "meter-mqtt-test-resubscribe-fail",
                ...baseConfig,
            })

            const connectPromise = connection.connect()
            await new Promise<void>((resolve) => setImmediate(resolve))
            fakeClient.emit("connect")
            await connectPromise

            expect(connection.isConnected()).toBe(true)

            // Reconexão automática do mqtt.js reemite "connect" — o subscribe
            // desta segunda vez falha.
            fakeClient.emit("connect")

            expect(fakeClient.end).not.toHaveBeenCalled()
            expect(connection.isConnected()).toBe(true)
        })
    })

    it("disconnect() sem connect() prévio não lança (guarda de idempotência)", async () => {
        const connection = new MqttConnection({ meterId: "meter-mqtt-test-2", ...baseConfig })

        await expect(connection.disconnect()).resolves.toBeUndefined()
    })

    it("isConnected() começa false", () => {
        const connection = new MqttConnection({ meterId: "meter-mqtt-test-3", ...baseConfig })

        expect(connection.isConnected()).toBe(false)
    })

    it("_handleMessage() com payload JSON válido chama dataHandler com o objeto parseado", () => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-test-4",
            ...baseConfig,
        }) as unknown as MessageHandlerHarness
        const dataHandler = vi.fn()
        connection.onData(dataHandler)

        connection._handleMessage(
            Buffer.from(
                JSON.stringify({ voltage: 220, current: 5, powerW: 1100, powerFactor: 0.95 }),
            ),
        )

        expect(dataHandler).toHaveBeenCalledTimes(1)
        expect(dataHandler).toHaveBeenCalledWith({
            voltage: 220,
            current: 5,
            powerW: 1100,
            powerFactor: 0.95,
        })
    })

    it("_handleMessage() com payload não-JSON cai no fallback { raw }", () => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-test-5",
            ...baseConfig,
        }) as unknown as MessageHandlerHarness
        const dataHandler = vi.fn()
        connection.onData(dataHandler)

        connection._handleMessage(Buffer.from("nao-e-json"))

        expect(dataHandler).toHaveBeenCalledWith({ raw: "nao-e-json" })
    })

    it("_handleMessage() sem dataHandler registrado ainda não lança", () => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-test-6",
            ...baseConfig,
        }) as unknown as MessageHandlerHarness

        expect(() => connection._handleMessage(Buffer.from('{"voltage":1}'))).not.toThrow()
    })

    it("connect() rejeita quando o broker fecha a conexão sem responder ao CONNECT", async () => {
        const server = net.createServer((socket) => socket.end())
        await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
        const { port } = server.address() as net.AddressInfo
        let connections = 0
        server.on("connection", () => (connections += 1))
        const connection = new MqttConnection({ meterId: "meter-mqtt-close", ...baseConfig, port })

        await expect(connection.connect()).rejects.toThrow("CONNACK")
        await new Promise((resolve) => setTimeout(resolve, 1500))

        expect(connections).toBe(1)
        server.close()
    })

    describe("reconexão depois de já ter conectado", () => {
        const message = { topic: baseConfig.topic, payload: "{}" }
        let broker: FakeMqttBroker | null = null

        afterEach(async () => {
            vi.doUnmock("mqtt")
            await broker?.stop()
            broker = null
        })

        it("disconnect() com o broker fora do ar encerra a reconexão", async () => {
            const port = await reserveFreePort()
            broker = await startFakeMqttBroker(port, message)
            const connection = new MqttConnection({
                meterId: "meter-mqtt-off",
                ...baseConfig,
                port,
            })
            await connection.connect()
            await broker.stop()
            await vi.waitFor(() => expect(connection.isConnected()).toBe(false))

            await connection.disconnect()
            broker = await startFakeMqttBroker(port, message)
            await new Promise((resolve) => setTimeout(resolve, 2500))

            expect(broker.connectionCount()).toBe(0)
        })

        it("dobra a espera a cada queda, até o teto, e volta a 1 s ao reconectar", async () => {
            const client = Object.assign(new EventEmitter(), {
                options: { reconnectPeriod: 1000 },
                subscribe: vi.fn((_topic: string, cb: () => void) => cb()),
                end: vi.fn(),
            })
            vi.doMock("mqtt", () => ({ connect: () => client }))
            const connection = new MqttConnection({ meterId: "meter-mqtt-backoff", ...baseConfig })
            const connectPromise = connection.connect()
            await vi.waitFor(() => expect(client.listenerCount("connect")).toBe(1))
            client.emit("connect")
            await connectPromise

            const periods = [1, 2, 3, 4, 5, 6].map(() => {
                client.emit("close")
                return client.options.reconnectPeriod
            })
            expect(periods).toEqual([2000, 4000, 8000, 16_000, 30_000, 30_000])

            client.emit("connect")
            expect(client.options.reconnectPeriod).toBe(1000)
        })
    })
})

describe("MqttConnection com TLS", () => {
    const certificate = generateSelfSignedCert()
    const message = { topic: baseConfig.topic, payload: '{"voltage":220}' }
    const systemCertificates = tls.getCACertificates("default")
    let broker: FakeMqttBroker
    let connection: MqttConnection

    async function connectTo(port: number): Promise<Record<string, unknown>[]> {
        const received: Record<string, unknown>[] = []
        connection = new MqttConnection({ meterId: "meter-tls", ...baseConfig, port, tls: true })
        connection.onData((data) => received.push(data))
        await connection.connect()

        return received
    }

    afterEach(async () => {
        tls.setDefaultCACertificates(systemCertificates)
        await connection.disconnect()
        await broker.stop()
    })

    it("recusa um certificado que nenhuma autoridade conhecida assinou", async () => {
        const port = await reserveFreePort()
        broker = await startFakeMqttBroker(port, message, certificate)

        await expect(connectTo(port)).rejects.toThrow(/self.signed|certificate/i)
    })

    it("conecta e recebe leituras quando o certificado é confiável", async () => {
        const port = await reserveFreePort()
        broker = await startFakeMqttBroker(port, message, certificate)
        tls.setDefaultCACertificates([...systemCertificates, certificate.cert])

        const received = await connectTo(port)

        await vi.waitFor(() => expect(received).toEqual([{ voltage: 220 }]))
    })

    it("não manda a credencial em claro a um servidor que não fala TLS", async () => {
        const chunks: Buffer[] = []
        const plain = net.createServer((socket) => {
            socket.on("data", (chunk: Buffer) => {
                chunks.push(chunk)
                socket.destroy()
            })
        })
        await new Promise<void>((resolve) => plain.listen(0, "127.0.0.1", resolve))
        const { port } = plain.address() as net.AddressInfo
        broker = { connectionCount: () => 0, stop: async () => void plain.close() }
        connection = new MqttConnection({
            meterId: "meter-tls",
            ...baseConfig,
            port,
            tls: true,
            username: "usuario-do-medidor",
            password: "senha-do-medidor",
        })

        await expect(connection.connect()).rejects.toThrow()

        const sent = Buffer.concat(chunks)
        // 0x16 abre um handshake TLS; um CONNECT do MQTT começaria com 0x10.
        expect(sent[0]).toBe(0x16)
        expect(sent.includes("senha-do-medidor")).toBe(false)
    })
})

// O nome não existe no DNS: só conecta se o client usar o `lookup` recebido.
describe("MqttConnection — resolução validada", () => {
    const message = { topic: "medidor/teste", payload: '{"powerW":1}' }
    const toLoopback = vi.fn<LookupFunction>((_hostname, options, callback) => {
        if (options.all) callback(null, [{ address: "127.0.0.1", family: 4 }])
        else callback(null, "127.0.0.1", 4)
    })

    it("sem TLS, conecta e reconecta passando pelo lookup", async () => {
        const port = await reserveFreePort()
        let broker = await startFakeMqttBroker(port, message)
        const connection = new MqttConnection({
            meterId: "meter-mqtt-lookup",
            host: "broker.invalid",
            port,
            topic: message.topic,
            lookup: toLoopback,
        })

        try {
            await connection.connect()
            expect(toLoopback).toHaveBeenCalledTimes(1)

            await broker.stop()
            broker = await startFakeMqttBroker(port, message)
            await vi.waitFor(() => expect(broker.connectionCount()).toBeGreaterThan(0), {
                timeout: 5000,
            })
            expect(toLoopback.mock.calls.length).toBeGreaterThan(1)
        } finally {
            await connection.disconnect()
            await broker.stop()
        }
    })

    it.each([false, true])("lookup que recusa impede a conexão (tls=%s)", async (tls) => {
        const connection = new MqttConnection({
            meterId: "meter-mqtt-lookup-recusa",
            host: "broker.invalid",
            port: 1,
            topic: message.topic,
            tls,
            lookup: createValidatedLookup(undefined, async () => ["10.0.0.5"]),
        })

        await expect(connection.connect()).rejects.toThrow("endereço interno")
    })
})
