import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { SimulationEngine } from "./simulationEngine.js"
import { SimulationStore } from "./store.js"
import { readStateFile, serializeState } from "./stateFile.js"
import type { Schedule } from "./schedule/scheduleSchema.js"

// Segunda-feira, 12:00 em São Paulo.
const NOON = Date.parse("2027-01-11T15:00:00Z")
const MINUTE = 60_000

const fixed = (start: string, end: string): Schedule => ({
    mode: "scheduled",
    rules: [{ type: "fixed", days: [1], start, end }],
})

const twice: Schedule = {
    mode: "scheduled",
    rules: [
        {
            type: "random",
            days: [1],
            start: "13:00",
            end: "18:00",
            count: 2,
            minMinutes: 10,
            maxMinutes: 60,
        },
    ],
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOON)
})

afterEach(() => vi.useRealTimers())

function setup() {
    const publish = vi.fn<(topic: string, payload: { powerW: number }) => void>()
    const publisher = {
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(async () => {}),
        publish,
        isConnected: () => true,
    }
    const store = new SimulationStore()
    const engine = new SimulationEngine(store, publisher)
    const network = store.createNetwork("Casa")
    const device = store.createDevice(network.id, { name: "Sala", topic: "sim/sala" })!

    const powerAfter = (milliseconds: number) => {
        vi.advanceTimersByTime(milliseconds)
        return publish.mock.lastCall![1].powerW
    }

    return { store, engine, device, powerAfter }
}

describe("programação no motor", () => {
    it("liga e desliga a carga nos horários da regra", () => {
        const { engine, device, powerAfter } = setup()
        engine.setSchedule(device.id, fixed("12:01", "12:02"))
        engine.powerOn(device.id)

        expect(powerAfter(1000)).toBe(0)
        expect(powerAfter(MINUTE)).toBeGreaterThan(0)
        expect(powerAfter(MINUTE)).toBe(0)
    })

    it("o acionamento em curso termina no horário previsto depois de editar a regra", () => {
        const { engine, device, powerAfter } = setup()
        engine.setSchedule(device.id, fixed("12:01", "12:03"))
        engine.powerOn(device.id)
        expect(powerAfter(MINUTE)).toBeGreaterThan(0)

        engine.setSchedule(device.id, fixed("20:00", "21:00"))

        expect(powerAfter(MINUTE)).toBeGreaterThan(0)
        expect(powerAfter(MINUTE)).toBe(0)
    })

    it("o acionamento manual segue valendo quando a programação muda, e vence sozinho", () => {
        const { store, engine, device, powerAfter } = setup()
        engine.startEngine()
        engine.setSchedule(device.id, fixed("20:00", "21:00"))
        engine.powerOn(device.id)
        engine.activateLoad(device.id, 2)

        engine.setSchedule(device.id, fixed("22:00", "23:00"))

        expect(powerAfter(MINUTE)).toBeGreaterThan(0)
        expect(powerAfter(2 * MINUTE)).toBe(0)
        expect(store.getDevice(device.id)!.manualUntil).toBeNull()
        engine.stopEngine()
    })

    it("o reinício não muda o sorteio do dia", async () => {
        const { store, engine, device } = setup()
        engine.setSchedule(device.id, twice)
        const drawn = structuredClone(store.getDevice(device.id)!.dayPlans)
        const directory = await mkdtemp(path.join(tmpdir(), "simulador-"))
        const file = path.join(directory, "state.json")

        await writeFile(file, serializeState(store))
        const result = await readStateFile(file, Date.now())
        await rm(directory, { recursive: true, force: true })
        if (result.status !== "loaded") throw new Error(result.status)

        const restored = new SimulationStore()
        restored.restore(result.networks)
        const other = new SimulationEngine(restored, {
            connect: vi.fn(async () => {}),
            disconnect: vi.fn(async () => {}),
            publish: vi.fn(),
            isConnected: () => true,
        })
        other.powerOn(device.id)
        vi.advanceTimersByTime(1000)

        expect(restored.getDevice(device.id)!.dayPlans).toEqual(drawn)
        other.powerOff(device.id)
    })
})
