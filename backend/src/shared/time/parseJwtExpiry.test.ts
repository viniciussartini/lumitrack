import { describe, it, expect } from "vitest"
import { parseJwtExpiry } from "@/shared/time/parseJwtExpiry.js"

describe("parseJwtExpiry", () => {
    it.each([
        ["30s", 30_000],
        ["15m", 900_000],
        ["1h", 3_600_000],
        ["7d", 604_800_000],
    ])("converte %s em milissegundos", (expiry, ms) => {
        expect(parseJwtExpiry(expiry)).toBe(ms)
    })

    it.each(["", "7 d", "1w", "1.5h", "15", "0m", "-1h"])("lança para o formato %j", (expiry) => {
        expect(() => parseJwtExpiry(expiry)).toThrow(/expiração/i)
    })
})
