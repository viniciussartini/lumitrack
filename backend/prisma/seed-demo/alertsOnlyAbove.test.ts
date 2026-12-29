import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { markDemoAlertsOnlyAbove } from "./alertsOnlyAbove.js"
import { DEMO_COMMERCIAL_EMAIL, DEMO_RESIDENTIAL_EMAIL } from "@/shared/config/demoAccounts.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import { prismaTest } from "@/shared/test/prisma-test.js"

async function createAlertFor(email: string, distributorId: string) {
    const user = await prismaTest.user.create({
        data: { email, password: "x", userType: "INDIVIDUAL" },
    })
    const property = await prismaTest.property.create({
        data: {
            userId: user.id,
            distributorId,
            name: "Casa",
            electricalSystem: "TRIPHASIC",
        },
    })
    const meter = await prismaTest.meter.create({
        data: {
            name: "Medidor",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
        },
    })
    const alert = await prismaTest.alert.create({
        data: {
            userId: user.id,
            meterId: meter.id,
            name: "Pico",
            referencePowerKw: 1,
            tolerancePercent: 10,
        },
    })
    await prismaTest.alertTriggerEvent.create({
        data: {
            alertId: alert.id,
            startedAt: new Date(),
            endedAt: new Date(),
            durationSeconds: 0,
            minPowerW: 0,
            maxPowerW: 0,
            avgPowerW: 0,
            sampleCount: 1,
        },
    })
    return alert
}

describe("alertas de demonstração só acima da faixa", () => {
    beforeEach(async () => {
        await cleanDatabase()
    })
    afterAll(async () => {
        await prismaTest.$disconnect()
    })

    it("muda os das duas contas, mantém os episódios e não toca nas outras contas", async () => {
        const { id } = await createTestDistributor(prismaTest)
        const residential = await createAlertFor(DEMO_RESIDENTIAL_EMAIL, id)
        const commercial = await createAlertFor(DEMO_COMMERCIAL_EMAIL, id)
        const common = await createAlertFor("comum@example.com", id)

        expect(await markDemoAlertsOnlyAbove(prismaTest)).toBe(2)
        expect(await markDemoAlertsOnlyAbove(prismaTest)).toBe(0)

        const sides = await prismaTest.alert.findMany({ select: { id: true, onlyAbove: true } })
        expect(Object.fromEntries(sides.map((a) => [a.id, a.onlyAbove]))).toEqual({
            [residential.id]: true,
            [commercial.id]: true,
            [common.id]: false,
        })
        expect(await prismaTest.alertTriggerEvent.count()).toBe(3)
    })
})
