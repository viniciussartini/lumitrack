import type { RequestHandler } from "express"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import { TooManyRequestsError } from "@/shared/errors/AppError.js"

export const MAX_STREAMS_PER_USER = 5

/**
 * Teto de conexões de tempo real abertas ao mesmo tempo. A contagem é por
 * conta, menos nas contas de demonstração: todos os visitantes entram nas
 * mesmas duas, e um teto por conta deixaria o sexto sem tempo real. Nelas a
 * contagem é por sessão.
 *
 * O estado vive na memória do processo, como o das próprias conexões.
 *
 * @param limit - Conexões simultâneas permitidas por chave.
 * @returns Middleware que reserva a vaga e a devolve quando a resposta fecha.
 */
export function createStreamConnectionLimiter(limit = MAX_STREAMS_PER_USER): RequestHandler {
    const open = new Map<string, number>()

    return (req, res, next) => {
        // Cliente que desistiu durante a autenticação não emite outro "close",
        // e a vaga ficaria presa.
        if (res.destroyed) return

        const { id, sessionId, isDemo } = (req as AuthenticatedRequest).user
        const key = isDemo ? `session:${sessionId}` : `user:${id}`
        const current = open.get(key) ?? 0

        if (current >= limit) {
            next(new TooManyRequestsError("Muitas conexões de tempo real abertas"))
            return
        }

        open.set(key, current + 1)
        res.once("close", () => {
            const remaining = (open.get(key) ?? 1) - 1
            if (remaining > 0) open.set(key, remaining)
            else open.delete(key)
        })
        next()
    }
}
