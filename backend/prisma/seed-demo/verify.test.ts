import { afterEach, describe, expect, it, vi } from "vitest"
import { DEMO_PASSWORD } from "./constants.js"
import { printSummary } from "./verify.js"

vi.mock("@/shared/database/prisma.js", () => ({
    prisma: {
        meter: { findMany: vi.fn().mockResolvedValue([]) },
        alert: { count: vi.fn().mockResolvedValue(0) },
    },
}))

describe("resumo do seed de demonstração", () => {
    afterEach(() => {
        vi.unstubAllEnvs()
        vi.restoreAllMocks()
    })

    it.each([
        ["gerada", ""],
        ["definida pelo operador", "Senha@Escolhida123"],
    ])("nunca imprime a senha %s", async (_caso, configured) => {
        vi.stubEnv("DEMO_SEED_PASSWORD", configured)
        const log = vi.spyOn(console, "log").mockImplementation(() => {})

        await printSummary("residencial", "comercial")

        const output = log.mock.calls.flat().join("\n")
        expect(output).not.toContain(DEMO_PASSWORD)
        expect(output).toContain("DEMO_SEED_PASSWORD")
    })
})
