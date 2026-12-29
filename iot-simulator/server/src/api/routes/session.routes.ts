import { Router } from "express"
import { z } from "zod"
import {
    readSessionCookie,
    SESSION_COOKIE,
    SESSION_COOKIE_OPTIONS,
} from "@/api/session/sessionCookie.js"
import type { SessionStore } from "@/api/session/sessionStore.js"
import type { TokenGuard } from "@/api/session/tokenGuard.js"
import { UnauthorizedError } from "@/shared/errors.js"

const loginSchema = z.object({ token: z.string().min(1).max(500) }).strict()

// POST troca o token por um cookie de sessão, GET informa até quando ela vale
// e DELETE a encerra. O token só trafega no corpo do login.
export function sessionRoutes(guard: TokenGuard, sessions: SessionStore): Router {
    const router = Router()

    router.post("/", (req, res) => {
        const { token } = loginSchema.parse(req.body)
        guard.verify(token, req.ip ?? "")

        const previous = readSessionCookie(req)
        if (previous) sessions.end(previous)
        const { id, expiresAt } = sessions.create()

        res.cookie(SESSION_COOKIE, id, { ...SESSION_COOKIE_OPTIONS, maxAge: sessions.ttlMs })
        res.status(201).json({ expiresAt })
    })

    router.get("/", (req, res) => {
        const id = readSessionCookie(req)
        const expiresAt = id ? sessions.expiresAt(id) : undefined
        if (!expiresAt) throw new UnauthorizedError("Sessão ausente ou vencida")
        res.json({ expiresAt })
    })

    router.delete("/", (req, res) => {
        const id = readSessionCookie(req)
        if (id) sessions.end(id)
        res.clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS)
        res.status(204).end()
    })

    return router
}
