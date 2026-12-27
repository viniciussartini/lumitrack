import { describe, it, expect, vi, afterEach } from "vitest"
import { createStreamTickets } from "@/api/streamTickets.js"

describe("createStreamTickets", () => {
    afterEach(() => vi.useRealTimers())

    it("vale uma única vez", () => {
        const tickets = createStreamTickets()
        const ticket = tickets.issue()

        expect(tickets.consume(ticket)).toBe(true)
        expect(tickets.consume(ticket)).toBe(false)
    })

    it("expira em 30 segundos", () => {
        vi.useFakeTimers()
        const tickets = createStreamTickets()
        const ticket = tickets.issue()

        vi.advanceTimersByTime(30_001)

        expect(tickets.consume(ticket)).toBe(false)
    })

    it("recusa valor desconhecido", () => {
        expect(createStreamTickets().consume("inventado")).toBe(false)
    })
})
