import { describe, it, expect } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import type { IngestionHealth } from "@/modules/iot/ingestionHealth.js"

const appWith = (health: IngestionHealth) => createApp({ ingestionHealth: () => health })

describe("GET /health/ingestion", () => {
    it("responde 200 com a ingestão viva, sem exigir autenticação", async () => {
        const app = appWith({ status: "ok", lastReadingAgeSeconds: 40 })

        const res = await request(app).get("/health/ingestion")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ status: "ok", lastReadingAgeSeconds: 40 })
    })

    // O código HTTP é o que faz um monitor comum alertar.
    it("responde 503 com a ingestão parada", async () => {
        const app = appWith({ status: "degraded", lastReadingAgeSeconds: 900 })

        const res = await request(app).get("/health/ingestion")

        expect(res.status).toBe(503)
        expect(res.body).toEqual({ status: "degraded", lastReadingAgeSeconds: 900 })
    })

    it("não muda o /health, do qual dependem os healthchecks de contêiner", async () => {
        const app = appWith({ status: "degraded", lastReadingAgeSeconds: 900 })

        const res = await request(app).get("/health")

        expect(res.status).toBe(200)
        expect(res.body.status).toBe("ok")
    })
})
