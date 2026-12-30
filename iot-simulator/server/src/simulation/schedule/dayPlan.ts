import { addDays, instantAt, localDate, weekday } from "@/simulation/schedule/saoPaulo.js"
import {
    minutesOfDay,
    windowMinutes,
    type Schedule,
    type ScheduleRule,
} from "@/simulation/schedule/scheduleSchema.js"

/** Período contínuo com a carga ligada, do instante inicial ao final (exclusivo). */
export type Activation = [start: number, end: number]

/**
 * Acionamentos de um dia, sorteados uma vez. `rules` guarda os de cada regra;
 * `carried`, os já iniciados de regras que deixaram de existir.
 */
export interface DayPlan {
    date: string
    rules: Record<string, Activation[]>
    carried: Activation[]
}

/** Fonte de números em [0, 1), trocada nos testes por uma com semente. */
export type Random = () => number

// Duas regras iguais são duas regras: a ordem de repetição entra na chave.
function keyedRules(schedule: Schedule): [string, ScheduleRule][] {
    if (schedule.mode === "always") return []
    const seen = new Map<string, number>()
    return schedule.rules.map((rule) => {
        const content = JSON.stringify(rule)
        const repetition = seen.get(content) ?? 0
        seen.set(content, repetition + 1)
        return [`${repetition}:${content}`, rule]
    })
}

// Sorteia as durações, reparte a sobra da janela entre os intervalos e encaixa
// um acionamento depois do outro, o que impede a sobreposição.
function drawMinutes(
    rule: Extract<ScheduleRule, { type: "random" }>,
    random: Random,
): [number, number][] {
    const span = rule.maxMinutes - rule.minMinutes
    const durations = Array.from(
        { length: rule.count },
        () => rule.minMinutes + Math.floor(random() * (span + 1)),
    )
    const slack = windowMinutes(rule) - durations.reduce((sum, value) => sum + value, 0)
    const gaps = durations.map(() => Math.floor(random() * (slack + 1))).sort((a, b) => a - b)

    let used = minutesOfDay(rule.start)
    return durations.map((duration, index) => {
        const start = used + gaps[index]!
        used += duration
        return [start, start + duration]
    })
}

function drawRule(rule: ScheduleRule, date: string, random: Random): Activation[] {
    if (!rule.days.includes(weekday(date))) return []
    const periods: [number, number][] =
        rule.type === "fixed"
            ? [[minutesOfDay(rule.start), minutesOfDay(rule.start) + windowMinutes(rule)]]
            : drawMinutes(rule, random)
    return periods.map(([start, end]) => [instantAt(date, start), instantAt(date, end)])
}

function drawDay(schedule: Schedule, date: string, random: Random): DayPlan {
    const rules = Object.fromEntries(
        keyedRules(schedule).map(([key, rule]) => [key, drawRule(rule, date, random)]),
    )
    return { date, rules, carried: [] }
}

/**
 * Garante os planos de ontem (por causa das janelas que passam da meia-noite) e
 * de hoje, sorteando só o que ainda não existe.
 *
 * @param schedule Programação em vigor.
 * @param plans Planos guardados.
 * @param now Instante atual.
 * @param random Fonte do sorteio.
 * @returns Os dois planos, ou o próprio `plans` se nada mudou.
 */
export function ensurePlans(
    schedule: Schedule,
    plans: DayPlan[],
    now: number,
    random: Random,
): DayPlan[] {
    const today = localDate(now)
    const dates = [addDays(today, -1), today]
    const current = dates.every((date, index) => plans[index]?.date === date)
    if (current && plans.length === dates.length) return plans

    return dates.map(
        (date) => plans.find((plan) => plan.date === date) ?? drawDay(schedule, date, random),
    )
}

function replaceInDay(plan: DayPlan, schedule: Schedule, now: number, random: Random): DayPlan {
    const started = ([start]: Activation) => start <= now
    const next = keyedRules(schedule)
    const kept = new Set(next.map(([key]) => key))

    const carried = Object.entries(plan.rules)
        .filter(([key]) => !kept.has(key))
        .flatMap(([, activations]) => activations.filter(started))
    const rules = Object.fromEntries(
        next.map(([key, rule]) => [
            key,
            plan.rules[key] ??
                drawRule(rule, plan.date, random).filter((activation) => !started(activation)),
        ]),
    )

    return { date: plan.date, rules, carried: [...plan.carried, ...carried] }
}

/**
 * Troca a programação sem mexer no que já começou: regra igual mantém o
 * sorteio, e regra nova ou alterada vale a partir do próximo acionamento.
 *
 * @param plans Planos da programação anterior, já atualizados para `now`.
 * @param schedule Nova programação.
 * @param now Instante da troca.
 * @param random Fonte do sorteio.
 * @returns Os planos da nova programação.
 */
export function replaceSchedule(
    plans: DayPlan[],
    schedule: Schedule,
    now: number,
    random: Random,
): DayPlan[] {
    return plans.map((plan) => replaceInDay(plan, schedule, now, random))
}

/**
 * @param schedule Programação em vigor.
 * @param plans Planos atualizados para `now`.
 * @param now Instante consultado.
 * @returns `true` se a programação mantém a carga ligada.
 */
export function isScheduledOn(schedule: Schedule, plans: DayPlan[], now: number): boolean {
    if (schedule.mode === "always") return true
    return plans
        .flatMap((plan) => [...Object.values(plan.rules).flat(), ...plan.carried])
        .some(([start, end]) => now >= start && now < end)
}
