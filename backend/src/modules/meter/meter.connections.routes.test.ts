import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { MeterService } from "@/modules/meter/meter.service.js"
import { logger } from "@/shared/logger/logger.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import { waitFor } from "@/shared/test/waitFor.js"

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
                vi.spyOn(MeterService.prototype, "getConnectionConfig").mockRejectedValue(failure)
            }
            const connections = {
                start: vi.fn(async () => {
                    throw failure
                }),
                restart: vi.fn(async () => {}),
            }
            const app = createApp({ prismaClient: prismaHttpTest, meterConnections: connections })
            const { token, propertyId } = await seed(app)

            const created = await createMeter(app, token, propertyId)

            expect(created.status).toBe(201)
            const [entry] = await waitFor(async () => logged.mock.calls[0] ?? null)
            expect(entry).toEqual({ meterId: created.body.data.id, err: failure })
        },
    )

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
