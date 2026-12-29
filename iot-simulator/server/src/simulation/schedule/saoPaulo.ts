/**
 * Calendário de `America/Sao_Paulo`, independente do fuso da máquina. Uma data
 * é o texto "AAAA-MM-DD" do dia local.
 */

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
})

// O relógio de parede local, escrito como se fosse um instante UTC.
function wallClock(epochMs: number): number {
    const parts = Object.fromEntries(
        formatter.formatToParts(epochMs).map((part) => [part.type, Number(part.value)]),
    )
    return Date.UTC(
        parts.year!,
        parts.month! - 1,
        parts.day!,
        parts.hour!,
        parts.minute!,
        parts.second!,
    )
}

/**
 * @param epochMs Instante.
 * @returns A data local.
 */
export function localDate(epochMs: number): string {
    return new Date(wallClock(epochMs)).toISOString().slice(0, 10)
}

/**
 * @param date Data local.
 * @param days Dias a somar, negativo para voltar.
 * @returns A data deslocada.
 */
export function addDays(date: string, days: number): string {
    return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10)
}

/**
 * @param date Data local.
 * @returns Dia da semana, 0 para domingo.
 */
export function weekday(date: string): number {
    return new Date(Date.parse(date)).getUTCDay()
}

/**
 * @param date Data local.
 * @param minutes Minutos desde a meia-noite dessa data; passando de um dia,
 *   caem no seguinte.
 * @returns O instante correspondente.
 */
export function instantAt(date: string, minutes: number): number {
    const wall = Date.parse(date) + minutes * MINUTE_MS
    const guess = wall - (wallClock(wall) - wall)
    return wall - (wallClock(guess) - guess)
}
