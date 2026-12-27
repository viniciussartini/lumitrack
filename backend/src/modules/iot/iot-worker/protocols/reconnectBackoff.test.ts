import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
    scheduleReconnect,
    cleanupThenReconnect,
} from "@/modules/iot/iot-worker/protocols/reconnectBackoff.js"
import { logger } from "@/shared/logger/logger.js"

describe("scheduleReconnect", () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("chama reconnect() após o delay base na primeira tentativa", async () => {
        const reconnect = vi.fn(() => Promise.resolve())

        scheduleReconnect({
            meterId: "m1",
            moduleTag: "Test",
            reconnect,
            isStopped: () => false,
            baseDelayMs: 100,
        })

        await vi.advanceTimersByTimeAsync(99)
        expect(reconnect).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(1)
        expect(reconnect).toHaveBeenCalledTimes(1)
    })

    // Regressão: antes, nenhum adaptador reconectava sozinho —
    // uma queda de transporte exigia intervenção manual (restart()).
    it("dobra o delay a cada falha (backoff exponencial), até o teto", async () => {
        const reconnect = vi.fn(() => Promise.reject(new Error("ainda fora do ar")))

        scheduleReconnect({
            meterId: "m1",
            moduleTag: "Test",
            reconnect,
            isStopped: () => false,
            baseDelayMs: 100,
            maxDelayMs: 500,
        })

        await vi.advanceTimersByTimeAsync(100) // tentativa 1 (delay 100)
        expect(reconnect).toHaveBeenCalledTimes(1)

        await vi.advanceTimersByTimeAsync(200) // tentativa 2 (delay 200)
        expect(reconnect).toHaveBeenCalledTimes(2)

        await vi.advanceTimersByTimeAsync(400) // tentativa 3 (delay 400)
        expect(reconnect).toHaveBeenCalledTimes(3)

        await vi.advanceTimersByTimeAsync(500) // tentativa 4 (delay teria sido 800, mas o teto é 500)
        expect(reconnect).toHaveBeenCalledTimes(4)
    })

    it("para de tentar quando reconnect() finalmente resolve", async () => {
        let succeed = false
        const reconnect = vi.fn(() =>
            succeed ? Promise.resolve() : Promise.reject(new Error("fora do ar")),
        )

        scheduleReconnect({
            meterId: "m1",
            moduleTag: "Test",
            reconnect,
            isStopped: () => false,
            baseDelayMs: 100,
        })

        await vi.advanceTimersByTimeAsync(100)
        expect(reconnect).toHaveBeenCalledTimes(1)

        succeed = true
        await vi.advanceTimersByTimeAsync(200)
        expect(reconnect).toHaveBeenCalledTimes(2)

        // Nenhuma nova tentativa agendada depois do sucesso.
        await vi.advanceTimersByTimeAsync(10_000)
        expect(reconnect).toHaveBeenCalledTimes(2)
    })

    // Regressão: sem isStopped(), uma reconexão em andamento
    // reviveria uma conexão que o usuário pediu para encerrar (disconnect()
    // intencional não deve virar reconexão automática).
    it("isStopped() true interrompe as tentativas — nenhuma chamada a reconnect()", async () => {
        const reconnect = vi.fn(() => Promise.reject(new Error("fora do ar")))

        scheduleReconnect({
            meterId: "m1",
            moduleTag: "Test",
            reconnect,
            isStopped: () => true,
            baseDelayMs: 100,
        })

        await vi.advanceTimersByTimeAsync(10_000)
        expect(reconnect).not.toHaveBeenCalled()
    })
})

describe("log das tentativas que falham", () => {
    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it("avisa na primeira e a cada vinte, e deixa as demais em debug", async () => {
        vi.useFakeTimers()
        const error = vi.spyOn(logger, "error").mockImplementation(() => {})
        const warn = vi.spyOn(logger, "warn").mockImplementation(() => {})
        const debug = vi.spyOn(logger, "debug").mockImplementation(() => {})
        let stopped = false

        scheduleReconnect({
            meterId: "m1",
            moduleTag: "Test",
            reconnect: () => Promise.reject(new Error("fora do ar")),
            isStopped: () => stopped,
            baseDelayMs: 100,
            maxDelayMs: 100,
        })
        await vi.advanceTimersByTimeAsync(100 * 21)
        stopped = true

        expect(error).not.toHaveBeenCalled()
        expect(warn).toHaveBeenCalledTimes(2)
        expect(debug).toHaveBeenCalledTimes(19)
    })
})

describe("cleanupThenReconnect", () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("agenda a reconexão depois que cleanup() resolve", async () => {
        const cleanup = vi.fn(() => Promise.resolve())
        const reconnect = vi.fn(() => Promise.resolve())

        cleanupThenReconnect({
            meterId: "m1",
            moduleTag: "Test",
            cleanup,
            reconnect,
            isStopped: () => false,
            baseDelayMs: 100,
        })

        await vi.advanceTimersByTimeAsync(0) // cleanup() é async
        expect(cleanup).toHaveBeenCalledTimes(1)

        await vi.advanceTimersByTimeAsync(100)
        expect(reconnect).toHaveBeenCalledTimes(1)
    })

    // Regressão: `_handleUnhealthy()` fazia `cleanup().then(() =>
    // scheduleReconnect(...))` sem `.catch` — se `cleanup()` rejeitasse
    // (plausível: desconectar um transporte já morto, exatamente o cenário
    // de chegar aqui), a reconexão nunca era agendada (conexão morre em
    // silêncio) e a rejeição não tratada podia derrubar o processo inteiro.
    it("agenda a reconexão mesmo se cleanup() rejeitar", async () => {
        const cleanup = vi.fn(() => Promise.reject(new Error("cleanup falhou")))
        const reconnect = vi.fn(() => Promise.resolve())

        expect(() => {
            cleanupThenReconnect({
                meterId: "m1",
                moduleTag: "Test",
                cleanup,
                reconnect,
                isStopped: () => false,
                baseDelayMs: 100,
            })
        }).not.toThrow()

        await vi.advanceTimersByTimeAsync(0) // cleanup() rejeita
        await vi.advanceTimersByTimeAsync(100) // delay base do backoff

        expect(reconnect).toHaveBeenCalledTimes(1)
    })
})
