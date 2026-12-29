import { describe, it, expect } from "vitest"
import express, { type RequestHandler } from "express"
import request from "supertest"
import { createGlobalRateLimiter } from "@/shared/middlewares/rateLimiter.js"
import { createErrorHandler } from "@/shared/middlewares/errorHandler.js"
import type { AuditService } from "@/shared/audit/audit.service.js"

function appWith(...handlers: RequestHandler[]) {
    const app = express()
    app.get("/", ...handlers, (_req, res) => {
        res.sendStatus(204)
    })
    app.use(createErrorHandler({} as AuditService))
    return app
}

const hit = (app: express.Express) => request(app).get("/")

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
