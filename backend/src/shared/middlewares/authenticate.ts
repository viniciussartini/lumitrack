import type { Request, Response, NextFunction } from "express"
import { verifyToken, TOKEN_AUDIENCE } from "@/shared/security/jwt.js"
import { env } from "@/config/env.js"
import { UnauthorizedError, ForbiddenError } from "@/shared/errors/AppError.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { PrismaClient, Role } from "@/generated/prisma/client.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { isCsrfTokenForSession, validateCsrf } from "@/shared/security/csrf.js"
import { SESSION_COOKIE_NAMES } from "@/shared/security/sessionCookies.js"
import { DEMO_ACCOUNT_EMAILS } from "@/shared/config/demoAccounts.js"

// Extendemos o tipo Request do Express para incluir o usuário autenticado.
// Isso evita usar `any` e mantém a tipagem segura em todos os controllers.
export interface AuthenticatedRequest extends Request {
    user: {
        id: string
        email: string
        userType: string
        // Sessão do token desta requisição, lida do banco (nunca do JWT):
        // identifica "esta sessão" na lista de sessões ativas.
        sessionId: string
        // RBAC mínimo — sempre lida do banco a cada requisição (ver
        // abaixo), nunca um claim do JWT, para que promover/rebaixar um
        // admin tenha efeito imediato sem exigir novo login.
        role: Role
        // Computado uma vez aqui a partir do e-mail (já disponível no JWT,
        // sem query extra) — guard central de escrita para conta demo, ver
        // `blockDemoWrite`. Não é um campo do usuário no banco: contas demo
        // são identificadas por e-mail fixo (`DEMO_ACCOUNT_EMAILS`), não por
        // uma coluna.
        isDemo: boolean
    }
    // De onde o token foi extraído nesta requisição — usado para decidir se
    // a checagem de CSRF se aplica (só faz sentido para "cookie", já que
    // "header" é Bearer explícito, inerentemente resistente a CSRF) e para
    // o logout saber se há cookies a limpar.
    authSource: "header" | "cookie"
    // Token JWT puro (não o hash) — guardado para reuso no logout, evitando
    // reparsing do header/cookie ali.
    authToken: string
}

// Métodos HTTP "seguros" (RFC 7231 §4.2.1) nunca exigem CSRF — não mutam
// estado, então não há nada para um atacante forjar via cross-site request.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

// O header precisa repetir o cookie, e o valor precisa ter sido emitido para a
// sessão do token: só o primeiro aceitaria um par plantado por um subdomínio.
function assertCsrf(req: Request, sessionId: string): void {
    const cookie = req.cookies?.[SESSION_COOKIE_NAMES.csrf] as string | undefined
    const header = req.headers[env.CSRF_HEADER_NAME] as string | undefined

    if (
        !validateCsrf(cookie, header) ||
        !isCsrfTokenForSession(cookie, sessionId, env.JWT_SECRET)
    ) {
        throw new ForbiddenError("Token CSRF inválido ou ausente")
    }
}

/**
 * Cria o middleware que exige sessão válida, pelo header `Authorization` ou pelo cookie
 * (este com CSRF nas escritas), e preenche `req.user`. `role` e a sessão vêm do banco;
 * id, e-mail e tipo de conta vêm do token, e `isDemo` é derivado desse e-mail.
 *
 * @param prisma - Client do banco.
 * @returns O middleware das rotas protegidas.
 */
export function createAuthenticateMiddleware(prisma: PrismaClient) {
    const authRepository = new AuthRepository(prisma)

    return async function authenticate(
        req: Request,
        _res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            // Header Authorization tem prioridade sobre o cookie — garante
            // que requisições MOBILE (que sempre mandam o header) nunca são
            // desviadas para o caminho de cookie/CSRF, mesmo que um cookie
            // também esteja presente.
            const authHeader = req.headers.authorization
            let token: string | undefined
            let authSource: "header" | "cookie"

            if (authHeader?.startsWith("Bearer ")) {
                token = authHeader.split(" ")[1]
                authSource = "header"

                if (!token) {
                    throw new UnauthorizedError("Token malformado")
                }
            } else {
                token = req.cookies?.[SESSION_COOKIE_NAMES.access] as string | undefined
                authSource = "cookie"

                if (!token) {
                    throw new UnauthorizedError("Token não fornecido")
                }
            }

            const payload = verifyToken(token, TOKEN_AUDIENCE.session) as Omit<
                AuthenticatedRequest["user"],
                "role" | "isDemo" | "sessionId"
            >
            const storedToken = await authRepository.findActiveToken(hashToken(token))

            if (!storedToken) {
                throw new UnauthorizedError("Token inválido")
            }

            if (storedToken.revokedAt !== null) {
                throw new UnauthorizedError("Token revogado")
            }

            if (storedToken.expiresAt !== null && storedToken.expiresAt < new Date()) {
                throw new UnauthorizedError("Token expirado")
            }

            // CSRF só é avaliado AQUI — depois que o JWT já foi validado como
            // íntegro, não revogado e não expirado. Isso garante que uma
            // requisição sem sessão válida sempre recebe 401 (não 403), e só
            // quando a sessão é válida mas o CSRF falha é que cai em 403.
            if (authSource === "cookie" && !SAFE_METHODS.has(req.method)) {
                assertCsrf(req, storedToken.sessionId)
            }

            const authenticatedReq = req as AuthenticatedRequest
            // `role` sempre vem do banco (storedToken.user.role), nunca do
            // payload do JWT — garante efeito imediato de promoção/rebaixamento.
            authenticatedReq.user = {
                ...payload,
                sessionId: storedToken.sessionId,
                role: storedToken.user.role,
                isDemo: DEMO_ACCOUNT_EMAILS.has(payload.email),
            }
            authenticatedReq.authSource = authSource
            authenticatedReq.authToken = token
            next()
        } catch (error) {
            if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
                next(error)
            } else {
                next(new UnauthorizedError("Token inválido ou expirado"))
            }
        }
    }
}
