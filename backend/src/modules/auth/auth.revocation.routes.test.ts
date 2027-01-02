import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { DEMO_RESIDENTIAL_EMAIL } from "@/shared/config/demoAccounts.js"
import { env } from "@/config/env.js"

// O escopo do reuso de refresh depende do login de demonstração estar ligado, e
// o ambiente é lido na importação.
vi.hoisted(() => {
    process.env.DEMO_LOGIN_ENABLED = "true"
})

const app = createApp({
    prismaClient: prismaHttpTest,
    sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
    sendEmailChangeConfirmation: vi.fn().mockResolvedValue(undefined),
    sendEmailChangedNotice: vi.fn().mockResolvedValue(undefined),
})

const password = "SenhaForte@12345"
const regularEmail = "joao@example.com"

interface WebSession {
    access: string
    refresh: string
    refreshCsrf: string
    csrf: string
}

function cookieValue(response: request.Response, name: string): string {
    const lines = response.headers["set-cookie"] as unknown as string[] | undefined
    const line = lines?.find(
        (candidate) => candidate.startsWith(`${name}=`) && !candidate.startsWith(`${name}=;`),
    )
    if (!line) throw new Error(`Cookie ${name} não encontrado em Set-Cookie`)
    return line.split(";")[0]!.slice(name.length + 1)
}

function toWebSession(response: request.Response): WebSession {
    return {
        access: cookieValue(response, env.AUTH_COOKIE_NAME),
        refresh: cookieValue(response, env.REFRESH_COOKIE_NAME),
        refreshCsrf: cookieValue(response, env.REFRESH_CSRF_COOKIE_NAME),
        csrf: cookieValue(response, env.CSRF_COOKIE_NAME),
    }
}

async function register(email: string): Promise<void> {
    await request(app)
        .post("/api/users")
        .send({
            email,
            password,
            userType: "INDIVIDUAL",
            acceptedTerms: true,
            firstName: "João",
            lastName: "Silva",
            cpf: "529.982.247-25",
        })
        .expect(201)
}

async function loginWeb(email: string): Promise<WebSession> {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password, channel: "WEB" })
        .expect(200)
    return toWebSession(response)
}

async function loginMobile(email: string): Promise<string> {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password, channel: "MOBILE" })
        .expect(200)
    return response.body.data.token as string
}

function postRefresh(session: WebSession) {
    return request(app)
        .post("/api/auth/refresh")
        .set("Cookie", [
            `${env.REFRESH_COOKIE_NAME}=${session.refresh}`,
            `${env.REFRESH_CSRF_COOKIE_NAME}=${session.refreshCsrf}`,
        ])
        .set(env.REFRESH_CSRF_HEADER_NAME, session.refreshCsrf)
}

async function renew(session: WebSession): Promise<WebSession> {
    return toWebSession(await postRefresh(session).expect(200))
}

// Reapresenta um refresh token já trocado, depois da janela de graça.
async function replayRotated(session: WebSession): Promise<void> {
    await prismaHttpTest.refreshToken.update({
        where: { token: hashToken(session.refresh) },
        data: { revokedAt: new Date(Date.now() - 60_000) },
    })
    await postRefresh(session).expect(401)
}

async function webStatus(session: WebSession): Promise<number> {
    const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", `${env.AUTH_COOKIE_NAME}=${session.access}`)
    return response.status
}

async function mobileStatus(token: string): Promise<number> {
    const response = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)
    return response.status
}

// A sessão renovada tem dois JWTs válidos: o do login e o do refresh.
async function openSessions(email: string) {
    await register(email)
    const first = await loginWeb(email)
    const renewed = await renew(first)
    const otherDevice = await loginWeb(email)
    const mobile = await loginMobile(email)
    return { first, renewed, otherDevice, mobile }
}

beforeEach(async () => {
    await cleanHttpDatabase()
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("revogação dos JWTs de acesso", () => {
    it("logout: o JWT anterior da sessão recebe 401 e a outra sessão continua", async () => {
        const { first, renewed, otherDevice } = await openSessions(regularEmail)

        await request(app)
            .post("/api/auth/logout")
            .set("Cookie", [
                `${env.AUTH_COOKIE_NAME}=${renewed.access}`,
                `${env.CSRF_COOKIE_NAME}=${renewed.csrf}`,
            ])
            .set(env.CSRF_HEADER_NAME, renewed.csrf)
            .expect(200)

        expect(await webStatus(first)).toBe(401)
        expect(await webStatus(renewed)).toBe(401)
        expect(await webStatus(otherDevice)).toBe(200)
    })

    it("reuso em conta comum: cai toda sessão do usuário, web e mobile", async () => {
        const { first, renewed, otherDevice, mobile } = await openSessions(regularEmail)

        await replayRotated(first)

        expect(await webStatus(first)).toBe(401)
        expect(await webStatus(renewed)).toBe(401)
        expect(await webStatus(otherDevice)).toBe(401)
        expect(await mobileStatus(mobile)).toBe(401)
        await postRefresh(otherDevice).expect(401)
    })

    it("reuso na conta demo: cai só a sessão afetada", async () => {
        const { first, renewed, otherDevice, mobile } = await openSessions(DEMO_RESIDENTIAL_EMAIL)

        await replayRotated(first)

        expect(await webStatus(first)).toBe(401)
        expect(await webStatus(renewed)).toBe(401)
        await postRefresh(renewed).expect(401)
        expect(await webStatus(otherDevice)).toBe(200)
        expect(await mobileStatus(mobile)).toBe(200)
        await postRefresh(otherDevice).expect(200)
    })
})
