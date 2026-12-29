import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createSessionStore } from "@/api/session/sessionStore.js"

const TWELVE_HOURS_MS = 12 * 60 * 60_000

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
})

afterEach(() => {
    vi.useRealTimers()
})

describe("sessionStore", () => {
    it("a sessão vale por 12 horas", () => {
        const sessions = createSessionStore()
        const { id, expiresAt } = sessions.create()

        expect(expiresAt).toBe(TWELVE_HOURS_MS)
        vi.advanceTimersByTime(TWELVE_HOURS_MS - 1)
        expect(sessions.expiresAt(id)).toBe(TWELVE_HOURS_MS)
        vi.advanceTimersByTime(1)
        expect(sessions.expiresAt(id)).toBeUndefined()
    })

    it("não reconhece identificador que não emitiu", () => {
        expect(createSessionStore().expiresAt("inventado")).toBeUndefined()
    })

    it("avisa quem observa quando a sessão é encerrada", () => {
        const sessions = createSessionStore()
        const { id } = sessions.create()
        const listener = vi.fn()
        sessions.onEnd(id, listener)

        sessions.end(id)
        sessions.end(id)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(sessions.expiresAt(id)).toBeUndefined()
    })

    it("avisa quem observa quando a sessão vence", () => {
        const sessions = createSessionStore()
        const { id } = sessions.create()
        const listener = vi.fn()
        sessions.onEnd(id, listener)

        vi.advanceTimersByTime(TWELVE_HOURS_MS)

        expect(listener).toHaveBeenCalledTimes(1)
    })

    it("deixa de avisar quem parou de observar", () => {
        const sessions = createSessionStore()
        const { id } = sessions.create()
        const listener = vi.fn()
        const stop = sessions.onEnd(id, listener)

        stop()
        sessions.end(id)

        expect(listener).not.toHaveBeenCalled()
    })
})
