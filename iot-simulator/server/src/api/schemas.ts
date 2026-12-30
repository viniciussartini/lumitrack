import { z } from "zod"
import { deviceParamsSchema } from "@/simulation/paramsSchema.js"

export const createNetworkSchema = z.object({
    name: z.string().min(1),
})

const topicSchema = z
    .string()
    .min(1)
    .regex(/^[^#+\s]+$/, "O tópico não pode ter espaço, # ou +.")

export const createDeviceSchema = z.object({
    name: z.string().min(1),
    topic: topicSchema,
    params: deviceParamsSchema.partial().optional(),
})

export const updateDeviceSchema = z.object({
    name: z.string().min(1).optional(),
    topic: topicSchema.optional(),
    params: deviceParamsSchema.partial().optional(),
})

export const powerSchema = z.object({
    on: z.boolean(),
})

export const anomalySchema = z.object({
    multiplier: z.number().positive().default(3),
    durationSeconds: z.number().positive().default(30),
})

export const loadSchema = z.object({
    durationMinutes: z.number().int().min(1).max(240),
})

export const aggregateSchema = z.object({
    baseLoadW: z.number().min(0).max(1_000_000),
    sourceIds: z
        .array(z.string().min(1))
        .refine((ids) => new Set(ids).size === ids.length, "Cada medidor entra uma vez na soma."),
})
