import { describe, it, expect } from "vitest"
import { passwordSchema } from "@/shared/validation/passwordSchema.js"

// "Aa1!" mais o preenchimento: cada "x" vale 1 byte e cada "á" vale 2.
const password = (filler: string, times: number) => `Aa1!${filler.repeat(times)}`

describe("passwordSchema — limite do bcrypt", () => {
    it.each([
        ["72 bytes", password("x", 68), true],
        ["73 bytes", password("x", 69), false],
        ["72 bytes com acento", password("á", 34), true],
        ["74 bytes em 39 caracteres", password("á", 35), false],
    ])("senha de %s", (_label, value, accepted) => {
        expect(passwordSchema.safeParse(value).success).toBe(accepted)
    })
})
