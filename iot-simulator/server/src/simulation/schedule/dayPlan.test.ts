import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import {
    ensurePlans,
    isScheduledOn,
    replaceSchedule,
    type DayPlan,
    type Random,
} from "@/simulation/schedule/dayPlan.js"
import { instantAt, localDate } from "@/simulation/schedule/saoPaulo.js"
import { scheduleSchema, type Schedule } from "@/simulation/schedule/scheduleSchema.js"

beforeAll(() => vi.stubEnv("TZ", "UTC"))
afterAll(() => vi.unstubAllEnvs())

// Gerador com semente (mulberry32), para o sorteio ser repetível.
function seeded(seed: number): Random {
    let state = seed
    return () => {
        state = (state + 0x6d2b79f5) | 0
        let value = Math.imul(state ^ (state >>> 15), 1 | state)
        value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    }
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const MONDAY = "2026-12-28"
const at = (date: string, time: string) => Date.parse(`${date}T${time}:00-03:00`)

const fixed = (start: string, end: string, days = EVERY_DAY) =>
    ({ type: "fixed", days, start, end }) as const
const random = (start: string, end: string, count: number, min: number, max: number) =>
    ({
        type: "random",
        days: EVERY_DAY,
        start,
        end,
        count,
        minMinutes: min,
        maxMinutes: max,
    }) as const
const scheduled = (...rules: Extract<Schedule, { mode: "scheduled" }>["rules"]): Schedule => ({
    mode: "scheduled",
    rules,
})

function isOn(schedule: Schedule, now: number): boolean {
    return isScheduledOn(schedule, ensurePlans(schedule, [], now, seeded(1)), now)
}

const todays = (plans: DayPlan[]) => Object.values(plans[1]!.rules).flat()

describe("calendário de São Paulo", () => {
    it("não depende do fuso da máquina", () => {
        expect(new Date().getTimezoneOffset()).toBe(0)
        expect(localDate(Date.parse("2026-12-28T02:00:00Z"))).toBe("2026-12-27")
        expect(instantAt(MONDAY, 8 * 60)).toBe(Date.parse("2026-12-28T11:00:00Z"))
    })
})

describe("horário fixo", () => {
    const workHours = scheduled(fixed("08:00", "18:00", [1, 2, 3, 4, 5]))

    it.each([
        ["07:59", false],
        ["08:00", true],
        ["17:59", true],
        ["18:00", false],
    ])("às %s de segunda, ligado = %s", (time, expected) => {
        expect(isOn(workHours, at(MONDAY, time))).toBe(expected)
    })

    it("não liga em dia fora da regra", () => {
        expect(isOn(workHours, at("2026-12-27", "10:00"))).toBe(false)
    })

    it("janela que passa da meia-noite pertence ao dia em que começa", () => {
        const sundayNight = scheduled(fixed("22:00", "04:00", [0]))

        expect(isOn(sundayNight, at("2026-12-27", "23:00"))).toBe(true)
        expect(isOn(sundayNight, at(MONDAY, "03:59"))).toBe(true)
        expect(isOn(sundayNight, at(MONDAY, "23:00"))).toBe(false)
        expect(isOn(sundayNight, at("2026-12-27", "03:00"))).toBe(false)
    })

    it("sempre ligado dispensa horário", () => {
        expect(isOn({ mode: "always" }, at(MONDAY, "03:00"))).toBe(true)
    })
})

describe("acionamentos variáveis", () => {
    it.each(Array.from({ length: 50 }, (_, index) => index + 1))(
        "respeitam quantidade, duração e janela sem sobreposição (semente %i)",
        (seed) => {
            const schedule = scheduled(random("07:30", "12:00", 10, 8, 27))

            const activations = todays(ensurePlans(schedule, [], at(MONDAY, "00:00"), seeded(seed)))

            expect(activations).toHaveLength(10)
            let previousEnd = at(MONDAY, "07:30")
            for (const [start, end] of activations) {
                expect(start).toBeGreaterThanOrEqual(previousEnd)
                expect((end - start) / 60_000).toBeGreaterThanOrEqual(8)
                expect((end - start) / 60_000).toBeLessThanOrEqual(27)
                previousEnd = end
            }
            expect(previousEnd).toBeLessThanOrEqual(at(MONDAY, "12:00"))
        },
    )

    it("sorteia uma vez por dia: o plano guardado não muda", () => {
        const schedule = scheduled(random("06:00", "22:00", 3, 5, 20))
        const first = ensurePlans(schedule, [], at(MONDAY, "01:00"), seeded(1))

        const later = ensurePlans(schedule, first, at(MONDAY, "23:00"), seeded(2))

        expect(later).toBe(first)
    })

    it("no dia seguinte mantém o de ontem e sorteia o novo", () => {
        const schedule = scheduled(random("22:00", "04:00", 1, 120, 240))
        const monday = ensurePlans(schedule, [], at(MONDAY, "12:00"), seeded(1))

        const tuesday = ensurePlans(schedule, monday, at("2026-12-29", "00:10"), seeded(2))

        expect(tuesday[0]).toBe(monday[1])
        expect(tuesday[1]!.date).toBe("2026-12-29")
    })
})

describe("troca de programação", () => {
    const noon = at(MONDAY, "12:00")
    const replace = (from: Schedule, to: Schedule) => {
        const plans = ensurePlans(from, [], noon, seeded(1))
        return { before: plans, after: replaceSchedule(plans, to, noon, seeded(2)) }
    }

    it("deixa o acionamento em curso terminar no horário previsto", () => {
        const to = scheduled(fixed("20:00", "21:00"))

        const { after } = replace(scheduled(fixed("11:00", "13:00")), to)

        expect(isScheduledOn(to, after, at(MONDAY, "12:59"))).toBe(true)
        expect(isScheduledOn(to, after, at(MONDAY, "13:00"))).toBe(false)
        expect(isScheduledOn(to, after, at(MONDAY, "20:30"))).toBe(true)
    })

    it("descarta os acionamentos futuros da regra removida", () => {
        const to = scheduled()

        const { after } = replace(scheduled(fixed("20:00", "21:00")), to)

        expect(isScheduledOn(to, after, at(MONDAY, "20:30"))).toBe(false)
    })

    it("aplica a regra nova a partir do próximo acionamento", () => {
        const to = scheduled(fixed("11:00", "13:00"))

        const { after } = replace(scheduled(), to)

        expect(isScheduledOn(to, after, noon)).toBe(false)
        expect(isScheduledOn(to, after, at("2026-12-28", "12:30"))).toBe(false)
    })

    it("mantém o sorteio da regra que não mudou", () => {
        const unchanged = random("06:00", "23:00", 4, 5, 20)

        const { before, after } = replace(
            scheduled(unchanged),
            scheduled(unchanged, fixed("23:00", "23:30")),
        )

        expect(todays(after)).toEqual(expect.arrayContaining(todays(before)))
    })
})

describe("validação da programação", () => {
    const issues = (rule: object) => {
        const result = scheduleSchema.safeParse({ mode: "scheduled", rules: [rule] })
        return result.success
            ? []
            : result.error.issues.map((issue) => [issue.path.join("."), issue.message])
    }

    it.each([
        ["sem dia", { ...fixed("08:00", "09:00"), days: [] }, "rules.0.days"],
        ["com duração invertida", random("08:00", "12:00", 1, 30, 10), "rules.0.maxMinutes"],
        ["que não cabe na janela", random("08:00", "09:00", 3, 10, 25), "rules.0.maxMinutes"],
        ["sem janela", fixed("08:00", "08:00"), "rules.0.end"],
    ])("recusa regra %s e aponta o campo", (_case, rule, path) => {
        expect(issues(rule)[0]![0]).toBe(path)
    })

    it("informa quanto tempo falta na janela", () => {
        expect(issues(random("08:00", "09:00", 3, 10, 25))[0]![1]).toBe(
            "Não cabe na janela. Faltam 15 min para 3 × 25 min",
        )
    })

    it("aceita até 10 regras", () => {
        const rules = Array.from({ length: 11 }, () => fixed("08:00", "09:00"))

        expect(scheduleSchema.safeParse({ mode: "scheduled", rules }).success).toBe(false)
        expect(scheduleSchema.safeParse({ mode: "scheduled", rules: rules.slice(1) }).success).toBe(
            true,
        )
    })
})
