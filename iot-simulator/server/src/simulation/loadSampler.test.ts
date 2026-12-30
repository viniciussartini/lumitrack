import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LoadSampler } from "./loadSampler.js"
import { SimulationStore } from "./store.js"
import type { Schedule } from "./schedule/scheduleSchema.js"
import type { VirtualDevice } from "./types.js"

// Segunda-feira, 12:00 em São Paulo.
const NOON = Date.parse("2027-01-11T15:00:00Z")
const OFF: Schedule = { mode: "scheduled", rules: [] }
const ON: Schedule = { mode: "always" }

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOON)
})

afterEach(() => vi.useRealTimers())

function setup(schedule: Schedule) {
    const store = new SimulationStore()
    const network = store.createNetwork("Casa")
    const add = (topic: string, own: Schedule = schedule) =>
        store.createDevice(network.id, {
            name: topic,
            topic,
            schedule: own,
            params: { nominalPowerW: 1000, powerFactorBase: 0.8 },
        })!
    const sampler = new LoadSampler(store)
    const sample = (device: VirtualDevice) => sampler.sampleAt(device, Date.now())
    return { store, add, sample }
}

const anomaly = { active: true, multiplier: 3, endsAt: NOON + 60_000 }

describe("carga desligada", () => {
    it("informa tensão e frequência normais, sem corrente nem potência", () => {
        const { add, sample } = setup(OFF)

        const reading = sample(add("a"))

        expect(reading.voltage).toBeGreaterThan(200)
        expect(reading.frequencyHz).toBeCloseTo(60, 0)
        expect(reading).toMatchObject({
            current: 0,
            currentPhaseA: 0,
            powerW: 0,
            activePowerPhaseA: 0,
            reactivePowerVar: 0,
            apparentPowerVa: 0,
            thdCurrentPhaseA: 0,
            powerFactor: 0.8,
            powerFactorPhaseA: 0.8,
        })
    })
})

describe("precedência", () => {
    it("o acionamento manual liga a carga que a programação desligou", () => {
        const { store, add, sample } = setup(OFF)
        const device = add("a")
        store.setManual(device.id, NOON + 60_000)

        expect(sample(device).powerW).toBeGreaterThan(800)
    })

    it("o acionamento manual vencido devolve a carga à programação", () => {
        const { store, add, sample } = setup(OFF)
        const device = add("a")
        store.setManual(device.id, NOON)

        expect(sample(device).powerW).toBe(0)
    })

    it("a anomalia multiplica a potência nominal com a carga desligada", () => {
        const { store, add, sample } = setup(OFF)
        const device = add("a")
        store.setAnomaly(device.id, anomaly)

        expect(sample(device).powerW).toBeGreaterThan(2500)
    })

    it("a anomalia vale também durante o acionamento manual", () => {
        const { store, add, sample } = setup(OFF)
        const device = add("a")
        store.setManual(device.id, NOON + 60_000)
        store.setAnomaly(device.id, anomaly)

        expect(sample(device).powerW).toBeGreaterThan(2500)
    })

    it.each([
        ["a programação", () => {}],
        ["a anomalia", (s: SimulationStore, id: string) => s.setAnomaly(id, anomaly)],
        ["o acionamento manual", (s: SimulationStore, id: string) => s.setManual(id, NOON + 9e4)],
    ])("medidor fora do ar não publica, mesmo com %s", async (_caso, arrange) => {
        const { SimulationEngine } = await import("./simulationEngine.js")
        const { store, add } = setup(ON)
        const publish = vi.fn()
        const engine = new SimulationEngine(store, {
            connect: vi.fn(async () => {}),
            disconnect: vi.fn(async () => {}),
            publish,
            isConnected: () => true,
        })
        const device = add("a")
        arrange(store, device.id)

        engine.powerOn(device.id)
        engine.powerOff(device.id)
        publish.mockClear()
        vi.advanceTimersByTime(5000)

        expect(publish).not.toHaveBeenCalled()
    })
})

describe("medidor de soma", () => {
    it("soma os submedidores do mesmo instante e a carga de base", () => {
        const { store, add, sample } = setup(ON)
        const first = add("a")
        const second = add("b")
        const general = add("geral")
        store.setAggregate(general.id, { baseLoadW: 150, sourceIds: [first.id, second.id] })

        const total = sample(general)
        const parts = [sample(first), sample(second)]
        const active = parts[0]!.powerW + parts[1]!.powerW + 150
        const reactive =
            parts[0]!.reactivePowerVar + parts[1]!.reactivePowerVar + 150 * Math.tan(Math.acos(0.8))

        expect(total.powerW).toBeCloseTo(active, 0)
        expect(total.reactivePowerVar).toBeCloseTo(reactive, 0)
        expect(total.apparentPowerVa).toBeCloseTo(Math.hypot(active, reactive), 0)
        expect(total.powerFactor).toBeCloseTo(active / Math.hypot(active, reactive), 2)
    })

    it("conta o submedidor que está fora do ar", () => {
        const { store, add, sample } = setup(ON)
        const source = add("a")
        const general = add("geral")
        store.setAggregate(general.id, { baseLoadW: 0, sourceIds: [source.id] })

        expect(source.poweredOn).toBe(false)
        expect(sample(general).powerW).toBeGreaterThan(800)
    })

    it("sem carga de base e com as partes desligadas, informa zero", () => {
        const { store, add, sample } = setup(OFF)
        const general = add("geral")
        store.setAggregate(general.id, { baseLoadW: 0, sourceIds: [add("a").id, "removido"] })

        expect(sample(general)).toMatchObject({ powerW: 0, current: 0, powerFactor: 0.8 })
    })
})
