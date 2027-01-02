// Corte imediato do stream. O app é o real, com a revalidação periódica de
// 60 s: o que fecha ou muda dentro do prazo destes testes veio do aviso.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import request from "supertest"
import http, { createServer, type Server } from "http"
import type { AddressInfo } from "net"
import { createApp } from "@/app.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { IoTDataProcessor } from "@/modules/iot/iot-worker/IoTDataProcessor.js"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { UserEventHub } from "@/shared/sse/user-event-hub.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"

const PROMPT_MS = 2000
const processor = new IoTDataProcessor(IoTConnectionManager.getInstance())
const userEventHub = new UserEventHub()
let resetToken = ""
const app = createApp({
    prismaClient: prismaHttpTest,
    processor,
    userEventHub,
    sendPasswordResetEmail: async (_email, token) => {
        resetToken = token
    },
})

let server: Server
let port: number

beforeAll(async () => {
    await new Promise<void>((resolve) => {
        server = createServer(app)
        server.listen(0, "127.0.0.1", resolve)
    })
    port = (server.address() as AddressInfo).port
})

afterAll(async () => {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await prismaHttpTest.$disconnect()
})

beforeEach(cleanHttpDatabase)

const user = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

async function login(): Promise<string> {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: user.password, channel: "MOBILE" })
    return response.body.data.token as string
}

async function register(): Promise<{ userId: string; token: string }> {
    const created = await request(app).post("/api/users").send(user)
    return { userId: created.body.data.id as string, token: await login() }
}

const bearer = (token: string): [string, string] => ["Authorization", `Bearer ${token}`]

interface Stream {
    text: () => string
    /** O prazo conta da chamada, feita depois da ação que deveria fechar. */
    closedWithin: (ms: number) => Promise<boolean>
}

// Resolve quando o `connected` chega, com o stream já assinando os avisos.
function openStream(token: string): Promise<Stream> {
    return new Promise((resolve, reject) => {
        let text = ""
        const req = http.get(
            {
                hostname: "127.0.0.1",
                port,
                path: "/api/iot/stream",
                headers: { Authorization: `Bearer ${token}` },
            },
            (res) => {
                const ended = new Promise<void>((done) => res.once("end", () => done()))
                res.setEncoding("utf8")
                res.on("data", (chunk: string) => {
                    text += chunk
                    if (!text.includes("event: connected")) return
                    resolve({
                        text: () => text,
                        closedWithin: (ms) =>
                            Promise.race([
                                ended.then(() => true),
                                new Promise<boolean>((done) => setTimeout(() => done(false), ms)),
                            ]),
                    })
                })
            },
        )
        req.on("error", reject)
    })
}

const sample = { voltage: 220, current: 2, powerW: 440, powerFactor: 0.95 }

function emitReading(meterId: string): void {
    ;(
        processor as unknown as { process: (id: string, data: Record<string, unknown>) => void }
    ).process(meterId, sample)
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 300))

async function createProperty(userId: string): Promise<string> {
    const distributor = await prismaHttpTest.energyDistributor.create({
        data: {
            name: "CEMIG",
            cnpj: "06.981.180/0001-16",
            state: "MG",
            tusdPerKwh: 0.3,
            tePerKwh: 0.3,
            icmsRate: 0.18,
            pisRate: 0.0165,
            cofinsRate: 0.076,
        },
    })
    const property = await prismaHttpTest.property.create({
        data: {
            userId,
            distributorId: distributor.id,
            name: "Casa",
            electricalSystem: "MONOPHASIC",
        },
    })
    return property.id
}

async function createMeter(token: string, propertyId: string): Promise<string> {
    const response = await request(app)
        .post("/api/meters")
        .set(...bearer(token))
        .send({
            name: "Medidor",
            targetType: "PROPERTY",
            propertyId,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/meter",
        })
    return response.body.data.id as string
}

describe("stream e sessão encerrada", () => {
    it("fecha na saída, sem derrubar outra sessão da conta", async () => {
        const { token } = await register()
        const other = await openStream(await login())
        const stream = await openStream(token)

        await request(app)
            .post("/api/auth/logout")
            .set(...bearer(token))
            .expect(200)

        expect(await stream.closedWithin(PROMPT_MS)).toBe(true)
        expect(await other.closedWithin(PROMPT_MS)).toBe(false)
    })

    it("fecha ao encerrar a sessão pela lista de sessões", async () => {
        const { token } = await register()
        const otherToken = await login()
        const other = await openStream(otherToken)
        const list = await request(app)
            .get("/api/sessions")
            .set(...bearer(otherToken))
        const current = (list.body.data.items as { id: string; isCurrent: boolean }[]).find(
            (session) => session.isCurrent,
        )!

        await request(app)
            .delete(`/api/sessions/${current.id}`)
            .set(...bearer(token))
            .expect(200)

        expect(await other.closedWithin(PROMPT_MS)).toBe(true)
    })

    it("fecha as demais ao encerrar as outras sessões", async () => {
        const { token } = await register()
        const other = await openStream(await login())
        const own = await openStream(token)

        await request(app)
            .post("/api/sessions/revoke-others")
            .set(...bearer(token))
            .expect(200)

        expect(await other.closedWithin(PROMPT_MS)).toBe(true)
        expect(await own.closedWithin(PROMPT_MS)).toBe(false)
    })

    it("fecha quando a sessão cai enquanto o stream ainda abre", async () => {
        const { userId, token } = await register()
        const findIds = MeterRepository.prototype.findIdsOwnedBy
        // Revogação gravada entre a autenticação e a assinatura do aviso.
        vi.spyOn(MeterRepository.prototype, "findIdsOwnedBy").mockImplementationOnce(
            async function (this: MeterRepository, owner: string) {
                await prismaHttpTest.authToken.updateMany({
                    where: { userId },
                    data: { revokedAt: new Date() },
                })
                return findIds.call(this, owner)
            },
        )

        const stream = await openStream(token)

        expect(await stream.closedWithin(PROMPT_MS)).toBe(true)
    })

    it("fecha na redefinição de senha", async () => {
        const { token } = await register()
        const stream = await openStream(token)
        await request(app).post("/api/auth/forgot-password").send({ email: user.email })
        await expect.poll(() => resetToken).not.toBe("")

        await request(app)
            .post("/api/auth/reset-password")
            .send({ token: resetToken, newPassword: "OutraForte@12345" })
            .expect(200)

        expect(await stream.closedWithin(PROMPT_MS)).toBe(true)
    })

    it("fecha na exclusão da conta", async () => {
        const { userId, token } = await register()
        const stream = await openStream(token)

        await request(app)
            .delete(`/api/users/${userId}`)
            .set(...bearer(token))
            .send({ password: user.password })
            .expect(204)

        expect(await stream.closedWithin(PROMPT_MS)).toBe(true)
    })
})

describe("aviso de revogação no repositório de autenticação", () => {
    const notice = vi.fn()
    const repository = new AuthRepository(prismaHttpTest, notice)

    beforeEach(() => notice.mockClear())

    // Caminho do reuso de refresh token, que revoga todas as sessões.
    it("avisa ao revogar todas as sessões da conta", async () => {
        const { userId } = await register()

        await repository.revokeAllTokensForUser(userId)

        expect(notice).toHaveBeenCalledWith(userId, undefined)
    })

    it("avisa na troca de e-mail efetivada, e só uma vez", async () => {
        const { userId } = await register()
        const change = await prismaHttpTest.emailChange.create({
            data: {
                userId,
                newEmail: "novo@example.com",
                token: "hash-da-troca",
                expiresAt: new Date(Date.now() + 60_000),
            },
        })
        const params = { userId, changeId: change.id, newEmail: change.newEmail }

        await repository.confirmEmailChangeAndRevokeSessions(params)
        await repository.confirmEmailChangeAndRevokeSessions(params)

        expect(notice).toHaveBeenCalledTimes(1)
    })
})

describe("stream e medidores", () => {
    it("passa a transmitir o medidor criado e para no excluído, sem esperar o tick", async () => {
        const { userId, token } = await register()
        const propertyId = await createProperty(userId)
        const stream = await openStream(token)

        const meterId = await createMeter(token, propertyId)
        await settle()
        emitReading(meterId)
        await expect.poll(() => stream.text()).toContain(meterId)

        await request(app)
            .delete(`/api/properties/${propertyId}`)
            .set(...bearer(token))
            .expect(204)
        await settle()
        const before = stream.text().length
        emitReading(meterId)
        await settle()

        expect(stream.text().slice(before)).not.toContain("event: reading")
    })
})
