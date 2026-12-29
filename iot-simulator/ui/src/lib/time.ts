// Os horários do simulador são os de São Paulo, qualquer que seja o fuso de
// quem abre o painel.
const FORMAT = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
})

export const DAY_MINUTES = 1440
export const DAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]

export interface Clock {
    /** Data local, `AAAA-MM-DD`. */
    date: string
    /** 0 é domingo. */
    weekday: number
    /** Minutos desde a meia-noite local. */
    minutes: number
}

/**
 * @param epochMs Instante.
 * @returns Data, dia da semana e minuto do dia em São Paulo.
 */
export function clockAt(epochMs: number): Clock {
    const part = Object.fromEntries(
        FORMAT.formatToParts(epochMs).map(({ type, value }) => [type, value]),
    )
    const date = `${part["year"]}-${part["month"]}-${part["day"]}`
    return {
        date,
        weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
        minutes: Number(part["hour"]) * 60 + Number(part["minute"]),
    }
}

/**
 * @param minutes Minutos desde a meia-noite, podendo passar de um dia.
 * @returns O horário `HH:MM`, com 1440 escrito como `24:00`.
 */
export function formatMinutes(minutes: number): string {
    if (minutes === DAY_MINUTES) return "24:00"
    const inDay = ((Math.floor(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
    const two = (value: number) => String(value).padStart(2, "0")
    return `${two(Math.floor(inDay / 60))}:${two(inDay % 60)}`
}

/**
 * @param time Horário `HH:MM`.
 * @returns Os minutos desde a meia-noite.
 */
export function toMinutes(time: string): number {
    const [hours, minutes] = time.split(":")
    return Number(hours) * 60 + Number(minutes)
}
