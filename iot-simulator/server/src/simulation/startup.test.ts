import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { InternalPublisher } from "@/mqtt/internalPublisher.js"
import { DEMO_DEVICES } from "./demoBootstrap.js"
import { SimulationEngine } from "./simulationEngine.js"
import { openConfiguration, startDevices } from "./startup.js"
import { SimulationStore } from "./store.js"

let directory: string
let filePath: string
const engines: SimulationEngine[] = []

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "simulador-"))
    filePath = path.join(directory, "state.json")
})

afterEach(async () => {
    for (const engine of engines.splice(0)) engine.stopEngine()
    await rm(directory, { recursive: true, force: true })
})

/** Sobe o simulador como o `index.ts` faz, sem broker nem API. */
async function boot(stateFile: string | undefined = filePath, demoBootstrap = true) {
    const publisher: InternalPublisher = {
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(async () => {}),
        publish: vi.fn(),
        isConnected: () => true,
    }
    const store = new SimulationStore()
    const configuration = await openConfiguration(store, stateFile)
    const engine = new SimulationEngine(store, publisher)
    engines.push(engine)
    startDevices(store, engine, { restored: configuration.restored, demoBootstrap })

    const devices = () => store.snapshot().flatMap((network) => network.devices)
    const stop = async () => {
        engine.stopEngine()
        await configuration.close()
    }
    return { store, engine, configuration, devices, stop }
}

const configurationOf = (devices: ReturnType<Awaited<ReturnType<typeof boot>>["devices"]>) =>
    devices.map(({ id, networkId, name, topic, poweredOn, params }) => ({
        id,
        networkId,
        name,
        topic,
        poweredOn,
        params,
    }))

describe("configuração do simulador entre reinícios", () => {
    it("sem arquivo, cria os medidores de demonstração e os grava", async () => {
        const first = await boot()
        await first.stop()

        expect(first.devices()).toHaveLength(DEMO_DEVICES.length)
        expect(JSON.parse(await readFile(filePath, "utf-8")).networks[0].devices).toHaveLength(
            DEMO_DEVICES.length,
        )
    })

    it("mantém o que o administrador mudou, com os mesmos identificadores", async () => {
        const first = await boot()
        const [removed, switchedOff, edited] = first.devices()
        first.engine.removeDevice(removed!.id)
        first.store.deleteDevice(removed!.id)
        first.engine.powerOff(switchedOff!.id)
        first.store.updateDevice(edited!.id, { name: "Renomeado", params: { nominalPowerW: 42 } })
        const own = first.store.createNetwork("Bancada")
        first.store.createDevice(own.id, { name: "Novo", topic: "lab/novo" })
        const before = configurationOf(first.devices())
        await first.stop()

        const second = await boot()

        expect(configurationOf(second.devices())).toEqual(before)
        expect(second.devices().some((device) => device.id === removed!.id)).toBe(false)
        await second.stop()
    })

    it("volta a publicar só os medidores que estavam no ar", async () => {
        const first = await boot()
        first.engine.powerOff(first.devices()[0]!.id)
        await first.stop()
        const powerOn = vi.spyOn(SimulationEngine.prototype, "powerOn")

        const second = await boot()

        expect(powerOn).toHaveBeenCalledTimes(DEMO_DEVICES.length - 1)
        powerOn.mockRestore()
        await second.stop()
    })

    it("fica vazio quando o administrador removeu tudo", async () => {
        const first = await boot()
        for (const network of first.store.listNetworks()) {
            for (const deviceId of network.devices.keys()) first.engine.removeDevice(deviceId)
            first.store.deleteNetwork(network.id)
        }
        await first.stop()

        const second = await boot()

        expect(second.store.listNetworks()).toEqual([])
        await second.stop()
    })

    it("com arquivo ilegível, preserva o arquivo e cria os medidores de demonstração", async () => {
        await writeFile(filePath, "{cortado")

        const first = await boot()
        await first.stop()

        expect(first.devices()).toHaveLength(DEMO_DEVICES.length)
        const files = (await readdir(directory)).sort()
        expect(files).toHaveLength(2)
        expect(files[0]).toMatch(/^state\.invalid-.*\.json$/)
    })

    it("quando não pode ler nem renomear, trabalha em memória e informa a falha", async () => {
        await writeFile(filePath, "um arquivo no lugar da pasta")

        const first = await boot(path.join(filePath, "state.json"))

        expect(first.configuration.status()).toBe("failing")
        expect(first.devices()).toHaveLength(DEMO_DEVICES.length)
        await first.stop()
        expect(await readFile(filePath, "utf-8")).toBe("um arquivo no lugar da pasta")
    })

    it("sem a variável, funciona só em memória", async () => {
        const first = await boot("")

        expect(first.configuration.status()).toBe("disabled")
        await first.stop()
        expect(await readdir(directory)).toEqual([])
    })
})
