import { timingSafeEqual } from "crypto"
import { TooManyRequestsError, UnauthorizedError } from "@/shared/errors.js"

const MAX_FAILURES = 5
const LOCK_MS = 15 * 60_000

interface Attempts {
    failures: number
    lockedUntil: number
}

export interface TokenGuard {
    verify(provided: string, address: string): void
}

// Compara em tempo constante. O tamanho é checado antes porque
// `timingSafeEqual` lança se os buffers diferirem.
function tokensMatch(provided: string, expected: string): boolean {
    const providedBuffer = Buffer.from(provided)
    const expectedBuffer = Buffer.from(expected)
    if (providedBuffer.length !== expectedBuffer.length) return false
    return timingSafeEqual(providedBuffer, expectedBuffer)
}

/**
 * Confere o token da API e bloqueia, por 15 minutos, o endereço que errar
 * cinco vezes seguidas. Vale para o login do painel e para o cabeçalho
 * `Authorization`, senão um seria o atalho para adivinhar pelo outro.
 *
 * @param expected O token configurado no simulador.
 * @param now Relógio, substituível em teste.
 */
export function createTokenGuard(expected: string, now: () => number = Date.now): TokenGuard {
    const attempts = new Map<string, Attempts>()

    return {
        verify(provided, address) {
            const current = attempts.get(address)
            if (current && current.lockedUntil > now()) {
                throw new TooManyRequestsError("Muitas tentativas. Tente de novo em 15 minutos.")
            }
            if (tokensMatch(provided, expected)) {
                attempts.delete(address)
                return
            }
            // Um bloqueio já cumprido recomeça a contagem.
            const failures = (current && current.lockedUntil === 0 ? current.failures : 0) + 1
            const lockedUntil = failures >= MAX_FAILURES ? now() + LOCK_MS : 0
            attempts.set(address, { failures, lockedUntil })
            throw new UnauthorizedError("Token incorreto")
        },
    }
}
