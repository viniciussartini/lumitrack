import { clockAt, DAY_MINUTES, DAY_NAMES, formatMinutes, toMinutes, type Clock } from "@/lib/time"
import { capitalize } from "@/lib/format"
import type { Activation, VirtualDevice } from "@/types"

/** Trecho do dia, em minutos desde a meia-noite. */
export type Span = [start: number, end: number]

const MINUTE_MS = 60_000

function toSpan([start, end]: Activation, now: number, clock: Clock): Span {
    const midnight = now - (now % MINUTE_MS) - clock.minutes * MINUTE_MS
    const minute = (instant: number) =>
        Math.min(DAY_MINUTES, Math.max(0, Math.round((instant - midnight) / MINUTE_MS)))
    return [minute(start), minute(end)]
}

/**
 * @param device Medidor com carga própria.
 * @param now Instante consultado.
 * @returns Os trechos de hoje com a carga ligada pela programação, ou `null`
 * quando o simulador ainda não sorteou o dia deste medidor.
 */
export function todaySpans(device: VirtualDevice, now: number): Span[] | null {
    if (device.schedule.mode === "always") return [[0, DAY_MINUTES]]
    const clock = clockAt(now)
    if (!device.dayPlans.some((plan) => plan.date === clock.date)) return null

    return device.dayPlans
        .flatMap((plan) => [...Object.values(plan.rules).flat(), ...plan.carried])
        .map((activation) => toSpan(activation, now, clock))
        .filter(([start, end]) => end > start)
        .sort((a, b) => a[0] - b[0])
}

/**
 * Os dias seguintes ainda não foram sorteados, então deles só se informa a
 * janela da primeira regra.
 *
 * @param device Medidor com carga própria.
 * @param now Instante consultado.
 * @returns Descrição do próximo acionamento.
 */
export function nextActivation(device: VirtualDevice, now: number): string {
    const { schedule } = device
    if (schedule.mode === "always") return "Sempre ligada"

    const clock = clockAt(now)
    const today = todaySpans(device, now)?.find(([start]) => start > clock.minutes)
    if (today) return `Hoje, às ${formatMinutes(today[0])}`

    for (let ahead = 1; ahead <= 7; ahead++) {
        const weekday = (clock.weekday + ahead) % 7
        const [first] = schedule.rules
            .filter((rule) => rule.days.includes(weekday))
            .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
        if (!first) continue

        const day = ahead === 1 ? "Amanhã" : capitalize(DAY_NAMES[weekday]!)
        return first.type === "fixed"
            ? `${day}, às ${first.start}`
            : `${day}, entre ${first.start} e ${first.end}`
    }
    return "Nenhum"
}

/**
 * @param spans Trechos do dia.
 * @returns Os trechos por extenso.
 */
export function describeSpans(spans: Span[]): string {
    return spans.map(([a, b]) => `${formatMinutes(a)} a ${formatMinutes(b)}`).join(", ")
}
