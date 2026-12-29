import { describe, expect, it } from "vitest"
import { nextActivation, todaySpans } from "./day"
import {
    deviceMonthlyKwh,
    exampleDay,
    newRule,
    toForm,
    toSchedule,
    validateSchedule,
    type RuleForm,
} from "./schedule"
import { device } from "@/tests/fixtures"

// Segunda-feira, 12:00 em São Paulo.
const NOON = Date.parse("2027-01-11T15:00:00Z")
const form = (patch: Partial<RuleForm>) => ({
    mode: "scheduled" as const,
    rules: [{ ...newRule(), ...patch }],
})

describe("validateSchedule", () => {
    it.each([
        ["sem dia", { days: [] }, "0.days"],
        ["com fim igual ao início", { end: "08:00" }, "0.end"],
        ["com mínima maior que a máxima", { minMinutes: "40" }, "0.maxMinutes"],
        ["com quantidade fora da faixa", { count: "49" }, "0.count"],
    ])("aponta o campo da regra %s", (_case, patch, field) => {
        expect(Object.keys(validateSchedule(form(patch)))).toEqual([field])
    })

    it("informa o tempo que falta quando não cabe na janela", () => {
        const errors = validateSchedule(form({ count: "12", maxMinutes: "30" }))

        expect(errors["0.maxMinutes"]).toBe("Não cabe na janela. Faltam 120 min para 12 × 30 min.")
    })

    it("não exige duração de quem funciona a janela inteira", () => {
        expect(validateSchedule(form({ type: "fixed", count: "" }))).toEqual({})
    })
})

describe("formulário", () => {
    it("vai e volta sem mudar a programação", () => {
        const schedule = toSchedule(form({}))

        expect(toSchedule(toForm(schedule))).toEqual(schedule)
    })

    it("mostra como exemplo a quantidade de acionamentos pedida, sem sobreposição", () => {
        const { ahead, spans } = exampleDay(form({ count: "3" }), 1)

        expect(ahead).toBe(0)
        expect(spans).toHaveLength(3)
        expect(spans.every(([start], index) => index === 0 || start >= spans[index - 1]![1])).toBe(
            true,
        )
    })

    it("procura o primeiro dia com regra para o exemplo", () => {
        expect(exampleDay(form({ days: [3], type: "fixed" }), 1)).toEqual({
            ahead: 2,
            spans: [[480, 720]],
        })
    })
})

describe("estimativa e dia do medidor", () => {
    const at = (time: string) => Date.parse(`2027-01-11T${time}:00-03:00`)

    it("soma as partes e a carga de base", () => {
        const source = device({ id: "a" })
        const total = device({ id: "t", aggregate: { baseLoadW: 100, sourceIds: ["a"] } })

        expect(deviceMonthlyKwh(total, [source, total])).toBeCloseTo(1000 * 0.72 + 72)
    })

    it("mostra os trechos sorteados de hoje e o próximo", () => {
        const scheduled = device({
            schedule: toSchedule(form({})),
            dayPlans: [
                { date: "2027-01-11", rules: { a: [[at("13:00"), at("13:30")]] }, carried: [] },
            ],
        })

        expect(todaySpans(scheduled, NOON)).toEqual([[780, 810]])
        expect(nextActivation(scheduled, NOON)).toBe("Hoje, às 13:00")
    })

    it("informa só a janela quando o próximo é de um dia ainda não sorteado", () => {
        const scheduled = device({ schedule: toSchedule(form({})) })

        expect(todaySpans(scheduled, NOON)).toBeNull()
        expect(nextActivation(scheduled, NOON)).toBe("Amanhã, entre 08:00 e 12:00")
    })
})
