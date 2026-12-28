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

    it("não grava leituras nem contadores", async () => {
        const content = serializeState(storeWithAnomaly(NOW))

        expect(content).not.toMatch(/lastSample|publishCount|lastPublishedAt|connected/)
    })

    it("responde ausente quando não há arquivo", async () => {
        await expect(readStateFile(filePath, NOW)).resolves.toEqual({ status: "absent" })
    })

    it.each([
        ["cortado pela metade", '{"version":1,"networks":[{"id":"a","na'],
        ["de versão mais nova", '{"version":2,"networks":[]}'],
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
