import { describe, it, expect, beforeEach, afterAll } from "vitest"
import { MeterReadingRepository } from "@/modules/meter/meter-reading.repository.js"
import { emptyOptionalAvgFields } from "@/modules/meter/meter-reading-optional-fields.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import type { Prisma, PrismaClient } from "@/generated/prisma/client.js"

const meterReadingRepository = new MeterReadingRepository(prismaTest)
const userRepository = new UserRepository(prismaTest)
const userService = new UserService(userRepository)

/** Insere uma linha de `meter_readings` com valores plausíveis, sobrescrevíveis por teste. */
async function insertReading(
    meterId: string,
    minuteStart: Date,
    overrides: Partial<Prisma.MeterReadingUncheckedCreateInput> = {},
): Promise<void> {
    await prismaTest.meterReading.create({
        data: {
            meterId,
            minuteStart,
            kwhConsumed: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1000,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
            ...emptyOptionalAvgFields(),
            ...overrides,
        },
    })
}

async function setupMeter(): Promise<string> {
    const user = await userService.createUser({
        email: "joao@example.com",
        password: "Senha@123",
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })

    const distributor = await prismaTest.energyDistributor.create({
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

    const property = await prismaTest.property.create({
        data: {
            userId: user.id,
            distributorId: distributor.id,
            name: "Casa",
            electricalSystem: "MONOPHASIC",
        },
    })

    const meter = await prismaTest.meter.create({
        data: {
            name: "Medidor",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/meter",
        },
    })

    return meter.id
}

beforeEach(async () => {
    await cleanDatabase()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("MeterReadingRepository.upsertMinute", () => {
    it("cria uma nova leitura quando não existe para (meterId, minuteStart)", async () => {
        const meterId = await setupMeter()
        const minuteStart = new Date("2026-01-15T14:37:00.000Z")

        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart,
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 0.9,
            sampleCount: 30,
            secondsCovered: 30,
        })

        const reading = await prismaTest.meterReading.findUniqueOrThrow({
            where: { meterId_minuteStart: { meterId, minuteStart } },
        })

        expect(+reading.kwhConsumed).toBeCloseTo(0.01)
        expect(reading.sampleCount).toBe(30)
        expect(reading.secondsCovered).toBe(30)
    })

    it("faz merge ponderado ao chamar duas vezes para o mesmo minuto (restart no meio do minuto)", async () => {
        const meterId = await setupMeter()
        const minuteStart = new Date("2026-01-15T14:37:00.000Z")

        // Primeira metade do minuto: 30s, 30 amostras, 220V, 0.01 kWh.
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart,
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 0.9,
            sampleCount: 30,
            secondsCovered: 30,
        })

        // Servidor reinicia — segunda metade do minuto: 30s, 30 amostras, 240V, 0.012 kWh.
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart,
            energyKwh: 0.012,
            avgVoltage: 240,
            avgCurrent: 5,
            avgPowerW: 1200,
            avgPowerFactor: 0.9,
            sampleCount: 30,
            secondsCovered: 30,
        })

        const reading = await prismaTest.meterReading.findUniqueOrThrow({
            where: { meterId_minuteStart: { meterId, minuteStart } },
        })

        // Energia SOMA (não é média) — não perde nem duplica.
        expect(+reading.kwhConsumed).toBeCloseTo(0.022)
        // Tensão é média ponderada por segundos: (220*30 + 240*30) / 60 = 230.
        expect(+reading.avgVoltage).toBeCloseTo(230)
        expect(reading.sampleCount).toBe(60)
        expect(reading.secondsCovered).toBe(60)

        // Ainda uma única linha — não duplicou o registro.
        const count = await prismaTest.meterReading.count({ where: { meterId, minuteStart } })
        expect(count).toBe(1)
    })

    it("duas chamadas concorrentes para o mesmo minuto não perdem dado nem duplicam a linha (issue #313)", async () => {
        const meterId = await setupMeter()
        const minuteStart = new Date("2026-01-15T14:37:00.000Z")

        // Dispara as duas ao mesmo tempo (sem await entre elas) — o cenário
        // TOCTOU real: check-then-write teria as duas lendo "não existe" e
        // as duas tentando create(), uma delas falhando por violação da
        // constraint única (meterId, minuteStart).
        const [a, b] = await Promise.allSettled([
            meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                sampleCount: 30,
                secondsCovered: 30,
            }),
            meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.012,
                avgVoltage: 240,
                avgCurrent: 5,
                avgPowerW: 1200,
                avgPowerFactor: 0.9,
                sampleCount: 30,
                secondsCovered: 30,
            }),
        ])

        expect(a.status).toBe("fulfilled")
        expect(b.status).toBe("fulfilled")

        const count = await prismaTest.meterReading.count({ where: { meterId, minuteStart } })
        expect(count).toBe(1)

        const reading = await prismaTest.meterReading.findUniqueOrThrow({
            where: { meterId_minuteStart: { meterId, minuteStart } },
        })

        // As duas contribuições precisam estar refletidas — nenhuma foi
        // perdida por uma sobrescrever a outra.
        expect(+reading.kwhConsumed).toBeCloseTo(0.022)
        expect(reading.sampleCount).toBe(60)
        expect(reading.secondsCovered).toBe(60)
        expect(+reading.avgVoltage).toBeCloseTo(230) // (220*30 + 240*30) / 60
    })

    it("mantém leituras de minutos diferentes separadas", async () => {
        const meterId = await setupMeter()

        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T14:37:00.000Z"),
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T14:38:00.000Z"),
            energyKwh: 0.02,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })

        const count = await prismaTest.meterReading.count({ where: { meterId } })
        expect(count).toBe(2)
    })

    describe("grandezas por fase (ADR-0022)", () => {
        it("persiste grandezas por fase informadas e mantém as demais nulas", async () => {
            const meterId = await setupMeter()
            const minuteStart = new Date("2026-01-15T14:37:00.000Z")

            await meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                avgVoltagePhaseA: 219,
                avgFrequencyHz: 60,
                sampleCount: 30,
                secondsCovered: 30,
            })

            const reading = await prismaTest.meterReading.findUniqueOrThrow({
                where: { meterId_minuteStart: { meterId, minuteStart } },
            })

            expect(reading.avgVoltagePhaseA).toBeCloseTo(219)
            expect(reading.avgFrequencyHz).toBeCloseTo(60)
            expect(reading.avgVoltagePhaseB).toBeNull()
            expect(reading.avgVoltageUnbalance).toBeNull()
        })

        it("merge ponderado de uma grandeza por fase presente nos dois flushes", async () => {
            const meterId = await setupMeter()
            const minuteStart = new Date("2026-01-15T14:37:00.000Z")

            await meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                avgVoltagePhaseA: 218,
                sampleCount: 30,
                secondsCovered: 30,
            })
            await meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                avgVoltagePhaseA: 222,
                sampleCount: 30,
                secondsCovered: 30,
            })

            const reading = await prismaTest.meterReading.findUniqueOrThrow({
                where: { meterId_minuteStart: { meterId, minuteStart } },
            })

            // (218*30 + 222*30) / 60 = 220
            expect(reading.avgVoltagePhaseA).toBeCloseTo(220)
        })

        it("mantém o valor já persistido de uma grandeza quando o flush seguinte não a reporta", async () => {
            const meterId = await setupMeter()
            const minuteStart = new Date("2026-01-15T14:37:00.000Z")

            await meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                avgVoltagePhaseA: 218,
                sampleCount: 30,
                secondsCovered: 30,
            })
            // Segundo flush não traz avgVoltagePhaseA (fica null no snapshot) —
            // o merge não deve apagar o valor já conhecido do primeiro flush.
            await meterReadingRepository.upsertMinute({
                meterId,
                ...emptyOptionalAvgFields(),
                minuteStart,
                energyKwh: 0.01,
                avgVoltage: 220,
                avgCurrent: 5,
                avgPowerW: 1100,
                avgPowerFactor: 0.9,
                sampleCount: 30,
                secondsCovered: 30,
            })

            const reading = await prismaTest.meterReading.findUniqueOrThrow({
                where: { meterId_minuteStart: { meterId, minuteStart } },
            })

            expect(reading.avgVoltagePhaseA).toBeCloseTo(218)
        })

        it("duas chamadas concorrentes com a mesma grandeza por fase não perdem dado nem duplicam a linha", async () => {
            const meterId = await setupMeter()
            const minuteStart = new Date("2026-01-15T14:37:00.000Z")

            const [a, b] = await Promise.allSettled([
                meterReadingRepository.upsertMinute({
                    meterId,
                    ...emptyOptionalAvgFields(),
                    minuteStart,
                    energyKwh: 0.01,
                    avgVoltage: 220,
                    avgCurrent: 5,
                    avgPowerW: 1100,
                    avgPowerFactor: 0.9,
                    avgVoltagePhaseA: 218,
                    sampleCount: 30,
                    secondsCovered: 30,
                }),
                meterReadingRepository.upsertMinute({
                    meterId,
                    ...emptyOptionalAvgFields(),
                    minuteStart,
                    energyKwh: 0.012,
                    avgVoltage: 240,
                    avgCurrent: 5,
                    avgPowerW: 1200,
                    avgPowerFactor: 0.9,
                    avgVoltagePhaseA: 222,
                    sampleCount: 30,
                    secondsCovered: 30,
                }),
            ])

            expect(a.status).toBe("fulfilled")
            expect(b.status).toBe("fulfilled")

            const count = await prismaTest.meterReading.count({ where: { meterId, minuteStart } })
            expect(count).toBe(1)

            const reading = await prismaTest.meterReading.findUniqueOrThrow({
                where: { meterId_minuteStart: { meterId, minuteStart } },
            })
            expect(reading.avgVoltagePhaseA).toBeCloseTo(220) // (218*30 + 222*30) / 60
        })
    })
})

describe("MeterReadingRepository.findAggregated", () => {
    it("granularidade minute: um balde por minuto, avgPowerW igual ao da linha crua", async () => {
        const meterId = await setupMeter()
        const minuteStart = new Date("2026-01-15T14:37:00.000Z")

        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart,
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1100,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })

        const buckets = await meterReadingRepository.findAggregated(
            meterId,
            "minute",
            new Date("2026-01-15T14:00:00.000Z"),
            new Date("2026-01-15T15:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.avgPowerW).toBeCloseTo(1100)
    })

    it("granularidade hour: agrega minutos da mesma hora, ponderado por secondsCovered", async () => {
        const meterId = await setupMeter()

        // Dois minutos dentro de 14h (UTC), pesos iguais (60s cada) — média simples.
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T14:10:00.000Z"),
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 1000,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T14:20:00.000Z"),
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 2000,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })
        // Minuto de outra hora — não deve entrar no balde das 14h.
        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T15:05:00.000Z"),
            energyKwh: 0.05,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 9999,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })

        const buckets = await meterReadingRepository.findAggregated(
            meterId,
            "hour",
            new Date("2026-01-15T14:00:00.000Z"),
            new Date("2026-01-15T15:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.avgPowerW).toBeCloseTo(1500) // (1000*60 + 2000*60) / 120
    })

    it("respeita from/to — leituras fora da janela não aparecem", async () => {
        const meterId = await setupMeter()

        await meterReadingRepository.upsertMinute({
            meterId,
            ...emptyOptionalAvgFields(),
            minuteStart: new Date("2026-01-15T10:00:00.000Z"),
            energyKwh: 0.01,
            avgVoltage: 220,
            avgCurrent: 5,
            avgPowerW: 500,
            avgPowerFactor: 0.9,
            sampleCount: 60,
            secondsCovered: 60,
        })

        const buckets = await meterReadingRepository.findAggregated(
            meterId,
            "minute",
            new Date("2026-01-15T14:00:00.000Z"),
            new Date("2026-01-15T15:00:00.000Z"),
        )

        expect(buckets).toHaveLength(0)
    })

    it("sem nenhuma leitura no medidor, devolve array vazio", async () => {
        const meterId = await setupMeter()

        const buckets = await meterReadingRepository.findAggregated(
            meterId,
            "hour",
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-16T00:00:00.000Z"),
        )

        expect(buckets).toEqual([])
    })
})

describe("MeterReadingRepository.findSeries", () => {
    it("minuto único (aggregationMinutes=1): mín=média=máx do próprio minuto", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), { avgVoltage: 219 })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "tensao",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.min).toBeCloseTo(219)
        expect(buckets[0]!.avg).toBeCloseTo(219)
        expect(buckets[0]!.max).toBeCloseTo(219)
    })

    it.each([
        [1, 3],
        [5, 1],
        [15, 1],
        [30, 1],
    ] as const)(
        "window=hora, aggregationMinutes=%d: agrega %d balde(s) com min/média/máx corretos",
        async (aggregationMinutes, expectedBucketCount) => {
            const meterId = await setupMeter()
            await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), { avgVoltage: 210 })
            await insertReading(meterId, new Date("2026-01-15T17:01:00.000Z"), { avgVoltage: 220 })
            await insertReading(meterId, new Date("2026-01-15T17:02:00.000Z"), { avgVoltage: 230 })

            const buckets = await meterReadingRepository.findSeries(
                meterId,
                "tensao",
                "hora",
                aggregationMinutes,
                new Date("2026-01-15T17:00:00.000Z"),
                new Date("2026-01-15T18:00:00.000Z"),
            )

            expect(buckets).toHaveLength(expectedBucketCount)
            const totals = buckets.reduce(
                (acc, b) => ({
                    min: Math.min(acc.min, b.min!),
                    max: Math.max(acc.max, b.max!),
                }),
                { min: Infinity, max: -Infinity },
            )
            expect(totals.min).toBeCloseTo(210)
            expect(totals.max).toBeCloseTo(230)
            // Média ponderada por segundos (pesos iguais aqui): (210+220+230)/3 = 220.
            const weightedAvg =
                buckets.reduce((sum, b) => sum + b.avg! * 60, 0) / (buckets.length * 60)
            expect(weightedAvg).toBeCloseTo(220)
        },
    )

    it("window=dia: agrupa em baldes de 1h (date_trunc puro)", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T17:05:00.000Z"), { avgVoltage: 210 })
        await insertReading(meterId, new Date("2026-01-15T17:35:00.000Z"), { avgVoltage: 230 })
        await insertReading(meterId, new Date("2026-01-15T23:10:00.000Z"), { avgVoltage: 240 })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "tensao",
            "dia",
            undefined,
            new Date("2026-01-15T03:00:00.000Z"),
            new Date("2026-01-16T03:00:00.000Z"),
        )

        expect(buckets).toHaveLength(2)
        const bucket14h = buckets.find(
            (b) => b.bucketStart.getTime() === new Date("2026-01-15T14:00:00.000Z").getTime(),
        )!
        expect(bucket14h.min).toBeCloseTo(210)
        expect(bucket14h.avg).toBeCloseTo(220)
        expect(bucket14h.max).toBeCloseTo(230)
        const bucket20h = buckets.find(
            (b) => b.bucketStart.getTime() === new Date("2026-01-15T20:00:00.000Z").getTime(),
        )!
        expect(bucket20h.min).toBeCloseTo(240)
        expect(bucket20h.max).toBeCloseTo(240)
    })

    it("metric=thdv: valor do balde é a média das 3 fases", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), {
            avgThdVoltagePhaseA: 2,
            avgThdVoltagePhaseB: 3,
            avgThdVoltagePhaseC: 4,
        })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "thdv",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.avg).toBeCloseTo(3)
    })

    it("metric=thdi: valor do balde é a média das 3 fases de corrente", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), {
            avgThdCurrentPhaseA: 4,
            avgThdCurrentPhaseB: 5,
            avgThdCurrentPhaseC: 6,
        })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "thdi",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.avg).toBeCloseTo(5)
    })

    it("grandeza nunca reportada pelo medidor (coluna NULL em todas as linhas do balde): devolve null, não 0", async () => {
        const meterId = await setupMeter()
        // As 3 fases de THD ficam null por padrão (emptyOptionalAvgFields) — o
        // medidor deste teste nunca reportou essa grandeza.
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"))

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "thdv",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.min).toBeNull()
        expect(buckets[0]!.avg).toBeNull()
        expect(buckets[0]!.max).toBeNull()
    })

    it("linha com secondsCovered=0 (primeira amostra do medidor, sem Δt) não polui mínimo/máximo de um balde que também tem dado real", async () => {
        const meterId = await setupMeter()
        // Duas linhas de minutos diferentes no MESMO balde de 5 minutos
        // (17:00-17:04) — a de peso zero grava "tensao" como 0 (a coluna não
        // é nula), a outra tem peso real. Sem o FILTER, o mínimo do balde
        // seria 0V, mesmo a instalação nunca tendo medido 0V de verdade;
        // a média já ficava correta antes (NULLIF já a exclui), então o bug
        // deixava min/max inconsistentes com a própria média do balde.
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), {
            avgVoltage: 0,
            secondsCovered: 0,
        })
        await insertReading(meterId, new Date("2026-01-15T17:02:00.000Z"), {
            avgVoltage: 220,
            secondsCovered: 60,
        })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "tensao",
            "hora",
            5,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        const populated = buckets.filter((b) => b.avg !== null)
        expect(populated).toHaveLength(1)
        expect(populated[0]!.min).toBeCloseTo(220)
        expect(populated[0]!.max).toBeCloseTo(220)
        expect(populated[0]!.avg).toBeCloseTo(220)
    })

    it("balde com dado parcial nas 3 fases de thd (só 2 de 3) não inventa média com dado incompleto", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T17:00:00.000Z"), {
            avgThdVoltagePhaseA: 2,
            avgThdVoltagePhaseB: 3,
            // avgThdVoltagePhaseC fica null
        })

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "thdv",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.avg).toBeNull()
    })

    it("sem nenhuma leitura no medidor no período, devolve array vazio (quem preenche os baldes é fillMissingBuckets)", async () => {
        const meterId = await setupMeter()

        const buckets = await meterReadingRepository.findSeries(
            meterId,
            "tensao",
            "hora",
            1,
            new Date("2026-01-15T17:00:00.000Z"),
            new Date("2026-01-15T18:00:00.000Z"),
        )

        expect(buckets).toEqual([])
    })
})

describe("MeterReadingRepository.findPeriodSeries", () => {
    it("balde relativo ao início do período (não à hora cheia): duas leituras no mesmo balde de 1h a partir de 14:30", async () => {
        const meterId = await setupMeter()
        // Período começa às 14:30 — o primeiro balde de 1h vai de 14:30 a
        // 15:30, não de 14:00 a 15:00 (isso seria alinhamento por calendário,
        // que esta função deliberadamente não faz).
        await insertReading(meterId, new Date("2026-01-15T14:45:00.000Z"), { avgVoltage: 210 })
        await insertReading(meterId, new Date("2026-01-15T15:15:00.000Z"), { avgVoltage: 230 })

        const buckets = await meterReadingRepository.findPeriodSeries(
            meterId,
            "tensao",
            3600,
            new Date("2026-01-15T14:30:00.000Z"),
            new Date("2026-01-15T15:30:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.bucketStart).toEqual(new Date("2026-01-15T14:30:00.000Z"))
        expect(buckets[0]!.min).toBeCloseTo(210)
        expect(buckets[0]!.max).toBeCloseTo(230)
        expect(buckets[0]!.avg).toBeCloseTo(220)
    })

    it("balde diário (86400s): agrupa leituras do mesmo dia relativo ao início do período", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T10:00:00.000Z"), { avgVoltage: 210 })
        await insertReading(meterId, new Date("2026-01-15T20:00:00.000Z"), { avgVoltage: 230 })
        await insertReading(meterId, new Date("2026-01-16T10:00:00.000Z"), { avgVoltage: 240 })

        const buckets = await meterReadingRepository.findPeriodSeries(
            meterId,
            "tensao",
            86400,
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-17T00:00:00.000Z"),
        )

        expect(buckets).toHaveLength(2)
        const day1 = buckets.find(
            (b) => b.bucketStart.getTime() === new Date("2026-01-15T00:00:00.000Z").getTime(),
        )!
        expect(day1.min).toBeCloseTo(210)
        expect(day1.max).toBeCloseTo(230)
        const day2 = buckets.find(
            (b) => b.bucketStart.getTime() === new Date("2026-01-16T00:00:00.000Z").getTime(),
        )!
        expect(day2.avg).toBeCloseTo(240)
    })

    it("balde independe do fuso da sessão do banco (sessão em America/Sao_Paulo, não UTC)", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T10:00:00.000Z"), { avgVoltage: 210 })

        // O Postgres do CI roda em UTC: sem fixar o fuso da sessão, um cast
        // que reinterpretasse o parâmetro no fuso da sessão (`::timestamptz`)
        // passaria despercebido. `SET LOCAL` vale só dentro desta transação.
        const buckets = await prismaTest.$transaction(async (tx) => {
            await tx.$executeRaw`SET LOCAL TIME ZONE 'America/Sao_Paulo'`
            return new MeterReadingRepository(tx as unknown as PrismaClient).findPeriodSeries(
                meterId,
                "tensao",
                86400,
                new Date("2026-01-15T00:00:00.000Z"),
                new Date("2026-01-16T00:00:00.000Z"),
            )
        })

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.bucketStart).toEqual(new Date("2026-01-15T00:00:00.000Z"))
    })

    it("grandeza nunca reportada pelo medidor: devolve null, não 0", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T14:45:00.000Z"))

        const buckets = await meterReadingRepository.findPeriodSeries(
            meterId,
            "thdv",
            3600,
            new Date("2026-01-15T14:30:00.000Z"),
            new Date("2026-01-15T15:30:00.000Z"),
        )

        expect(buckets).toHaveLength(1)
        expect(buckets[0]!.min).toBeNull()
        expect(buckets[0]!.avg).toBeNull()
        expect(buckets[0]!.max).toBeNull()
    })

    it("sem nenhuma leitura no medidor, devolve array vazio", async () => {
        const meterId = await setupMeter()

        const buckets = await meterReadingRepository.findPeriodSeries(
            meterId,
            "tensao",
            3600,
            new Date("2026-01-15T14:30:00.000Z"),
            new Date("2026-01-15T15:30:00.000Z"),
        )

        expect(buckets).toEqual([])
    })
})

describe("MeterReadingRepository.findPeriodSummary", () => {
    it("mínimo/média/máximo do período inteiro, ponderado por secondsCovered", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T14:00:00.000Z"), { avgVoltage: 210 })
        await insertReading(meterId, new Date("2026-01-15T20:00:00.000Z"), { avgVoltage: 230 })

        const summary = await meterReadingRepository.findPeriodSummary(
            meterId,
            "tensao",
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-16T00:00:00.000Z"),
        )

        expect(summary.min).toBeCloseTo(210)
        expect(summary.max).toBeCloseTo(230)
        expect(summary.avg).toBeCloseTo(220) // pesos iguais (60s cada)
    })

    it("grandeza nunca reportada: devolve null nos três campos", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T14:00:00.000Z"))

        const summary = await meterReadingRepository.findPeriodSummary(
            meterId,
            "thdv",
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-16T00:00:00.000Z"),
        )

        expect(summary).toEqual({ min: null, avg: null, max: null })
    })

    it("sem nenhuma leitura no medidor no período, devolve null nos três campos (não lança, mesmo sem GROUP BY)", async () => {
        const meterId = await setupMeter()

        const summary = await meterReadingRepository.findPeriodSummary(
            meterId,
            "tensao",
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-16T00:00:00.000Z"),
        )

        expect(summary).toEqual({ min: null, avg: null, max: null })
    })

    it("linha com secondsCovered=0 não polui mínimo/máximo do período (mesma regra de findSeries)", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, new Date("2026-01-15T14:00:00.000Z"), {
            avgVoltage: 0,
            secondsCovered: 0,
        })
        await insertReading(meterId, new Date("2026-01-15T14:02:00.000Z"), {
            avgVoltage: 220,
            secondsCovered: 60,
        })

        const summary = await meterReadingRepository.findPeriodSummary(
            meterId,
            "tensao",
            new Date("2026-01-15T00:00:00.000Z"),
            new Date("2026-01-16T00:00:00.000Z"),
        )

        expect(summary.min).toBeCloseTo(220)
        expect(summary.max).toBeCloseTo(220)
    })
})

describe("MeterReadingRepository.deleteOlderThan", () => {
    const threshold = new Date("2026-03-01T00:00:00.000Z")
    const daysBefore = (days: number, minutes = 0): Date =>
        new Date(threshold.getTime() - days * 24 * 60 * 60 * 1000 + minutes * 60 * 1000)

    // Conta as transações abertas e, se pedido, derruba uma delas, como uma
    // queda no meio do expurgo.
    function countingRepository(failOnBatch?: number) {
        const transactions = { count: 0 }
        const client = {
            meterReading: prismaTest.meterReading,
            $transaction: (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
                transactions.count += 1
                if (transactions.count === failOnBatch) {
                    return Promise.reject(new Error("interrompido"))
                }
                return prismaTest.$transaction(fn)
            },
        } as unknown as PrismaClient

        return { repository: new MeterReadingRepository(client), transactions }
    }

    const remaining = async (): Promise<Date[]> =>
        (await prismaTest.meterReading.findMany({ orderBy: { minuteStart: "asc" } })).map(
            (reading) => reading.minuteStart,
        )

    it("apaga um represamento de vários dias, um dia por transação, pulando os buracos", async () => {
        const meterId = await setupMeter()
        for (const at of [daysBefore(40), daysBefore(40, 60), daysBefore(39), daysBefore(2)]) {
            await insertReading(meterId, at)
        }
        const kept = daysBefore(0, 30)
        await insertReading(meterId, kept)
        const { repository, transactions } = countingRepository()

        const deleted = await repository.deleteOlderThan(threshold)

        expect(deleted).toBe(4)
        expect(transactions.count).toBe(3)
        expect(await remaining()).toEqual([kept])
    })

    it("mantém a leitura que está exatamente no limite", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, daysBefore(0, -1))
        await insertReading(meterId, threshold)

        const deleted = await meterReadingRepository.deleteOlderThan(threshold)

        expect(deleted).toBe(1)
        expect(await remaining()).toEqual([threshold])
    })

    it("não abre transação quando não há o que apagar", async () => {
        const meterId = await setupMeter()
        await insertReading(meterId, daysBefore(0, 30))
        const { repository, transactions } = countingRepository()

        const deleted = await repository.deleteOlderThan(threshold)

        expect(deleted).toBe(0)
        expect(transactions.count).toBe(0)
    })

    it("interrompido no meio, mantém os lotes já apagados e termina na execução seguinte", async () => {
        const meterId = await setupMeter()
        for (const days of [5, 4, 3]) await insertReading(meterId, daysBefore(days))

        await expect(countingRepository(2).repository.deleteOlderThan(threshold)).rejects.toThrow(
            "interrompido",
        )
        expect(await remaining()).toEqual([daysBefore(4), daysBefore(3)])

        expect(await meterReadingRepository.deleteOlderThan(threshold)).toBe(2)
        expect(await remaining()).toEqual([])
    })
})
