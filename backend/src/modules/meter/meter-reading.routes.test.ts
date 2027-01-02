import { describe, it, expect, beforeEach, afterAll } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"

const app = createApp({ prismaClient: prismaHttpTest })

const validUser = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

const anotherUser = {
    email: "maria@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "Maria",
    lastName: "Santos",
    cpf: "310.037.856-38",
}

async function registerAndLogin(user = validUser) {
    await request(app).post("/api/users").send(user)
    const loginRes = await request(app).post("/api/auth/login").send({
        email: user.email,
        password: user.password,
        channel: "MOBILE",
    })
    return loginRes.body.data.token as string
}

async function setupPropertyWithMeter(user = validUser) {
    const token = await registerAndLogin(user)
    const distributor = await createTestDistributor(prismaHttpTest)

    const propRes = await request(app)
        .post("/api/properties")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Casa", distributorId: distributor.id, electricalSystem: "MONOPHASIC" })
    const propertyId = propRes.body.data.id as string

    const meterRes = await request(app)
        .post("/api/meters")
        .set("Authorization", `Bearer ${token}`)
        .send({
            name: "Medidor",
            targetType: "PROPERTY",
            propertyId,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "casa/medidor",
        })
    const meterId = meterRes.body.data.id as string

    await prismaHttpTest.meterReading.create({
        data: {
            meterId,
            minuteStart: new Date("2026-01-15T14:10:00Z"),
            kwhConsumed: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 1,
            sampleCount: 60,
            secondsCovered: 60,
        },
    })

    return { token, propertyId }
}

const WINDOW_QS = "from=2026-01-15T14:00:00Z&to=2026-01-15T15:00:00Z"

beforeEach(async () => {
    await cleanHttpDatabase()
})
afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("GET /api/meter-readings", () => {
    it("retorna 401 sem token", async () => {
        const response = await request(app).get(
            `/api/meter-readings?targetType=PROPERTY&targetId=00000000-0000-0000-0000-000000000000&granularity=hour&${WINDOW_QS}`,
        )
        expect(response.status).toBe(401)
    })

    it("retorna 200 com os baldes agregados para o alvo com medidor", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings?targetType=PROPERTY&targetId=${propertyId}&granularity=hour&${WINDOW_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(200)
        expect(response.body.data.granularity).toBe("hour")
        expect(response.body.data.items).toHaveLength(1)
        expect(response.body.data.items[0].avgPowerW).toBeCloseTo(1100)
    })

    it("retorna 404 quando o alvo não tem medidor vinculado", async () => {
        const token = await registerAndLogin()
        const distributor = await createTestDistributor(prismaHttpTest)

        const propRes = await request(app)
            .post("/api/properties")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: "Sem medidor",
                distributorId: distributor.id,
                electricalSystem: "MONOPHASIC",
            })

        const response = await request(app)
            .get(
                `/api/meter-readings?targetType=PROPERTY&targetId=${propRes.body.data.id}&granularity=hour&${WINDOW_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(404)
    })

    it("retorna 404 para propriedade de outro usuário", async () => {
        const { propertyId } = await setupPropertyWithMeter(validUser)
        const tokenB = await registerAndLogin(anotherUser)

        const response = await request(app)
            .get(
                `/api/meter-readings?targetType=PROPERTY&targetId=${propertyId}&granularity=hour&${WINDOW_QS}`,
            )
            .set("Authorization", `Bearer ${tokenB}`)

        expect(response.status).toBe(404)
    })

    it("retorna 422 para granularity inválida (day não existe aqui — é domínio de /api/consumption)", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings?targetType=PROPERTY&targetId=${propertyId}&granularity=day&${WINDOW_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 quando faltam from/to (obrigatórios aqui, diferente de /api/consumption)", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(`/api/meter-readings?targetType=PROPERTY&targetId=${propertyId}&granularity=hour`)
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })
})

describe("GET /api/meter-readings/series", () => {
    // A leitura fixture de `setupPropertyWithMeter` fica em
    // 2026-01-15T14:10:00Z — hora local de SP (UTC-3) é 11h, não 14h.
    const SERIES_QS = "metric=tensao&window=hora&day=2026-01-15&hour=11&aggregationMinutes=1"

    it("retorna 401 sem token", async () => {
        const response = await request(app).get(
            `/api/meter-readings/series?targetType=PROPERTY&targetId=00000000-0000-0000-0000-000000000000&${SERIES_QS}`,
        )
        expect(response.status).toBe(401)
    })

    it("retorna 200 com os baldes da série para o alvo com medidor", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&${SERIES_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(200)
        expect(response.body.data.metric).toBe("tensao")
        expect(response.body.data.window).toBe("hora")
        // aggregationMinutes=1 numa janela de 1h — 60 baldes, sempre, mesmo
        // que só 1 tenha dado (o balde da leitura inserida em setupPropertyWithMeter).
        expect(response.body.data.items).toHaveLength(60)
        const populated = response.body.data.items.filter(
            (item: { avg: number | null }) => item.avg !== null,
        )
        expect(populated).toHaveLength(1)
        expect(populated[0].avg).toBeCloseTo(220)
    })

    it("retorna 404 quando o alvo não tem medidor vinculado", async () => {
        const token = await registerAndLogin()
        const distributor = await createTestDistributor(prismaHttpTest)

        const propRes = await request(app)
            .post("/api/properties")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: "Sem medidor",
                distributorId: distributor.id,
                electricalSystem: "MONOPHASIC",
            })

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propRes.body.data.id}&${SERIES_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(404)
    })

    it("retorna 404 para propriedade de outro usuário", async () => {
        const { propertyId } = await setupPropertyWithMeter(validUser)
        const tokenB = await registerAndLogin(anotherUser)

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&${SERIES_QS}`,
            )
            .set("Authorization", `Bearer ${tokenB}`)

        expect(response.status).toBe(404)
    })

    it("retorna 422 para metric inválida", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&metric=inexistente&window=hora&day=2026-01-15&hour=14&aggregationMinutes=1`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 quando window=hora sem hour", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&metric=tensao&window=hora&day=2026-01-15&aggregationMinutes=1`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 quando window=hora sem aggregationMinutes", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&metric=tensao&window=hora&day=2026-01-15&hour=14`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 para aggregationMinutes fora de {1,5,15,30}", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&metric=tensao&window=hora&day=2026-01-15&hour=14&aggregationMinutes=7`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("window=dia não exige hour nem aggregationMinutes, e devolve 24 baldes", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/series?targetType=PROPERTY&targetId=${propertyId}&metric=tensao&window=dia&day=2026-01-15`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(200)
        expect(response.body.data.items).toHaveLength(24)
    })
})

describe("GET /api/meter-readings/compare-periods", () => {
    // Período A de 1h cobrindo a leitura fixture (14:10Z); período B de 1h
    // sem nenhuma leitura — exercita a diferença com um lado ausente.
    const COMPARE_QS =
        "metric=tensao&fromA=2026-01-15T14:00:00Z&toA=2026-01-15T15:00:00Z" +
        "&fromB=2026-01-20T14:00:00Z&toB=2026-01-20T15:00:00Z"

    it("retorna 401 sem token", async () => {
        const response = await request(app).get(
            `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=00000000-0000-0000-0000-000000000000&${COMPARE_QS}`,
        )
        expect(response.status).toBe(401)
    })

    it("retorna 200 com os dois períodos e a diferença", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propertyId}&${COMPARE_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(200)
        expect(response.body.data.metric).toBe("tensao")
        expect(response.body.data.granularity).toBe("hour")
        expect(response.body.data.periodA.items).toHaveLength(1)
        expect(response.body.data.periodB.items).toHaveLength(1)
        const populatedA = response.body.data.periodA.items.filter(
            (item: { avg: number | null }) => item.avg !== null,
        )
        expect(populatedA).toHaveLength(1)
        expect(populatedA[0].avg).toBeCloseTo(220)
        // Período B não tem leitura nenhuma — grandeza ausente vira null,
        // nunca 0, e a diferença não é calculável com um lado nulo.
        expect(response.body.data.periodB.summary.avg).toBeNull()
        expect(response.body.data.diff.absolute).toBeNull()
    })

    it("retorna 404 quando o alvo não tem medidor vinculado", async () => {
        const token = await registerAndLogin()
        const distributor = await createTestDistributor(prismaHttpTest)

        const propRes = await request(app)
            .post("/api/properties")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: "Sem medidor",
                distributorId: distributor.id,
                electricalSystem: "MONOPHASIC",
            })

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propRes.body.data.id}&${COMPARE_QS}`,
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(404)
    })

    it("retorna 404 para propriedade de outro usuário", async () => {
        const { propertyId } = await setupPropertyWithMeter(validUser)
        const tokenB = await registerAndLogin(anotherUser)

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propertyId}&${COMPARE_QS}`,
            )
            .set("Authorization", `Bearer ${tokenB}`)

        expect(response.status).toBe(404)
    })

    it("retorna 422 quando período A e B têm durações diferentes", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propertyId}` +
                    "&metric=tensao&fromA=2026-01-15T14:00:00Z&toA=2026-01-15T15:00:00Z" +
                    "&fromB=2026-01-20T14:00:00Z&toB=2026-01-20T17:00:00Z",
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 para metric inválida", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propertyId}` +
                    "&metric=inexistente&fromA=2026-01-15T14:00:00Z&toA=2026-01-15T15:00:00Z" +
                    "&fromB=2026-01-20T14:00:00Z&toB=2026-01-20T15:00:00Z",
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })

    it("retorna 422 quando toA não é depois de fromA", async () => {
        const { token, propertyId } = await setupPropertyWithMeter()

        const response = await request(app)
            .get(
                `/api/meter-readings/compare-periods?targetType=PROPERTY&targetId=${propertyId}` +
                    "&metric=tensao&fromA=2026-01-15T15:00:00Z&toA=2026-01-15T14:00:00Z" +
                    "&fromB=2026-01-20T14:00:00Z&toB=2026-01-20T15:00:00Z",
            )
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(422)
    })
})
