import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import { generate } from "otplib"
import request from "supertest"
import { createApp } from "@/app.js"
import { createPasswordCheckRateLimiter } from "@/shared/middlewares/rateLimiter.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"

const PASSWORD = "SenhaForte@12345"
const WRONG_PASSWORD = "SenhaErrada@123"

function buildApp(limit?: number) {
    return createApp({
        prismaClient: prismaHttpTest,
        sendEmailChangeConfirmation: vi.fn().mockResolvedValue(undefined),
        sendEmailChangedNotice: vi.fn().mockResolvedValue(undefined),
        ...(limit !== undefined && {
            passwordCheckRateLimiter: createPasswordCheckRateLimiter({
                skip: () => false,
                limit,
            }),
        }),
    })
}

type App = ReturnType<typeof buildApp>

interface Session {
    userId: string
    token: string
}

async function registerAndLogin(app: App, email = "joao@example.com", cpf = "529.982.247-25") {
    const created = await request(app).post("/api/users").send({
        email,
        password: PASSWORD,
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf,
    })
    const login = await request(app)
        .post("/api/auth/login")
        .send({ email, password: PASSWORD, channel: "MOBILE" })

    return { userId: created.body.data.id as string, token: login.body.data.token as string }
}

async function enableMfa(app: App, { userId, token }: Session) {
    const setup = await request(app)
        .post("/api/auth/mfa/setup")
        .set("Authorization", `Bearer ${token}`)
    const secret = setup.body.data.secret as string
    const verified = await request(app)
        .post("/api/auth/mfa/verify-setup")
        .set("Authorization", `Bearer ${token}`)
        .send({ secret, code: await generate({ secret }) })
    // O código da ativação não vale de novo; libera o passo atual para o teste.
    await prismaHttpTest.user.update({ where: { id: userId }, data: { mfaLastUsedStep: null } })

    return { secret, backupCodes: verified.body.data.backupCodes as string[] }
}

const deleteAccount = (app: App, { userId, token }: Session, body?: object) => {
    const pending = request(app)
        .delete(`/api/users/${userId}`)
        .set("Authorization", `Bearer ${token}`)
    return body ? pending.send(body) : pending
}

const changeEmail = (app: App, { userId, token }: Session, body: object) =>
    request(app).put(`/api/users/${userId}`).set("Authorization", `Bearer ${token}`).send(body)

const accountExists = async (userId: string) =>
    (await prismaHttpTest.user.findUnique({ where: { id: userId } })) !== null

beforeEach(async () => {
    await cleanHttpDatabase()
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("excluir a conta exige a senha", () => {
    const app = buildApp()

    it("sem corpo: 422 e a conta continua", async () => {
        const session = await registerAndLogin(app)

        const response = await deleteAccount(app, session)

        expect(response.status).toBe(422)
        expect(await accountExists(session.userId)).toBe(true)
    })

    it("com a senha errada: 403 e a conta continua", async () => {
        const session = await registerAndLogin(app)

        const response = await deleteAccount(app, session, { password: WRONG_PASSWORD })

        expect(response.status).toBe(403)
        expect(await accountExists(session.userId)).toBe(true)
    })

    it("com a senha certa: 204", async () => {
        const session = await registerAndLogin(app)

        const response = await deleteAccount(app, session, { password: PASSWORD })

        expect(response.status).toBe(204)
        expect(await accountExists(session.userId)).toBe(false)
    })
})

// Ativar o MFA gera o hash de dez códigos de backup: passa do limite padrão no CI.
describe("excluir a conta com MFA exige também o código", { timeout: 15_000 }, () => {
    const app = buildApp()

    it("sem o código: 422 e a conta continua", async () => {
        const session = await registerAndLogin(app)
        await enableMfa(app, session)

        const response = await deleteAccount(app, session, { password: PASSWORD })

        expect(response.status).toBe(422)
        expect(await accountExists(session.userId)).toBe(true)
    })

    it("com o código errado: 403 e a conta continua", async () => {
        const session = await registerAndLogin(app)
        await enableMfa(app, session)

        const response = await deleteAccount(app, session, {
            password: PASSWORD,
            code: "AAAAA-AAAAA",
        })

        expect(response.status).toBe(403)
        expect(await accountExists(session.userId)).toBe(true)
    })

    it("com o código do autenticador: 204", async () => {
        const session = await registerAndLogin(app)
        const { secret } = await enableMfa(app, session)

        const response = await deleteAccount(app, session, {
            password: PASSWORD,
            code: await generate({ secret }),
        })

        expect(response.status).toBe(204)
    })

    it("com um código de backup: 204", async () => {
        const session = await registerAndLogin(app)
        const { backupCodes } = await enableMfa(app, session)

        const response = await deleteAccount(app, session, {
            password: PASSWORD,
            code: backupCodes[0],
        })

        expect(response.status).toBe(204)
    })
})

describe("limite por usuário nas rotas que conferem a senha", () => {
    it("esgotado, recusa até a senha certa, nas três rotas", async () => {
        const app = buildApp(3)
        const session = await registerAndLogin(app)

        await deleteAccount(app, session, { password: WRONG_PASSWORD }).expect(403)
        await changeEmail(app, session, {
            email: "novo@example.com",
            currentPassword: WRONG_PASSWORD,
        }).expect(403)
        await request(app)
            .post("/api/auth/mfa/disable")
            .set("Authorization", `Bearer ${session.token}`)
            .send({ password: WRONG_PASSWORD, code: "123456" })
            .expect(400)

        await deleteAccount(app, session, { password: PASSWORD }).expect(429)
        await changeEmail(app, session, {
            email: "novo@example.com",
            currentPassword: PASSWORD,
        }).expect(429)
        await request(app)
            .post("/api/auth/mfa/disable")
            .set("Authorization", `Bearer ${session.token}`)
            .send({ password: PASSWORD, code: "123456" })
            .expect(429)
    })

    it("não atinge outra conta no mesmo endereço", async () => {
        const app = buildApp(1)
        const first = await registerAndLogin(app)
        const second = await registerAndLogin(app, "maria@example.com", "111.444.777-35")

        await deleteAccount(app, first, { password: WRONG_PASSWORD }).expect(403)
        await deleteAccount(app, first, { password: WRONG_PASSWORD }).expect(429)

        await deleteAccount(app, second, { password: PASSWORD }).expect(204)
    })

    it("não conta a edição de perfil que não envia senha", async () => {
        const app = buildApp(1)
        const session = await registerAndLogin(app)

        await changeEmail(app, session, { firstName: "José" }).expect(200)
        await changeEmail(app, session, { firstName: "João" }).expect(200)
        await deleteAccount(app, session, { password: PASSWORD }).expect(204)
    })
})
