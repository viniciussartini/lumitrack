import { randomBytes } from "crypto"
import { describe, it, expect } from "vitest"
import {
    generateCsrfToken,
    getAuthCookieOptions,
    getCsrfCookieOptions,
    getRefreshCookieOptions,
    getRefreshCsrfCookieOptions,
    validateCsrf,
    isCsrfTokenForSession,
    prefixedCookieName,
} from "@/shared/security/csrf.js"

const SECRET = randomBytes(32).toString("hex")
const SESSION = "11111111-1111-4111-8111-111111111111"
const OTHER_SESSION = "22222222-2222-4222-8222-222222222222"

describe("generateCsrfToken", () => {
    it("gera um nonce e a assinatura, ambos com 64 caracteres hex", () => {
        expect(generateCsrfToken(SESSION, SECRET)).toMatch(/^[0-9a-f]{64}\.[0-9a-f]{64}$/)
    })

    it("gera tokens diferentes a cada chamada", () => {
        expect(generateCsrfToken(SESSION, SECRET)).not.toBe(generateCsrfToken(SESSION, SECRET))
    })
})

describe("isCsrfTokenForSession", () => {
    it("aceita o token emitido para a sessão", () => {
        const token = generateCsrfToken(SESSION, SECRET)
        expect(isCsrfTokenForSession(token, SESSION, SECRET)).toBe(true)
    })

    it("recusa o token de outra sessão", () => {
        const token = generateCsrfToken(OTHER_SESSION, SECRET)
        expect(isCsrfTokenForSession(token, SESSION, SECRET)).toBe(false)
    })

    it("recusa o token assinado com outro segredo", () => {
        const token = generateCsrfToken(SESSION, `${SECRET}-outro`)
        expect(isCsrfTokenForSession(token, SESSION, SECRET)).toBe(false)
    })

    it("recusa o token com o nonce trocado", () => {
        const [, mac] = generateCsrfToken(SESSION, SECRET).split(".")
        expect(isCsrfTokenForSession(`${"0".repeat(64)}.${mac}`, SESSION, SECRET)).toBe(false)
    })

    it.each([undefined, "", "sem-ponto", "a.b.c", "nonce."])("recusa %j sem lançar", (value) => {
        expect(isCsrfTokenForSession(value, SESSION, SECRET)).toBe(false)
    })
})

describe("prefixedCookieName", () => {
    it("usa __Host- no cookie seguro de path /", () => {
        const options = getAuthCookieOptions("production", 0)
        expect(prefixedCookieName("sessao", options)).toBe("__Host-sessao")
    })

    it("usa __Secure- no cookie seguro de path restrito", () => {
        const options = getRefreshCookieOptions("production", 0)
        expect(prefixedCookieName("renovacao", options)).toBe("__Secure-renovacao")
    })

    it("mantém o nome sem Secure, que o navegador recusaria com prefixo", () => {
        const options = getAuthCookieOptions("development", 0)
        expect(prefixedCookieName("sessao", options)).toBe("sessao")
    })
})

describe("getAuthCookieOptions", () => {
    it("secure:true quando nodeEnv é production", () => {
        const options = getAuthCookieOptions("production", 900_000)
        expect(options).toEqual({
            httpOnly: true,
            secure: true,
            sameSite: "lax",
            path: "/",
            maxAge: 900_000,
        })
    })

    it("secure:false quando nodeEnv é development", () => {
        const options = getAuthCookieOptions("development", 900_000)
        expect(options.secure).toBe(false)
        expect(options.httpOnly).toBe(true)
    })

    it("secure:false quando nodeEnv é test", () => {
        expect(getAuthCookieOptions("test", 900_000).secure).toBe(false)
    })
})

describe("getCsrfCookieOptions", () => {
    it("é idêntico ao cookie de sessão exceto httpOnly:false", () => {
        const auth = getAuthCookieOptions("production", 900_000)
        const csrf = getCsrfCookieOptions("production", 900_000)

        expect(csrf).toEqual({ ...auth, httpOnly: false })
    })
})

describe("getRefreshCookieOptions", () => {
    it("usa path:/api/auth (restrito) em vez de path:/ do cookie de sessão", () => {
        const options = getRefreshCookieOptions("production", 604_800_000)
        expect(options).toEqual({
            httpOnly: true,
            secure: true,
            sameSite: "lax",
            path: "/api/auth",
            maxAge: 604_800_000,
        })
    })

    it("secure:false fora de production", () => {
        expect(getRefreshCookieOptions("development", 1000).secure).toBe(false)
    })
})

describe("getRefreshCsrfCookieOptions", () => {
    it("usa path:/ para a SPA conseguir ler o cookie em qualquer tela", () => {
        const refresh = getRefreshCookieOptions("production", 604_800_000)
        const refreshCsrf = getRefreshCsrfCookieOptions("production", 604_800_000)
        expect(refreshCsrf).toEqual({ ...refresh, httpOnly: false, path: "/" })
    })
})

const token = () => generateCsrfToken(SESSION, SECRET)

describe("validateCsrf", () => {
    it("retorna true quando cookie e header são idênticos", () => {
        const value = token()
        expect(validateCsrf(value, value)).toBe(true)
    })

    it("retorna false quando cookie e header diferem", () => {
        expect(validateCsrf(token(), token())).toBe(false)
    })

    it("retorna false quando o cookie está ausente", () => {
        expect(validateCsrf(undefined, token())).toBe(false)
    })

    it("retorna false quando o header está ausente", () => {
        expect(validateCsrf(token(), undefined)).toBe(false)
    })

    it("retorna false quando ambos estão ausentes", () => {
        expect(validateCsrf(undefined, undefined)).toBe(false)
    })

    it("retorna false sem lançar quando os tamanhos diferem", () => {
        expect(() => validateCsrf("abc", "abcdef")).not.toThrow()
        expect(validateCsrf("abc", "abcdef")).toBe(false)
    })
})
