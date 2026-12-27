import { describe, it, expect } from "vitest"
import express, { type RequestHandler } from "express"
import request from "supertest"
import {
    createGlobalRateLimiter,
    createStreamTicketRateLimiter,
} from "@/shared/middlewares/rateLimiter.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import { createErrorHandler } from "@/shared/middlewares/errorHandler.js"
import type { AuditService } from "@/shared/audit/audit.service.js"

// A sessão vem de um cabeçalho só para o teste: o limiter de ticket lê a que a
// autenticação já teria colocado na requisição.
const withSession: RequestHandler = (req, _res, next) => {
    ;(req as AuthenticatedRequest).user = {
        sessionId: String(req.headers["x-session"]),
    } as AuthenticatedRequest["user"]
    next()
}

function appWith(...handlers: RequestHandler[]) {
    const app = express()
    app.get("/", ...handlers, (_req, res) => {
        res.sendStatus(204)
    })
    app.use(createErrorHandler({} as AuditService))
    return app
}

const hit = (app: express.Express, session = "a") => request(app).get("/").set("x-session", session)

describe("createGlobalRateLimiter", () => {
    it("fica desligado no ambiente de teste", async () => {
        const app = appWith(createGlobalRateLimiter({ limit: 1 }))

        expect((await hit(app)).status).toBe(204)
        expect((await hit(app)).status).toBe(204)
    })

    it("responde 429 no formato de erro da aplicação depois do limite", async () => {
        const app = appWith(createGlobalRateLimiter({ limit: 2, skip: () => false }))
        await hit(app)
        await hit(app)

        const blocked = await hit(app)

        expect(blocked.status).toBe(429)
        expect(blocked.body.status).toBe("error")
        expect(blocked.headers["ratelimit-limit"]).toBe("2")
    })
})

describe("createStreamTicketRateLimiter", () => {
    it("conta por sessão, sem uma consumir a cota da outra", async () => {
        const app = appWith(
            withSession,
            createStreamTicketRateLimiter({ limit: 1, skip: () => false }),
        )

        expect((await hit(app, "a")).status).toBe(204)
        expect((await hit(app, "a")).status).toBe(429)
        expect((await hit(app, "b")).status).toBe(204)
    })
})
