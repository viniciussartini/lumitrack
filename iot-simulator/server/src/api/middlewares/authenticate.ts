import type { RequestHandler } from "express"
import { readSessionCookie } from "@/api/session/sessionCookie.js"
import type { SessionStore } from "@/api/session/sessionStore.js"
import type { TokenGuard } from "@/api/session/tokenGuard.js"
import { UnauthorizedError } from "@/shared/errors.js"

const BEARER_PREFIX = "Bearer "

/**
 * Exige o token no cabeçalho `Authorization` (scripts) ou uma sessão do
 * painel no cookie. Com sessão, deixa o identificador em `res.locals.sessionId`.
 */
export function requireAccess(guard: TokenGuard, sessions: SessionStore): RequestHandler {
    return (req, res, next) => {
        const header = req.headers.authorization
        if (header?.startsWith(BEARER_PREFIX)) {
            guard.verify(header.slice(BEARER_PREFIX.length), req.ip ?? "")
            next()
            return
        }
        const sessionId = readSessionCookie(req)
        if (!sessionId || !sessions.expiresAt(sessionId)) {
            throw new UnauthorizedError("Sessão ausente ou vencida")
        }
        res.locals.sessionId = sessionId
        next()
    }
}
