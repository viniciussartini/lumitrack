import jwt from "jsonwebtoken"
import type { StringValue } from "ms"
import { env } from "@/config/env.js"

const ALGORITHM = "HS256"
const ISSUER = "lumitrack"

/**
 * Para que cada token serve. O token intermediário do MFA é assinado com o
 * mesmo segredo da sessão, e a audiência impede que um passe pelo outro.
 */
export const TOKEN_AUDIENCE = {
    session: "lumitrack-api",
    mfa: "lumitrack-mfa",
} as const

export type TokenAudience = (typeof TOKEN_AUDIENCE)[keyof typeof TOKEN_AUDIENCE]

/**
 * Assina um token da aplicação.
 *
 * @param payload - Claims próprias do token.
 * @param audience - Uso do token.
 * @param expiresIn - Validade: duração (`"1h"`) ou número de segundos.
 * @returns O JWT assinado.
 */
export function signToken(
    payload: object,
    audience: TokenAudience,
    expiresIn: StringValue | number,
): string {
    return jwt.sign(payload, env.JWT_SECRET, {
        algorithm: ALGORITHM,
        issuer: ISSUER,
        audience,
        expiresIn,
    })
}

/**
 * Verifica assinatura, algoritmo, emissor, audiência e validade.
 *
 * @param token - JWT recebido do cliente.
 * @param audience - Uso esperado.
 * @returns As claims do token.
 * @throws {jwt.JsonWebTokenError} Token que falhe em qualquer das verificações.
 */
export function verifyToken(token: string, audience: TokenAudience): unknown {
    return jwt.verify(token, env.JWT_SECRET, {
        algorithms: [ALGORITHM],
        issuer: ISSUER,
        audience,
    })
}
