import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { logger } from "@/shared/logger.js"
import { readStateFile, serializeState } from "./stateFile.js"
import { SimulationStore } from "./store.js"

const NOW = Date.parse("2027-01-10T12:00:00Z")

let directory: string
let filePath: string

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "simulador-"))
    filePath = path.join(directory, "state.json")
})

afterEach(async () => {
    vi.restoreAllMocks()
    await rm(directory, { recursive: true, force: true })
})

function storeWithAnomaly(endsAt: number): SimulationStore {
    const store = new SimulationStore()
    const network = store.createNetwork("Bancada")
    const device = store.createDevice(network.id, { name: "Forno", topic: "lab/forno" })!
    store.setAnomaly(device.id, { active: true, multiplier: 3, endsAt })
    return store
}

async function loadedDevice() {
    const result = await readStateFile(filePath, NOW)
    if (result.status !== "loaded") throw new Error(`leitura: ${result.status}`)
    return result.networks[0]!.devices[0]!
}

describe("readStateFile", () => {
    it("descarta a anomalia cujo prazo venceu com o simulador parado", async () => {
        await writeFile(filePath, serializeState(storeWithAnomaly(NOW - 1)))

        expect((await loadedDevice()).anomaly).toEqual({
            active: false,
            multiplier: 1,
            endsAt: null,
        })
    })

    it("mantém a anomalia que ainda tem prazo", async () => {
        await writeFile(filePath, serializeState(storeWithAnomaly(NOW + 60_000)))

        expect((await loadedDevice()).anomaly).toEqual({
            active: true,
            multiplier: 3,
            endsAt: NOW + 60_000,
        })
    })

    it("converte o arquivo da versão 1, dando à demonstração a programação inicial", async () => {
        const meter = (id: string, topic: string) => ({
            id,
            name: id,
            topic,
            poweredOn: true,
            params: {
                nominalVoltage: 220,
                nominalPowerW: 900,
                powerFactorBase: 0.92,
                noiseAmplitudePercent: 2,
                profile: "CUSTOM",
            },
            anomaly: { active: false, multiplier: 1, endsAt: null },
        })
        const devices = [
            meter("geral", "lumitrack/demo/residencial/geral"),
            meter("sala", "lumitrack/demo/residencial/sala"),
            meter("outro", "lab/outro"),
        ]
        await writeFile(
            filePath,
            JSON.stringify({ version: 1, networks: [{ id: "n", name: "Demo", devices }] }),
        )

        const result = await readStateFile(filePath, NOW)
        if (result.status !== "loaded") throw new Error(`leitura: ${result.status}`)
        const [general, room, other] = result.networks[0]!.devices

        expect(general!.aggregate).toEqual({ baseLoadW: 150, sourceIds: ["sala"] })
        expect(room!.schedule).toMatchObject({ mode: "scheduled" })
        expect(other).toMatchObject({ schedule: { mode: "always" }, aggregate: null })
    })

    it("mantém os acionamentos sorteados e descarta o manual vencido", async () => {
        const store = storeWithAnomaly(NOW)
        const device = [...store.listNetworks()[0]!.devices.values()][0]!
        const plans = [{ date: "2027-01-10", rules: { a: [[1, 2] as const] }, carried: [] }]
        store.setDayPlans(device.id, plans as unknown as typeof device.dayPlans)
        store.setManual(device.id, NOW - 1)
        await writeFile(filePath, serializeState(store))

        const loaded = await loadedDevice()

        expect(loaded.dayPlans).toEqual(plans)
        expect(loaded.manualUntil).toBeNull()
    })

    it("não grava leituras nem contadores", async () => {
        const content = serializeState(storeWithAnomaly(NOW))

        expect(content).not.toMatch(/lastSample|publishCount|lastPublishedAt|connected/)
    })

    it("responde ausente quando não há arquivo", async () => {
        await expect(readStateFile(filePath, NOW)).resolves.toEqual({ status: "absent" })
    })

    it.each([
        ["cortado pela metade", '{"version":1,"networks":[{"id":"a","na'],
        ["de versão mais nova", '{"version":3,"networks":[]}'],
        ["fora do formato", '{"version":1,"networks":[{"name":"sem id"}]}'],
    ])("preserva com outro nome o arquivo %s", async (_caso, content) => {
        const log = vi.spyOn(logger, "error")
        await writeFile(filePath, content)

        await expect(readStateFile(filePath, NOW)).resolves.toEqual({ status: "absent" })

        const files = await readdir(directory)
        expect(files).toEqual(["state.invalid-2027-01-10T12-00-00.000Z.json"])
        expect(await readFile(path.join(directory, files[0]!), "utf-8")).toBe(content)
        expect(log).toHaveBeenCalledOnce()
    })

    it("responde ilegível quando não consegue ler nem renomear", async () => {
        const log = vi.spyOn(logger, "error")
        await writeFile(filePath, "um arquivo no lugar da pasta")

        const result = await readStateFile(path.join(filePath, "state.json"), NOW)

        expect(result).toEqual({ status: "unreadable" })
        expect(log).toHaveBeenCalledOnce()
    })
})
