import { DAY_MINUTES, toMinutes } from "@/lib/time"
import { formatNumber } from "@/lib/format"
import type { Span } from "@/lib/day"
import type { Schedule, ScheduleRule, VirtualDevice } from "@/types"

export const MAX_RULES = 10

/** Regra como está no formulário: os números ainda são texto. */
export interface RuleForm {
    type: ScheduleRule["type"]
    days: number[]
    start: string
    end: string
    count: string
    minMinutes: string
    maxMinutes: string
}

export interface ScheduleForm {
    mode: Schedule["mode"]
    rules: RuleForm[]
}

/** Mensagens por campo, com a chave `regra.campo`. */
export type FieldErrors = Record<string, string>

/**
 * @param days Dias iniciais da regra.
 * @returns Uma regra nova, com valores para o administrador ajustar.
 */
export function newRule(days = [0, 1, 2, 3, 4, 5, 6]): RuleForm {
    return {
        type: "random",
        days,
        start: "08:00",
        end: "12:00",
        count: "1",
        minMinutes: "10",
        maxMinutes: "30",
    }
}

function toRuleForm(rule: ScheduleRule): RuleForm {
    const { type, days, start, end } = rule
    const base = { ...newRule(days), type, start, end }
    if (rule.type === "fixed") return base

    return {
        ...base,
        count: String(rule.count),
        minMinutes: String(rule.minMinutes),
        maxMinutes: String(rule.maxMinutes),
    }
}

/**
 * @param schedule Programação gravada.
 * @returns O formulário preenchido com ela.
 */
export function toForm(schedule: Schedule): ScheduleForm {
    const rules = schedule.mode === "scheduled" ? schedule.rules : []
    return { mode: schedule.mode, rules: rules.length ? rules.map(toRuleForm) : [newRule()] }
}

/**
 * @param form Formulário já validado.
 * @returns A programação a enviar ao simulador.
 */
export function toSchedule({ mode, rules }: ScheduleForm): Schedule {
    if (mode === "always") return { mode }
    return {
        mode,
        rules: rules.map(({ type, days, start, end, count, minMinutes, maxMinutes }) =>
            type === "fixed"
                ? { type, days, start, end }
                : {
                      type,
                      days,
                      start,
                      end,
                      count: Number(count),
                      minMinutes: Number(minMinutes),
                      maxMinutes: Number(maxMinutes),
                  },
        ),
    }
}

/**
 * @param rule Janela da regra.
 * @returns A duração em minutos. Um fim menor que o início cai no dia seguinte.
 */
export function windowMinutes(rule: { start: string; end: string }): number {
    const length = toMinutes(rule.end) - toMinutes(rule.start)
    return length <= 0 ? length + DAY_MINUTES : length
}

const isWhole = (value: string, min: number, max: number) =>
    Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max

function windowErrors(rule: RuleForm): FieldErrors {
    const errors: FieldErrors = {}
    if (!rule.days.length) errors["days"] = "Escolha ao menos um dia."
    if (!rule.start) errors["start"] = "Informe o início."
    if (!rule.end) errors["end"] = "Informe o fim."
    else if (rule.start === rule.end) errors["end"] = "O fim precisa ser diferente do início."
    return errors
}

function durationErrors(rule: RuleForm, windowOk: boolean): FieldErrors {
    const errors: FieldErrors = {}
    if (!isWhole(rule.count, 1, 48)) errors["count"] = "De 1 a 48 acionamentos."
    if (!isWhole(rule.minMinutes, 1, DAY_MINUTES)) errors["minMinutes"] = "De 1 a 1.440 minutos."
    if (!isWhole(rule.maxMinutes, 1, DAY_MINUTES)) {
        errors["maxMinutes"] = "De 1 a 1.440 minutos."
    } else if (Number(rule.maxMinutes) < Number(rule.minMinutes)) {
        errors["maxMinutes"] = "A duração máxima precisa ser igual ou maior que a mínima."
    } else if (windowOk && !errors["count"]) {
        const missing = Number(rule.count) * Number(rule.maxMinutes) - windowMinutes(rule)
        if (missing > 0) {
            errors["maxMinutes"] =
                `Não cabe na janela. Faltam ${formatNumber(missing)} min para ${rule.count} × ${rule.maxMinutes} min.`
        }
    }
    return errors
}

/**
 * As mesmas recusas do simulador, para apontar o campo antes de salvar.
 *
 * @param form Formulário.
 * @returns As mensagens por campo; vazio quando pode salvar.
 */
export function validateSchedule({ mode, rules }: ScheduleForm): FieldErrors {
    if (mode === "always") return {}
    return Object.fromEntries(
        rules.flatMap((rule, index) => {
            const window = windowErrors(rule)
            const windowOk = !window["start"] && !window["end"]
            const errors = {
                ...window,
                ...(rule.type === "random" && durationErrors(rule, windowOk)),
            }
            return Object.entries(errors).map(([field, message]) => [`${index}.${field}`, message])
        }),
    )
}

// Sorteio só para o exemplo: o do dia é o do simulador.
function exampleRandom(seed: string): () => number {
    let state = 2166136261
    for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
    return () => {
        state = (state + 0x6d2b79f5) | 0
        let value = Math.imul(state ^ (state >>> 15), 1 | state)
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    }
}

function ruleSpans(rule: RuleForm, seed: string): Span[] {
    const first = toMinutes(rule.start)
    if (rule.type === "fixed") return [[first, first + windowMinutes(rule)]]

    const random = exampleRandom(seed)
    const min = Number(rule.minMinutes)
    const durations = Array.from({ length: Number(rule.count) }, () =>
        Math.round(min + random() * (Number(rule.maxMinutes) - min)),
    )
    const slack = windowMinutes(rule) - durations.reduce((sum, value) => sum + value, 0)
    const gaps = durations.map(() => random() * Math.max(0, slack)).sort((a, b) => a - b)

    let used = 0
    return durations.map((duration, index) => {
        const start = first + Math.round(gaps[index]!) + used
        used += duration
        return [start, start + duration]
    })
}

/**
 * @param form Formulário válido.
 * @param weekday Dia da semana de hoje.
 * @returns Um dia de exemplo, a partir de hoje, com os trechos ligados.
 */
export function exampleDay(form: ScheduleForm, weekday: number): { ahead: number; spans: Span[] } {
    if (form.mode === "always") return { ahead: 0, spans: [[0, DAY_MINUTES]] }

    for (let ahead = 0; ahead < 7; ahead++) {
        const spans = [-1, 0].flatMap((offset) => {
            const day = (weekday + ahead + offset + 7) % 7
            return form.rules.flatMap((rule, index) =>
                rule.days.includes(day)
                    ? ruleSpans(rule, `${index}:${day}`).map(([a, b]): Span => [
                          a + offset * DAY_MINUTES,
                          b + offset * DAY_MINUTES,
                      ])
                    : [],
            )
        })
        const clipped = spans
            .map(([a, b]): Span => [Math.max(0, a), Math.min(DAY_MINUTES, b)])
            .filter(([a, b]) => b > a)
            .sort((a, b) => a[0] - b[0])
        if (clipped.length) return { ahead, spans: clipped }
    }
    return { ahead: 0, spans: [] }
}

// 30 dias de 24 horas, em milhares de horas.
const MONTH_KILOHOURS = 0.72

/**
 * @param schedule Programação.
 * @param watts Potência nominal da carga.
 * @returns O consumo estimado por mês, em kWh, pela duração média das regras.
 */
export function monthlyKwh(schedule: Schedule, watts: number): number {
    if (schedule.mode === "always") return watts * MONTH_KILOHOURS
    const hours = schedule.rules.reduce((sum, rule) => {
        const minutes =
            rule.type === "fixed"
                ? windowMinutes(rule)
                : (rule.count * (rule.minMinutes + rule.maxMinutes)) / 2
        return sum + ((minutes / 60) * rule.days.length * 30) / 7
    }, 0)
    return (hours * watts) / 1000
}

/**
 * @param device Medidor, próprio ou de soma.
 * @param all Todos os medidores, para achar os somados.
 * @returns O consumo estimado por mês, em kWh.
 */
export function deviceMonthlyKwh(device: VirtualDevice, all: VirtualDevice[]): number {
    if (!device.aggregate) return monthlyKwh(device.schedule, device.params.nominalPowerW)
    const { baseLoadW, sourceIds } = device.aggregate
    return all
        .filter((other) => sourceIds.includes(other.id) && !other.aggregate)
        .reduce(
            (sum, other) => sum + monthlyKwh(other.schedule, other.params.nominalPowerW),
            baseLoadW * MONTH_KILOHOURS,
        )
}
