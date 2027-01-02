import { describe, it, expect, beforeEach, afterAll } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { env } from "@/config/env.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"

const app = createApp({ prismaClient: prismaHttpTest })

const user = {
    email: "csrf@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "Csrf",
    lastName: "Teste",
    cpf: "529.982.247-25",
}

function cookieValue(response: request.Response, name: string): string {
    const lines = response.headers["set-cookie"] as unknown as string[]
    const line = lines.find(
        (entry) => entry.startsWith(`${name}=`) && !entry.startsWith(`${name}=;`),
    )
    if (!line) throw new Error(`Cookie ${name} não encontrado em Set-Cookie`)
    return line.split(";")[0]!.slice(name.length + 1)
}

async function loginWeb() {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: user.password, channel: "WEB" })
    return {
        access: cookieValue(response, env.AUTH_COOKIE_NAME),
        csrf: cookieValue(response, env.CSRF_COOKIE_NAME),
        refresh: cookieValue(response, env.REFRESH_COOKIE_NAME),
        refreshCsrf: cookieValue(response, env.REFRESH_CSRF_COOKIE_NAME),
    }
}

// O atacante controla cookie e header: os dois levam o mesmo valor.
const logoutWith = (access: string, csrf: string) =>
    request(app)
        .post("/api/auth/logout")
        .set("Cookie", [`${env.AUTH_COOKIE_NAME}=${access}`, `${env.CSRF_COOKIE_NAME}=${csrf}`])
        .set(env.CSRF_HEADER_NAME, csrf)

const refreshWith = (refresh: string, csrf: string) =>
    request(app)
        .post("/api/auth/refresh")
        .set("Cookie", [
            `${env.REFRESH_COOKIE_NAME}=${refresh}`,
            `${env.REFRESH_CSRF_COOKIE_NAME}=${csrf}`,
        ])
        .set(env.REFRESH_CSRF_HEADER_NAME, csrf)

beforeEach(async () => {
    await cleanHttpDatabase()
    await request(app).post("/api/users").send(user)
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("token CSRF vinculado à sessão", () => {
    it("recusa com 403 a requisição com o token CSRF de outra sessão", async () => {
        const mine = await loginWeb()
        const other = await loginWeb()

        const response = await logoutWith(mine.access, other.csrf)

        expect(response.status).toBe(403)
    })

    it("aceita o token CSRF da própria sessão", async () => {
        const mine = await loginWeb()

        const response = await logoutWith(mine.access, mine.csrf)

        expect(response.status).toBe(200)
    })

    it("recusa a renovação com o token de outra sessão, sem gastar o refresh token", async () => {
        const mine = await loginWeb()
        const other = await loginWeb()

        const response = await refreshWith(mine.refresh, other.refreshCsrf)

        expect(response.status).toBe(401)
        const stored = await prismaHttpTest.refreshToken.findUniqueOrThrow({
            where: { token: hashToken(mine.refresh) },
        })
        expect(stored.revokedAt).toBeNull()
    })

    it("o token emitido na renovação vale para a mesma sessão", async () => {
        const mine = await loginWeb()

        const renewed = await refreshWith(mine.refresh, mine.refreshCsrf)
        const access = cookieValue(renewed, env.AUTH_COOKIE_NAME)

        expect((await logoutWith(access, mine.csrf)).status).toBe(200)
    })
})
