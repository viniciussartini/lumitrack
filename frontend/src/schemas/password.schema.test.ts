import { describe, it, expect } from "vitest"
import { passwordSchema } from "@/schemas/password.schema"

// "Aa1!" mais o preenchimento: cada "x" vale 1 byte e cada "á" vale 2.
const password = (filler: string, times: number) => `Aa1!${filler.repeat(times)}`

describe("passwordSchema — limite do bcrypt", () => {
    it.each([
        ["72 bytes", password("x", 68), true],
        ["73 bytes", password("x", 69), false],
        ["74 bytes em 39 caracteres", password("á", 35), false],
    ])("senha de %s", (_label, value, accepted) => {
        expect(passwordSchema.safeParse(value).success).toBe(accepted)
    })
})

describe("passwordSchema — força", () => {
    const messages = (value: string) =>
        passwordSchema.safeParse(value).error?.issues.map((issue) => issue.message) ?? []

    it("aceita 15 caracteres com maiúscula, minúscula, número e símbolo", () => {
        expect(messages("Abcdefghij123!?")).toEqual([])
    })

    it.each([
        ["14 caracteres", "Abcdefghij123!", "A senha deve ter ao menos 15 caracteres"],
        ["sem símbolo", "Abcdefghij12345", "A senha deve conter ao menos um caractere especial"],
        ["com espaço", "Abcdefg ij123!?", "A senha não pode conter espaços"],
    ])("recusa senha %s", (_label, value, message) => {
        expect(messages(value)).toEqual([message])
    })
})
