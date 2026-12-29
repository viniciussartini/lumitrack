import { z } from "zod"

export const MAX_RULES = 10
const MAX_DAILY_ACTIVATIONS = 48
const MINUTES_PER_DAY = 24 * 60

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use o horário no formato HH:MM")

const windowShape = {
    /** 0 é domingo. A janela que passa da meia-noite pertence ao dia em que começa. */
    days: z.array(z.number().int().min(0).max(6)).min(1, "Escolha ao menos um dia"),
    start: time,
    end: time,
}

const minutes = z.number().int().min(1).max(MINUTES_PER_DAY)

/**
 * @param start Início da janela, "HH:MM".
 * @returns Minutos desde a meia-noite.
 */
export function minutesOfDay(start: string): number {
    const [hours, mins] = start.split(":")
    return Number(hours) * 60 + Number(mins)
}

/**
 * @param window Início e fim da janela. Fim menor que o início é no dia seguinte.
 * @returns Duração da janela em minutos.
 */
export function windowMinutes(window: { start: string; end: string }): number {
    const length = minutesOfDay(window.end) - minutesOfDay(window.start)
    return length > 0 ? length : length + MINUTES_PER_DAY
}

const fixedRuleSchema = z.object({ type: z.literal("fixed"), ...windowShape })

const randomRuleSchema = z.object({
    type: z.literal("random"),
    ...windowShape,
    count: z.number().int().min(1).max(MAX_DAILY_ACTIVATIONS),
    minMinutes: minutes,
    maxMinutes: minutes,
})

const ruleSchema = z
    .discriminatedUnion("type", [fixedRuleSchema, randomRuleSchema])
    .superRefine((rule, context) => {
        if (rule.start === rule.end) {
            context.addIssue({
                code: "custom",
                path: ["end"],
                message: "O fim precisa ser diferente do início",
            })
            return
        }
        if (rule.type !== "random") return
        if (rule.minMinutes > rule.maxMinutes) {
            context.addIssue({
                code: "custom",
                path: ["maxMinutes"],
                message: "A duração máxima precisa ser igual ou maior que a mínima",
            })
            return
        }
        const missing = rule.count * rule.maxMinutes - windowMinutes(rule)
        if (missing > 0) {
            context.addIssue({
                code: "custom",
                path: ["maxMinutes"],
                message: `Não cabe na janela. Faltam ${missing} min para ${rule.count} × ${rule.maxMinutes} min`,
            })
        }
    })

/** Quando a carga de um medidor funciona. Sem regra, ela só liga à mão. */
export const scheduleSchema = z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("always") }),
    z.object({ mode: z.literal("scheduled"), rules: z.array(ruleSchema).max(MAX_RULES) }),
])

export type ScheduleRule = z.infer<typeof ruleSchema>
export type Schedule = z.infer<typeof scheduleSchema>
