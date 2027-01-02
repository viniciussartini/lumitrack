import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { removeDeletedMeters } from "@/modules/iot/removeDeletedMeters.js"
import { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { IoTDataProcessor } from "@/modules/iot/iot-worker/IoTDataProcessor.js"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import {
    reserveFreePort,
    startFakeMqttBroker,
    type FakeMqttBroker,
} from "@/shared/test/fakeMqttBroker.js"
import { waitFor } from "@/shared/test/waitFor.js"

const TOPIC = "lumitrack/meter-1"
const manager = IoTConnectionManager.getInstance()
const processor = new IoTDataProcessor(manager)
const forgottenAlerts: string[] = []

const app = createApp({
    prismaClient: prismaHttpTest,
    meterConnections: manager,
    onRecordDeleted: () => {
        void removeDeletedMeters({
            manager,
            processor,
            meterRepository: new MeterRepository(prismaHttpTest),
            alertEvaluator: { forgetMeter: (id) => void forgottenAlerts.push(id) },
        })
    },
})

let broker: FakeMqttBroker
let port: number

beforeAll(async () => {
    processor.start()
    port = await reserveFreePort()
    broker = await startFakeMqttBroker(port, {
        topic: TOPIC,
        payload: '{"voltage":220,"current":5,"powerW":1100,"powerFactor":1}',
    })
})

beforeEach(async () => {
    await cleanHttpDatabase()
    forgottenAlerts.length = 0
})

afterEach(async () => {
    await manager.stopAll()
    processor.buffer.drainAll()
})

afterAll(async () => {
    await broker.stop()
    await prismaHttpTest.$disconnect()
})

// Cadeia imóvel → área → dispositivo, com o medidor no nível mais baixo: cada
// exclusão acima dele o apaga por cascata.
async function seedMonitoredMeter() {
    const created = await request(app).post("/api/users").send({
        email: "joao@example.com",
        password: "SenhaForte@12345",
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })
    const userId = created.body.data.id as string
    const login = await request(app)
        .post("/api/auth/login")
        .send({ email: "joao@example.com", password: "SenhaForte@12345", channel: "MOBILE" })
    const auth = { Authorization: `Bearer ${login.body.data.token as string}` }

    const distributor = await createTestDistributor(prismaHttpTest)
    const property = await prismaHttpTest.property.create({
        data: {
            userId,
            distributorId: distributor.id,
            name: "Casa",
            electricalSystem: "MONOPHASIC",
        },
    })
    const area = await prismaHttpTest.area.create({
        data: { propertyId: property.id, name: "Cozinha" },
    })
    const device = await prismaHttpTest.device.create({
        data: { areaId: area.id, name: "Geladeira" },
    })

    const response = await request(app).post("/api/meters").set(auth).send({
        name: "Medidor",
        targetType: "DEVICE",
        deviceId: device.id,
        protocol: "MQTT",
        host: "localhost",
        port,
        topic: TOPIC,
    })
    expect(response.status).toBe(201)
    const meterId = response.body.data.id as string

    await waitFor(async () => processor.buffer.getLatest(meterId))

    return {
        auth,
        meterId,
        paths: {
            imóvel: `/api/properties/${property.id}`,
            área: `/api/properties/${property.id}/areas/${area.id}`,
            dispositivo: `/api/properties/${property.id}/areas/${area.id}/devices/${device.id}`,
            conta: `/api/users/${userId}`,
            medidor: `/api/meters/${meterId}`,
        },
    }
}

describe("falha ao encerrar uma conexão", () => {
    it("descarta o estado de todos os medidores excluídos mesmo assim", async () => {
        const forgotten: string[] = []

        await removeDeletedMeters({
            manager: {
                monitoredIds: () => ["a", "b"],
                stop: (id) =>
                    id === "a" ? Promise.reject(new Error("socket preso")) : Promise.resolve(),
            },
            processor: { bufferedMeterIds: () => [], forget: (id) => void forgotten.push(id) },
            meterRepository: { findExistingIds: () => Promise.resolve([]) },
            alertEvaluator: { forgetMeter: () => {} },
        })

        expect(forgotten).toEqual(["a", "b"])
    })
})

describe("medidor removido pela exclusão", () => {
    it.each(["imóvel", "área", "dispositivo", "conta", "medidor"] as const)(
        "excluir %s encerra a conexão e descarta o que estava em memória",
        async (target) => {
            const { auth, meterId, paths } = await seedMonitoredMeter()

            const deletion = request(app).delete(paths[target]).set(auth)
            // Excluir a conta exige a senha.
            const response = await (target === "conta"
                ? deletion.send({ password: "SenhaForte@12345" })
                : deletion)

            expect(response.status).toBe(204)
            await waitFor(async () => (forgottenAlerts.includes(meterId) ? true : null))
            expect(manager.monitoredCount()).toBe(0)
            expect(processor.buffer.getLatest(meterId)).toBeNull()
            expect(processor.buffer.drainAll()).toEqual([])
        },
    )

    it("não encerra a conexão quando a exclusão é recusada", async () => {
        const { auth } = await seedMonitoredMeter()

        const response = await request(app).delete("/api/meters/inexistente").set(auth)

        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(manager.monitoredCount()).toBe(1)
    })
})
