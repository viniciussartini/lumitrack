import { describe, it, expect, vi, afterEach } from "vitest"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import {
    reserveFreePort,
    startFakeMqttBroker,
    type FakeMqttBroker,
} from "@/shared/test/fakeMqttBroker.js"

const message = { topic: "medidor/teste", payload: '{"powerW":42}' }

const mqttMeter = (meterId: string, port: number) => ({
    meterId,
    protocol: "MQTT" as const,
    host: "127.0.0.1",
    port,
    topic: message.topic,
    address: null,
    extra: null,
})

// Client MQTT e sockets reais: o broker sobe só depois da primeira tentativa,
// como acontece quando o backend inicia antes dele.
describe("IoTConnectionManager — broker indisponível no boot", () => {
    const manager = IoTConnectionManager.getInstance()
    let broker: FakeMqttBroker | null = null

    afterEach(async () => {
        await manager.stopAll()
        await broker?.stop()
        broker = null
    })

    it("o medidor passa a receber dados quando o broker sobe, sem restart", async () => {
        const port = await reserveFreePort()
        const received: Record<string, unknown>[] = []
        manager.onData((_meterId, data) => received.push(data))

        await manager.start(mqttMeter("meter-boot", port))
        expect(manager.activeCount()).toBe(0)

        broker = await startFakeMqttBroker(port, message)

        await vi.waitFor(() => expect(received).toEqual([{ powerW: 42 }]), { timeout: 8000 })
        expect(manager.activeCount()).toBe(1)
    })

    it("stop() durante a espera cancela as novas tentativas", async () => {
        const port = await reserveFreePort()
        await manager.start(mqttMeter("meter-boot-stopped", port))

        await manager.stop("meter-boot-stopped")
        broker = await startFakeMqttBroker(port, message)
        await new Promise((resolve) => setTimeout(resolve, 2500))

        expect(broker.connectionCount()).toBe(0)
        expect(manager.activeCount()).toBe(0)
    })
})
