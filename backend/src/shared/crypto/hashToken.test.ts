import { describe, it, expect } from "vitest"
import { hashToken } from "@/shared/crypto/hashToken.js"

describe("hashToken", () => {
    it("devolve o SHA-256 do token em hexadecimal", () => {
        expect(hashToken("abc")).toBe(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        )
    })

    it("dá o mesmo hash para o mesmo token e hashes diferentes para tokens diferentes", () => {
        expect(hashToken("token-1")).toBe(hashToken("token-1"))
        expect(hashToken("token-1")).not.toBe(hashToken("token-2"))
    })
})
