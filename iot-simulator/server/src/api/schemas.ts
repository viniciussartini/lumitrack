import { z } from "zod"
import { deviceParamsSchema } from "@/simulation/paramsSchema.js"

export const createNetworkSchema = z.object({
    name: z.string().min(1),
})

export const createDeviceSchema = z.object({
    name: z.string().min(1),
    topic: z.string().min(1),
    params: deviceParamsSchema.partial().optional(),
})

export const updateDeviceSchema = z.object({
    name: z.string().min(1).optional(),
    topic: z.string().min(1).optional(),
    params: deviceParamsSchema.partial().optional(),
})

export const powerSchema = z.object({
    on: z.boolean(),
})

export const anomalySchema = z.object({
    multiplier: z.number().positive().default(3),
    durationSeconds: z.number().positive().default(30),
})
