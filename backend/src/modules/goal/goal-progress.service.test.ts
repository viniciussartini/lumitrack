import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import { MeterDemandRollupRepository } from "@/modules/meter/meter-demand-rollup.repository.js"
import { GoalConsumptionReader } from "@/modules/goal/goal-consumption.js"
import type { GoalUnit } from "@/generated/prisma/client.js"
import type { ConsumptionService } from "@/modules/consumption/consumption.service.js"
import { GoalProgressService } from "@/modules/goal/goal-progress.service.js"
import { GoalRepository } from "@/modules/goal/goal.repository.js"
import { ConsumptionRepository } from "@/modules/consumption/consumption.repository.js"
import { createConsumptionService } from "@/modules/consumption/consumption.routes.js"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { PropertyRepository } from "@/modules/property/property.repository.js"
import { PropertyService } from "@/modules/property/property.service.js"
import { DistributorRepository } from "@/modules/distributor/distributor.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import { ValidationError } from "@/shared/errors/AppError.js"

const propertyRepository = new PropertyRepository(prismaTest)
const propertyService = new PropertyService(
    propertyRepository,
    new DistributorRepository(prismaTest),
)
const userService = new UserService(new UserRepository(prismaTest))

// 15/06/2026 12:00 em São Paulo.
const MID_2026 = new Date("2026-06-15T15:00:00.000Z")

const service = new GoalProgressService(
    new GoalRepository(prismaTest),
    new GoalConsumptionReader(
        new MeterRepository(prismaTest),
        new ConsumptionRepository(prismaTest),
        createConsumptionService(prismaTest),
        new MeterDemandRollupRepository(prismaTest),
    ),
    () => MID_2026,
)

async function createUser(email: string, cpf: string): Promise<string> {
    const user = await userService.createUser({
        email,
        password: "SenhaForte@12345",
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "Teste",
        lastName: "Silva",
        cpf,
    })
    return user.id
}

async function createProperty(userId: string, withMeter: boolean): Promise<string> {
    const distributor = await createTestDistributor(prismaTest)
    const property = await propertyService.create(userId, {
        name: "Casa",
        distributorId: distributor.id,
        electricalSystem: "TRIPHASIC",
    })
    if (withMeter) {
        await prismaTest.meter.create({
            data: {
                name: "Medidor",
                targetType: "PROPERTY",
                propertyId: property.id,
                protocol: "MQTT",
                host: "localhost",
                port: 1883,
                topic: "casa/geral",
            },
        })
    }
    return property.id
}

async function addReading(propertyId: string, minuteStart: string, kwh: number) {
    const meter = await prismaTest.meter.findFirstOrThrow({ where: { propertyId } })
    await prismaTest.meterReading.create({
        data: {
            meterId: meter.id,
            minuteStart: new Date(minuteStart),
            kwhConsumed: kwh,
            avgVoltage: 127,
            avgCurrent: 10,
            avgPowerW: 1000,
            avgPowerFactor: 0.95,
            sampleCount: 60,
            secondsCovered: 60,
        },
    })
}

async function addGoal(
    userId: string,
    propertyId: string,
    year: number,
    monthlyTargets = 400,
    unit: GoalUnit = "KWH",
) {
    await prismaTest.goal.create({
        data: {
            userId,
            propertyId,
            year,
            unit,
            referenceYear: year - 1,
            monthlyTargets: Array.from({ length: 12 }, () => monthlyTargets),
            alertPercent: 85,
        },
    })
}

let ownerId: string

beforeEach(async () => {
    await cleanDatabase()
    ownerId = await createUser("joao@example.com", "529.982.247-25")
})
afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("GoalProgressService.list", () => {
    it("soma as leituras de cada mês no fuso de São Paulo", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026)
        await addReading(propertyId, "2026-01-10T12:00:00.000Z", 100)
        await addReading(propertyId, "2026-01-20T12:00:00.000Z", 50)
        // 01:00 UTC de 1º de fevereiro ainda é janeiro em São Paulo.
        await addReading(propertyId, "2026-02-01T01:00:00.000Z", 25)
        await addReading(propertyId, "2026-02-01T03:00:00.000Z", 70)

        const { items } = await service.list(ownerId, { propertyId })

        expect(items).toHaveLength(1)
        const [progress] = items
        expect(progress?.year).toBe(2026)
        expect(progress?.months[0]?.realized).toBe(175)
        expect(progress?.months[1]?.realized).toBe(70)
        expect(progress?.months[2]?.realized).toBeNull()
        expect(progress?.yearTarget).toBe(4800)
        expect(progress?.situation).toBe("IN_PROGRESS")
    })

    it("devolve o acompanhamento de vários anos numa chamada só, do mais recente ao mais antigo", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2025)
        await addGoal(ownerId, propertyId, 2026)
        await addGoal(ownerId, propertyId, 2027)
        await addReading(propertyId, "2025-03-10T12:00:00.000Z", 380)
        await addReading(propertyId, "2026-03-10T12:00:00.000Z", 420)

        const { items } = await service.list(ownerId, { propertyId })

        expect(items.map((i) => i.year)).toEqual([2027, 2026, 2025])
        expect(items[2]?.months[2]?.realized).toBe(380)
        expect(items[2]?.situation).toBe("MET")
        expect(items[1]?.months[2]?.realized).toBe(420)
        expect(items[0]?.months.every((m) => m.realized === null)).toBe(true)
    })

    it("cada item carrega o id da meta", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026)
        const goal = await prismaTest.goal.findFirstOrThrow({ where: { propertyId } })

        const { items } = await service.list(ownerId, { propertyId })

        expect(items[0]?.goalId).toBe(goal.id)
    })

    it("propriedade sem medidor não é erro: todos os meses ficam sem leitura", async () => {
        const propertyId = await createProperty(ownerId, false)
        await addGoal(ownerId, propertyId, 2026)

        const { items } = await service.list(ownerId, { propertyId })

        expect(items[0]?.months.every((m) => m.realized === null)).toBe(true)
        expect(items[0]?.realized).toBeNull()
        expect(items[0]?.deviationPercent).toBeNull()
    })

    it("propriedade alheia devolve lista vazia, sem revelar as metas", async () => {
        const strangerId = await createUser("maria@example.com", "310.037.856-38")
        const strangerProperty = await createProperty(strangerId, true)
        await addGoal(strangerId, strangerProperty, 2026)
        await addReading(strangerProperty, "2026-03-10T12:00:00.000Z", 420)

        const { items } = await service.list(ownerId, { propertyId: strangerProperty })

        expect(items).toEqual([])
    })

    it("propriedade sem metas devolve lista vazia", async () => {
        const propertyId = await createProperty(ownerId, true)

        expect(await service.list(ownerId, { propertyId })).toEqual({ items: [] })
    })

    it("não carrega o userId", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026)

        const { items } = await service.list(ownerId, { propertyId })

        expect(items[0]).not.toHaveProperty("userId")
    })

    it("exige um propertyId válido", async () => {
        await expect(service.list(ownerId, { propertyId: "casa" })).rejects.toThrow(ValidationError)
        await expect(service.list(ownerId, {})).rejects.toThrow(ValidationError)
    })
})
// Custo mensal simulado (R$): janeiro e março de 2026 têm custo calculado.
const costSource = {
    list: vi.fn().mockResolvedValue({
        items: [
            {
                bucketStart: new Date(Date.UTC(2026, 0, 1)),
                kwhConsumed: 100,
                costBrl: 310,
                avgPowerW: 500,
            },
            {
                bucketStart: new Date(Date.UTC(2026, 2, 1)),
                kwhConsumed: 100,
                costBrl: 290,
                avgPowerW: 500,
            },
        ],
        total: 2,
        page: 1,
        pageSize: 12,
        granularity: "month",
    }),
} as unknown as Pick<ConsumptionService, "list">

describe("GoalProgressService.list — custo (R$)", () => {
    const costService = () =>
        new GoalProgressService(
            new GoalRepository(prismaTest),
            new GoalConsumptionReader(
                new MeterRepository(prismaTest),
                new ConsumptionRepository(prismaTest),
                costSource,
                new MeterDemandRollupRepository(prismaTest),
            ),
            () => MID_2026,
        )

    it("a meta em reais é acompanhada pelo custo mensal, não pelo consumo", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 400, "BRL")
        await addReading(propertyId, "2026-01-10T12:00:00.000Z", 9999)

        const { items } = await costService().list(ownerId, { propertyId })

        expect(items).toHaveLength(1)
        expect(items[0]?.unit).toBe("BRL")
        expect(items[0]?.months[0]?.realized).toBe(310)
        expect(items[0]?.months[1]?.realized).toBeNull()
        expect(items[0]?.months[2]?.realized).toBe(290)
        expect(items[0]?.realized).toBe(600)
    })

    it("mês sem custo calculado fica fora do desvio", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 400, "BRL")

        const [item] = (await costService().list(ownerId, { propertyId })).items

        // Só há custo em janeiro e março: a meta comparada é a desses dois meses (800).
        expect(item?.comparedTarget).toBe(800)
        expect(item?.deviationPercent).toBeCloseTo((600 / 800 - 1) * 100)
    })

    it("a meta em kWh e a em reais da mesma propriedade leem fontes diferentes", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 400, "KWH")
        await addGoal(ownerId, propertyId, 2026, 400, "BRL")
        await addReading(propertyId, "2026-02-10T12:00:00.000Z", 123)

        const { items } = await costService().list(ownerId, { propertyId })

        const kwh = items.find((i) => i.unit === "KWH")
        const brl = items.find((i) => i.unit === "BRL")
        expect(kwh?.months[1]?.realized).toBe(123)
        expect(kwh?.months[0]?.realized).toBeNull()
        expect(brl?.months[0]?.realized).toBe(310)
        expect(brl?.months[1]?.realized).toBeNull()
    })
})

async function addRollup(
    propertyId: string,
    month: number,
    post: "PEAK" | "OFF_PEAK",
    maxAvgPowerW: number,
) {
    const meter = await prismaTest.meter.findFirstOrThrow({ where: { propertyId } })
    await prismaTest.meterDemandRollup.create({
        data: {
            meterId: meter.id,
            // Meia-noite de São Paulo do dia 1º, em UTC.
            periodStart: new Date(Date.UTC(2026, month, 1, 3)),
            post,
            maxAvgPowerW,
            windowEndAt: new Date(Date.UTC(2026, month, 10, 15)),
        },
    })
}

describe("GoalProgressService.list — demanda (kW)", () => {
    it("o realizado do mês é o maior pico entre os postos, em kW, e o ano agrega por pico", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 180, "KW")
        await addRollup(propertyId, 0, "PEAK", 150_000)
        await addRollup(propertyId, 0, "OFF_PEAK", 170_000)
        await addRollup(propertyId, 2, "OFF_PEAK", 190_000)

        const { items } = await service.list(ownerId, { propertyId })

        const [item] = items
        expect(item?.unit).toBe("KW")
        expect(item?.months[0]?.realized).toBe(170)
        expect(item?.months[1]?.realized).toBeNull()
        expect(item?.months[2]?.realized).toBe(190)
        expect(item?.yearTarget).toBe(180)
        expect(item?.realized).toBe(190)
        expect(item?.deviationPercent).toBeCloseTo((190 / 180 - 1) * 100)
    })

    it("a meta de demanda não depende das leituras de consumo", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 180, "KW")
        await addReading(propertyId, "2026-01-10T12:00:00.000Z", 9999)

        const [item] = (await service.list(ownerId, { propertyId })).items

        expect(item?.realized).toBeNull()
    })

    it("as três unidades da mesma propriedade leem fontes diferentes", async () => {
        const propertyId = await createProperty(ownerId, true)
        await addGoal(ownerId, propertyId, 2026, 400, "KWH")
        await addGoal(ownerId, propertyId, 2026, 180, "KW")
        await addReading(propertyId, "2026-01-10T12:00:00.000Z", 123)
        await addRollup(propertyId, 0, "PEAK", 150_000)

        const { items } = await service.list(ownerId, { propertyId })

        expect(items.find((i) => i.unit === "KWH")?.months[0]?.realized).toBe(123)
        expect(items.find((i) => i.unit === "KW")?.months[0]?.realized).toBe(150)
    })
})
