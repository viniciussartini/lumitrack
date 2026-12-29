import { z } from "zod"

/**
 * Limites dos parâmetros de um dispositivo. Valem para o que chega pela API e
 * para o que é lido do arquivo de configuração.
 */
export const deviceProfileSchema = z.enum([
    "RESIDENTIAL_STEADY",
    "COMMERCIAL_HVAC",
    "INDUSTRIAL_MOTOR",
    "CUSTOM",
])

export const deviceParamsSchema = z.object({
    nominalVoltage: z.number().positive(),
    nominalPowerW: z.number().positive(),
    powerFactorBase: z.number().min(0).max(1),
    noiseAmplitudePercent: z.number().min(0).max(100),
    profile: deviceProfileSchema,
})
