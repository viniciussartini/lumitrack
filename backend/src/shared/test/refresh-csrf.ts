import { randomUUID } from "crypto"
import { env } from "@/config/env.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { generateCsrfToken } from "@/shared/security/csrf.js"
import { prismaTest } from "@/shared/test/prisma-test.js"

/**
 * Token CSRF que o navegador teria junto com o refresh token.
 *
 * @param rawRefreshToken - Refresh token em claro. Se não existir, o token sai
 * de uma sessão qualquer.
 * @returns O token CSRF da sessão do refresh token.
 */
export async function csrfForRefresh(rawRefreshToken: string): Promise<string> {
    const stored = await prismaTest.refreshToken.findUnique({
        where: { token: hashToken(rawRefreshToken) },
    })
    return generateCsrfToken(stored?.sessionId ?? randomUUID(), env.JWT_SECRET)
}
