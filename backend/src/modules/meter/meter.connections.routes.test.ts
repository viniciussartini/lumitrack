import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { MeterService } from "@/modules/meter/meter.service.js"
import * as backoff from "@/modules/iot/iot-worker/protocols/reconnectBackoff.js"
import { logger } from "@/shared/logger/logger.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import { waitFor } from "@/shared/test/waitFor.js"

// As novas tentativas não são agendadas por padrão: um temporizador que sobrasse
// de um teste chamaria o serviço no meio do seguinte.
vi.mock("@/modules/iot/iot-worker/protocols/reconnectBackoff.js", () => ({
    scheduleReconnect: vi.fn(),
}))

const user = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

const meterBody = {
    name: "Medidor",
    targetType: "PROPERTY",
    protocol: "MQTT",
    host: "localhost",
    port: 1883,
    topic: "lumitrack/conexoes",
}

type App = ReturnType<typeof createApp>

// Uma conta com um imóvel, pronta para receber o medidor.
async function seed(app: App): Promise<{ token: string; propertyId: string }> {
    await request(app).post("/api/users").send(user)
    const login = await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: user.password, channel: "MOBILE" })
    const token = login.body.data.token as string

    const distributor = await createTestDistributor(prismaHttpTest)
    const property = await request(app)
        .post("/api/properties")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Casa", distributorId: distributor.id, electricalSystem: "TRIPHASIC" })

    return { token, propertyId: property.body.data.id as string }
}

const createMeter = (app: App, token: string, propertyId: string) =>
    request(app)
        .post("/api/meters")
        .set("Authorization", `Bearer ${token}`)
        .send({ ...meterBody, propertyId })

beforeEach(async () => {
    await cleanHttpDatabase()
})

afterEach(() => {
    vi.restoreAllMocks()
    vi.mocked(backoff.scheduleReconnect).mockReset()
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("conexão do medidor depois de criar e atualizar", () => {
    it("entrega a configuração a quem cuida das conexões", async () => {
        const connections = { start: vi.fn(async () => {}), restart: vi.fn(async () => {}) }
        const app = createApp({ prismaClient: prismaHttpTest, meterConnections: connections })
        const { token, propertyId } = await seed(app)

        const created = await createMeter(app, token, propertyId)
        const meterId = created.body.data.id as string
        await request(app)
            .put(`/api/meters/${meterId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ ...meterBody, topic: "lumitrack/outro", propertyId })

        const config = expect.objectContaining({ meterId, host: "localhost" })
        await waitFor(async () => connections.restart.mock.calls[0] ?? null)
        expect(connections.start).toHaveBeenCalledExactlyOnceWith(config)
        expect(connections.restart).toHaveBeenCalledExactlyOnceWith(config)
    })

    it.each(["busca da configuração", "início da conexão"])(
        "registra a falha na %s sem deixar rejeição solta",
        async (step) => {
            const failure = new Error("indisponível")
            const logged = vi.spyOn(logger, "error")
            if (step === "busca da configuração") {
                vi.spyOn(MeterService.prototype, "getConnectionConfig").mockRejectedValueOnce(
                    failure,
                )
            }
            const connections = {
                start: vi.fn(async () => {}),
                restart: vi.fn(async () => {}),
            }
            if (step === "início da conexão") connections.start.mockRejectedValueOnce(failure)
            const app = createApp({ prismaClient: prismaHttpTest, meterConnections: connections })
            const { token, propertyId } = await seed(app)

            const created = await createMeter(app, token, propertyId)

            expect(created.status).toBe(201)
            const [entry] = await waitFor(async () => logged.mock.calls[0] ?? null)
            expect(entry).toEqual({ meterId: created.body.data.id, err: failure })
        },
    )

    it("tenta de novo depois de uma falha, até entregar a configuração", async () => {
        const actual = await vi.importActual<typeof backoff>(
            "@/modules/iot/iot-worker/protocols/reconnectBackoff.js",
        )
        vi.mocked(backoff.scheduleReconnect).mockImplementationOnce(actual.scheduleReconnect)
        vi.spyOn(MeterService.prototype, "getConnectionConfig").mockRejectedValueOnce(
            new Error("indisponível"),
        )
        const connections = { start: vi.fn(async () => {}), restart: vi.fn(async () => {}) }
        const app = createApp({ prismaClient: prismaHttpTest, meterConnections: connections })
        const { token, propertyId } = await seed(app)

        await createMeter(app, token, propertyId)

        await waitFor(async () => connections.start.mock.calls[0] ?? null, { timeoutMs: 4000 })
    })

    it("abandona a tentativa antiga quando o medidor é editado", async () => {
        vi.spyOn(MeterService.prototype, "getConnectionConfig").mockRejectedValueOnce(
            new Error("indisponível"),
        )
        const connections = { start: vi.fn(async () => {}), restart: vi.fn(async () => {}) }
        const app = createApp({ prismaClient: prismaHttpTest, meterConnections: connections })
        const { token, propertyId } = await seed(app)

        const created = await createMeter(app, token, propertyId)
        const [pending] = await waitFor(
            async () => vi.mocked(backoff.scheduleReconnect).mock.calls[0] ?? null,
        )
        expect(pending.isStopped()).toBe(false)
        await request(app)
            .put(`/api/meters/${created.body.data.id as string}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ ...meterBody, topic: "lumitrack/outro", propertyId })
        await waitFor(async () => connections.restart.mock.calls[0] ?? null)

        expect(pending.isStopped()).toBe(true)
        await pending.reconnect()
        expect(connections.start).not.toHaveBeenCalled()
        expect(connections.restart).toHaveBeenCalledTimes(1)
    })

    it("não abre conexão quando ninguém foi encarregado dela", async () => {
        const start = vi.spyOn(IoTConnectionManager.getInstance(), "start").mockResolvedValue()
        const app = createApp({ prismaClient: prismaHttpTest })
        const { token, propertyId } = await seed(app)

        const created = await createMeter(app, token, propertyId)

        expect(created.status).toBe(201)
        // O disparo acontece depois da resposta; a espera dá tempo a ele.
        await new Promise((resolve) => setTimeout(resolve, 200))
        expect(start).not.toHaveBeenCalled()
    })
})
