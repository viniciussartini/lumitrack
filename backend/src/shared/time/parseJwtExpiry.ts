import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from "@/shared/time/durations.js"

/** Formato aceito nas variáveis de expiração: inteiro positivo seguido de s, m, h ou d. */
export const JWT_EXPIRY_PATTERN = /^([1-9]\d*)([smhd])$/

const UNIT_MS: Record<string, number> = { s: SECOND_MS, m: MINUTE_MS, h: HOUR_MS, d: DAY_MS }

/**
 * Converte a expiração do JWT (ex.: "15m", "7d") para milissegundos. É a fonte
 * do `expiresAt` gravado no banco e do `maxAge` dos cookies de sessão.
 *
 * @param expiry - Valor no formato de {@link JWT_EXPIRY_PATTERN}.
 * @returns A duração em milissegundos.
 * @throws Error se o formato não for reconhecido, em vez de assumir uma duração.
 */
export function parseJwtExpiry(expiry: string): number {
    const [, value, unit = ""] = JWT_EXPIRY_PATTERN.exec(expiry) ?? []
    const unitMs = UNIT_MS[unit]

    if (value === undefined || unitMs === undefined) {
        throw new Error(`Formato de expiração inválido: "${expiry}"`)
    }

    return Number(value) * unitMs
}
