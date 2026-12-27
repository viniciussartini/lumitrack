import { describe, it, expect } from "vitest"
import { evaluateIngestionHealth } from "@/modules/iot/ingestionHealth.js"

const startedAt = new Date("2026-01-15T12:00:00.000Z")
const after = (seconds: number) => new Date(startedAt.getTime() + seconds * 1000)

const base = {
    monitoringSince: startedAt,
    lastPersistedAt: null,
    monitoredMeters: 11,
    staleAfterSeconds: 300,
}

describe("evaluateIngestionHealth", () => {
    it("está ok enquanto a última gravação é recente", () => {
        const health = evaluateIngestionHealth({
            ...base,
            lastPersistedAt: after(1000),
            now: after(1120),
        })

        expect(health).toEqual({ status: "ok", lastReadingAgeSeconds: 120 })
    })

    it("fica degraded quando a última gravação passa do limiar", () => {
        const health = evaluateIngestionHealth({
            ...base,
            lastPersistedAt: after(1000),
            now: after(1301),
        })

        expect(health).toEqual({ status: "degraded", lastReadingAgeSeconds: 301 })
    })

    it("dá ao boot o mesmo prazo antes de acusar que nada foi gravado", () => {
        const health = evaluateIngestionHealth({ ...base, now: after(300) })

        expect(health).toEqual({ status: "ok", lastReadingAgeSeconds: null })
    })

    it("fica degraded se nada foi gravado desde o boot além do limiar", () => {
        const health = evaluateIngestionHealth({ ...base, now: after(301) })

        expect(health).toEqual({ status: "degraded", lastReadingAgeSeconds: null })
    })

    it("dá o prazo inteiro ao medidor que aparece depois de um período sem nenhum", () => {
        const health = evaluateIngestionHealth({
            ...base,
            monitoringSince: after(3600),
            lastPersistedAt: after(100),
            now: after(3660),
        })

        expect(health).toEqual({ status: "ok", lastReadingAgeSeconds: 3560 })
    })

    it("está ok sem nenhum medidor do qual esperar leitura", () => {
        const health = evaluateIngestionHealth({ ...base, monitoredMeters: 0, now: after(3600) })

        expect(health.status).toBe("ok")
    })
})
