import { describe, it, expect, vi } from "vitest"
import request from "supertest"
import { SimulationStore } from "@/simulation/store.js"
import { SimulationEngine } from "@/simulation/simulationEngine.js"
import { createApp } from "@/api/app.js"

const API_TOKEN = "token-de-teste-para-rotas-protegidas"
const RULE = { type: "fixed", days: [1], start: "08:00", end: "18:00" }

function createTestApp() {
    const store = new SimulationStore()
    const engine = new SimulationEngine(store, {
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(async () => {}),
        publish: vi.fn(),
        isConnected: () => true,
    })
    const app = createApp({ store, engine, apiToken: API_TOKEN })
    const network = store.createNetwork("Casa Teste")
    const add = (name: string) => store.createDevice(network.id, { name, topic: `sim/${name}` })!

    const send = (method: "put" | "post" | "delete", url: string, body?: object) => {
        const call = request(app)[method](`/api/devices/${url}`)
        return call.set("Authorization", `Bearer ${API_TOKEN}`).send(body)
    }

    return { store, send, meter: add("sala"), general: add("geral") }
}

describe("programação", () => {
    it("PUT /:id/schedule grava a programação", async () => {
        const { send, store, meter } = createTestApp()
        const schedule = { mode: "scheduled", rules: [RULE] }

        const res = await send("put", `${meter.id}/schedule`, schedule)

        expect(res.status).toBe(200)
        expect(store.getDevice(meter.id)!.schedule).toEqual(schedule)
    })

    it.each([
        ["sem dia", { ...RULE, days: [] }, "days"],
        ["com fim igual ao início", { ...RULE, end: "08:00" }, "end"],
        [
            "que não cabe na janela",
            { ...RULE, type: "random", count: 10, minMinutes: 5, maxMinutes: 90 },
            "maxMinutes",
        ],
    ])("recusa regra %s e aponta o campo", async (_caso, rule, field) => {
        const { send, meter } = createTestApp()

        const res = await send("put", `${meter.id}/schedule`, { mode: "scheduled", rules: [rule] })

        expect(res.status).toBe(422)
        expect(res.body.details[0].path).toEqual(["rules", 0, field])
    })

    it("recusa mais de 10 regras", async () => {
        const { send, meter } = createTestApp()
        const rules = Array.from({ length: 11 }, () => RULE)

        const res = await send("put", `${meter.id}/schedule`, { mode: "scheduled", rules })

        expect(res.status).toBe(422)
    })

    it("responde 404 para medidor inexistente", async () => {
        const { send } = createTestApp()

        const res = await send("put", "nao-existe/schedule", { mode: "always" })

        expect(res.status).toBe(404)
    })
})

describe("acionamento manual", () => {
    it("liga e encerra a carga", async () => {
        const { send, store, meter } = createTestApp()

        await send("post", `${meter.id}/load`, { durationMinutes: 30 }).expect(200)
        expect(store.getDevice(meter.id)!.manualUntil).toBeGreaterThan(Date.now())

        await send("delete", `${meter.id}/load`).expect(200)
        expect(store.getDevice(meter.id)!.manualUntil).toBeNull()
    })

    it.each([0, 241, 1.5])("recusa a duração de %s minutos", async (durationMinutes) => {
        const { send, meter } = createTestApp()

        await send("post", `${meter.id}/load`, { durationMinutes }).expect(422)
    })
})

describe("medidor de soma", () => {
    it("PUT e DELETE /:id/aggregate definem e desfazem a soma", async () => {
        const { send, store, meter, general } = createTestApp()
        const aggregate = { baseLoadW: 150, sourceIds: [meter.id] }

        await send("put", `${general.id}/aggregate`, aggregate).expect(200)
        expect(store.getDevice(general.id)!.aggregate).toEqual(aggregate)

        await send("delete", `${general.id}/aggregate`).expect(200)
        expect(store.getDevice(general.id)!.aggregate).toBeNull()
    })

    it("não aceita programação nem acionamento", async () => {
        const { send, meter, general } = createTestApp()
        await send("put", `${general.id}/aggregate`, { baseLoadW: 0, sourceIds: [meter.id] })

        await send("put", `${general.id}/schedule`, { mode: "always" }).expect(422)
        await send("post", `${general.id}/load`, { durationMinutes: 5 }).expect(422)
    })

    it("recusa somar a si mesmo, um inexistente ou outro total", async () => {
        const { send, meter, general } = createTestApp()
        const sum = (id: string, sourceIds: string[]) =>
            send("put", `${id}/aggregate`, { baseLoadW: 0, sourceIds })

        await sum(general.id, [general.id]).expect(422)
        await sum(general.id, ["nao-existe"]).expect(422)
        await sum(general.id, [meter.id, meter.id]).expect(422)

        await sum(general.id, [meter.id]).expect(200)
        // O medidor já entra na soma do geral, então não pode virar um total.
        await sum(meter.id, []).expect(422)
    })
})
