import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"

// Os nomes dos cookies são fixados na carga do módulo, então o ambiente de
// produção precisa valer antes de qualquer import.
vi.mock("@/config/env.js", async (importOriginal) => {
    const original = await importOriginal<typeof import("@/config/env.js")>()
    return {
        ...original,
        env: {
            ...original.env,
            NODE_ENV: "production",
            PUBLIC_API_ORIGIN: "https://lumitrack.test",
            REGISTRATION_ENABLED: true,
            AUTH_RATE_LIMIT_MAX: 1000,
        },
    }
})

const app = createApp({ prismaClient: prismaHttpTest })

const user = {
    email: "producao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "Producao",
    lastName: "Teste",
    cpf: "529.982.247-25",
}

const NAMES = {
    access: "__Host-lumitrack_session",
    csrf: "__Host-lumitrack_csrf",
    refresh: "__Secure-lumitrack_refresh",
    refreshCsrf: "__Host-lumitrack_refresh_csrf",
}

// Requisição como chega pelo proxy reverso, em HTTPS e no host canônico.
const call = (method: "get" | "post", path: string) =>
    request(app)[method](path).set("Host", "lumitrack.test").set("X-Forwarded-Proto", "https")

const setCookies = (response: request.Response): string[] =>
    response.headers["set-cookie"] as unknown as string[]

function pair(response: request.Response, name: string): string {
    const line = setCookies(response).find(
        (entry) => entry.startsWith(`${name}=`) && !entry.startsWith(`${name}=;`),
    )
    if (!line) throw new Error(`Cookie ${name} não encontrado em Set-Cookie`)
    return line.split(";")[0]!
}

const valueOf = (cookiePair: string): string => cookiePair.slice(cookiePair.indexOf("=") + 1)

const login = () =>
    call("post", "/api/auth/login").send({
        email: user.email,
        password: user.password,
        channel: "WEB",
    })

beforeEach(async () => {
    await cleanHttpDatabase()
    await call("post", "/api/users").send(user)
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("cookies em produção", () => {
    it.each(Object.values(NAMES))("o login grava %s com Secure e sem Domain", async (name) => {
        const response = await login()

        const line = setCookies(response).find((entry) => entry.startsWith(`${name}=`))
        expect(line).toContain("Secure")
        expect(line).not.toContain("Domain=")
        expect(line).toContain(name.startsWith("__Host-") ? "Path=/;" : "Path=/api/auth")
    })

    it("sessão, CSRF e renovação funcionam com os nomes prefixados", async () => {
        const response = await login()
        const csrf = pair(response, NAMES.csrf)

        const renewed = await call("post", "/api/auth/refresh")
            .set("Cookie", [pair(response, NAMES.refresh), pair(response, NAMES.refreshCsrf)])
            .set("x-refresh-csrf-token", valueOf(pair(response, NAMES.refreshCsrf)))
        const logout = await call("post", "/api/auth/logout")
            .set("Cookie", [pair(renewed, NAMES.access), csrf])
            .set("x-csrf-token", valueOf(csrf))

        expect(renewed.status).toBe(200)
        expect(logout.status).toBe(200)
        for (const name of Object.values(NAMES)) {
            expect(setCookies(logout).some((line) => line.startsWith(`${name}=;`))).toBe(true)
        }
    })

    it("não lê o cookie de sessão sem o prefixo, que um subdomínio poderia plantar", async () => {
        const response = await login()
        const planted = `lumitrack_session=${valueOf(pair(response, NAMES.access))}`

        const me = await call("get", "/api/auth/me").set("Cookie", [planted])

        expect(me.status).toBe(401)
    })
})
