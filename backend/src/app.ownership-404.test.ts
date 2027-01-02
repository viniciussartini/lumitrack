import { randomUUID } from "node:crypto"
import { describe, it, expect, beforeEach, afterAll } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"

const app = createApp({ prismaClient: prismaHttpTest })

const owner = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

const intruder = {
    ...owner,
    email: "maria@example.com",
    firstName: "Maria",
    lastName: "Santos",
    cpf: "310.037.856-38",
}

interface Ids {
    property: string
    area: string
    device: string
    meter: string
    alert: string
    demandAlert: string
    contract: string
}

interface Call {
    method: "get" | "post" | "put" | "patch" | "delete"
    path: string
    body?: object
}

type Case = [label: string, message: string, build: (target: Ids, mine: Ids) => Call]

const period = "from=2026-01-01&to=2026-01-31"
const hourWindow = "from=2026-01-01T00:00:00Z&to=2026-01-01T01:00:00Z"
const simulation = { period: "MONTHLY", inputMode: "KWH_DIRECT", kwhConsumed: 10 }

const meterBody = {
    name: "Medidor",
    protocol: "MQTT",
    host: "localhost",
    port: 1883,
    topic: "t",
}

const contractBody = {
    retailerName: "Comercializadora",
    submarket: "SOUTH" as const,
    energySource: "CONVENTIONAL" as const,
    energyPricePerMwh: 100,
    contractedVolumeMwh: 10,
    validFrom: "2026-01-01",
}

const scheduleBody = {
    type: "CONSUMPTION",
    format: "CSV",
    frequency: "DAILY",
    recipients: ["destino@example.com"],
}

const propertyPath = (ids: Ids) => `/api/properties/${ids.property}`
const areaPath = (ids: Ids) => `${propertyPath(ids)}/areas/${ids.area}`
const devicePath = (ids: Ids) => `${areaPath(ids)}/devices/${ids.device}`

const PROPERTY = "Propriedade não encontrada"
const AREA = "Área não encontrada"
const DEVICE = "Dispositivo não encontrado"
const METER = "Medidor não encontrado"
const ALERT = "Alerta não encontrado"
const CONTRACT = "Contrato não encontrado"

const targets = [
    ["PROPERTY", "property", "propertyId", PROPERTY],
    ["AREA", "area", "areaId", AREA],
    ["DEVICE", "device", "deviceId", DEVICE],
] as const

// Rotas que recebem o alvo como par tipo + id.
const targetCases: Case[] = targets.flatMap(([targetType, key, field, message]): Case[] => {
    const query = (ids: Ids) => `targetType=${targetType}&targetId=${ids[key]}`
    return [
        [
            `POST /meters (${targetType})`,
            message,
            (t) => ({
                method: "post",
                path: "/api/meters",
                body: { ...meterBody, targetType, [field]: t[key] },
            }),
        ],
        [
            `GET /meters/by-target (${targetType})`,
            message,
            (t) => ({ method: "get", path: `/api/meters/by-target?${query(t)}` }),
        ],
        [
            `GET /meter-readings (${targetType})`,
            message,
            (t) => ({
                method: "get",
                path: `/api/meter-readings?${query(t)}&granularity=minute&${hourWindow}`,
            }),
        ],
        [
            `GET /meter-readings/series (${targetType})`,
            message,
            (t) => ({
                method: "get",
                path: `/api/meter-readings/series?${query(t)}&metric=tensao&window=dia&day=2026-01-01`,
            }),
        ],
        [
            `GET /meter-readings/compare-periods (${targetType})`,
            message,
            (t) => ({
                method: "get",
                path: `/api/meter-readings/compare-periods?${query(t)}&metric=tensao&fromA=2026-01-01&toA=2026-01-02&fromB=2026-02-01&toB=2026-02-02`,
            }),
        ],
        [
            `GET /consumption (${targetType})`,
            message,
            (t) => ({ method: "get", path: `/api/consumption?${query(t)}&granularity=month` }),
        ],
        [
            `POST /reports (${targetType})`,
            message,
            (t) => ({
                method: "post",
                path: "/api/reports",
                body: {
                    targetType,
                    targetId: t[key],
                    type: "CONSUMPTION",
                    format: "CSV",
                    from: "2026-01-01",
                    to: "2026-01-31",
                },
            }),
        ],
        [
            `POST /report-schedules (${targetType})`,
            message,
            (t) => ({
                method: "post",
                path: "/api/report-schedules",
                body: { ...scheduleBody, targetType, targetId: t[key] },
            }),
        ],
    ]
})

const hierarchyCases: Case[] = [
    ["GET /properties/:id", PROPERTY, (t) => ({ method: "get", path: propertyPath(t) })],
    [
        "PUT /properties/:id",
        PROPERTY,
        (t) => ({ method: "put", path: propertyPath(t), body: { name: "x" } }),
    ],
    ["DELETE /properties/:id", PROPERTY, (t) => ({ method: "delete", path: propertyPath(t) })],
    ["GET /areas", PROPERTY, (t) => ({ method: "get", path: `${propertyPath(t)}/areas` })],
    [
        "POST /areas",
        PROPERTY,
        (t) => ({ method: "post", path: `${propertyPath(t)}/areas`, body: { name: "x" } }),
    ],
    ["GET /areas/:id", PROPERTY, (t) => ({ method: "get", path: areaPath(t) })],
    ["PUT /areas/:id", PROPERTY, (t) => ({ method: "put", path: areaPath(t), body: {} })],
    ["DELETE /areas/:id", PROPERTY, (t) => ({ method: "delete", path: areaPath(t) })],
    ["GET /devices", PROPERTY, (t) => ({ method: "get", path: `${areaPath(t)}/devices` })],
    [
        "POST /devices",
        PROPERTY,
        (t) => ({ method: "post", path: `${areaPath(t)}/devices`, body: { name: "x" } }),
    ],
    ["GET /devices/:id", PROPERTY, (t) => ({ method: "get", path: devicePath(t) })],
    ["PUT /devices/:id", PROPERTY, (t) => ({ method: "put", path: devicePath(t), body: {} })],
    ["DELETE /devices/:id", PROPERTY, (t) => ({ method: "delete", path: devicePath(t) })],
    [
        "área alheia sob imóvel próprio",
        AREA,
        (t, mine) => ({
            method: "get",
            path: `${areaPath({ ...mine, area: t.area })}/devices`,
        }),
    ],
    [
        "dispositivo alheio sob área própria",
        DEVICE,
        (t, mine) => ({ method: "get", path: devicePath({ ...mine, device: t.device }) }),
    ],
]

const simulationCases: Case[] = [
    [
        "simulação em imóvel alheio",
        PROPERTY,
        (t) => ({
            method: "post",
            path: `${propertyPath(t)}/simulation`,
            body: { ...simulation, target: { type: "PROPERTY" } },
        }),
    ],
    [
        "simulação com área alheia",
        AREA,
        (t, mine) => ({
            method: "post",
            path: `${propertyPath(mine)}/simulation`,
            body: { ...simulation, target: { type: "AREA", areaId: t.area } },
        }),
    ],
    [
        "simulação com dispositivo sob área alheia",
        AREA,
        (t, mine) => ({
            method: "post",
            path: `${propertyPath(mine)}/simulation`,
            body: {
                ...simulation,
                target: { type: "DEVICE", areaId: t.area, deviceId: t.device },
            },
        }),
    ],
    [
        "simulação com dispositivo alheio",
        DEVICE,
        (t, mine) => ({
            method: "post",
            path: `${propertyPath(mine)}/simulation`,
            body: {
                ...simulation,
                target: { type: "DEVICE", areaId: mine.area, deviceId: t.device },
            },
        }),
    ],
]

const propertyQueryCases: Case[] = [
    [
        "GET /consumption/acl-comparison",
        PROPERTY,
        (t) => ({
            method: "get",
            path: `/api/consumption/acl-comparison?propertyId=${t.property}&${period}`,
        }),
    ],
    [
        "GET /consumption/branca-comparison",
        PROPERTY,
        (t) => ({
            method: "get",
            path: `/api/consumption/branca-comparison?propertyId=${t.property}&${period}`,
        }),
    ],
    [
        "GET /demand/overview",
        PROPERTY,
        (t) => ({ method: "get", path: `/api/demand/overview?propertyId=${t.property}` }),
    ],
    [
        "POST /acl-contracts",
        PROPERTY,
        (t) => ({
            method: "post",
            path: "/api/acl-contracts",
            body: { ...contractBody, propertyId: t.property },
        }),
    ],
]

const recordCases: Case[] = [
    ["GET /meters/:id", METER, (t) => ({ method: "get", path: `/api/meters/${t.meter}` })],
    [
        "PUT /meters/:id",
        METER,
        (t) => ({ method: "put", path: `/api/meters/${t.meter}`, body: meterBody }),
    ],
    ["DELETE /meters/:id", METER, (t) => ({ method: "delete", path: `/api/meters/${t.meter}` })],
    [
        "POST /alerts",
        METER,
        (t) => ({
            method: "post",
            path: "/api/alerts",
            body: { name: "x", referencePowerKw: 10, tolerancePercent: 2, meterId: t.meter },
        }),
    ],
    ["GET /alerts/:id", ALERT, (t) => ({ method: "get", path: `/api/alerts/${t.alert}` })],
    [
        "PUT /alerts/:id",
        ALERT,
        (t) => ({ method: "put", path: `/api/alerts/${t.alert}`, body: { name: "y" } }),
    ],
    [
        "PATCH /alerts/:id/enabled",
        ALERT,
        (t) => ({
            method: "patch",
            path: `/api/alerts/${t.alert}/enabled`,
            body: { enabled: false },
        }),
    ],
    ["DELETE /alerts/:id", ALERT, (t) => ({ method: "delete", path: `/api/alerts/${t.alert}` })],
    [
        "GET /alert-events",
        ALERT,
        (t) => ({ method: "get", path: `/api/alert-events?alertId=${t.alert}` }),
    ],
    [
        "POST /demand-alerts",
        METER,
        (t) => ({
            method: "post",
            path: "/api/demand-alerts",
            body: { name: "x", meterId: t.meter },
        }),
    ],
    [
        "GET /demand-alerts/:id",
        ALERT,
        (t) => ({ method: "get", path: `/api/demand-alerts/${t.demandAlert}` }),
    ],
    [
        "PUT /demand-alerts/:id",
        ALERT,
        (t) => ({
            method: "put",
            path: `/api/demand-alerts/${t.demandAlert}`,
            body: { name: "y" },
        }),
    ],
    [
        "PATCH /demand-alerts/:id/enabled",
        ALERT,
        (t) => ({
            method: "patch",
            path: `/api/demand-alerts/${t.demandAlert}/enabled`,
            body: { enabled: false },
        }),
    ],
    [
        "DELETE /demand-alerts/:id",
        ALERT,
        (t) => ({ method: "delete", path: `/api/demand-alerts/${t.demandAlert}` }),
    ],
    [
        "GET /acl-contracts/:id",
        CONTRACT,
        (t) => ({ method: "get", path: `/api/acl-contracts/${t.contract}` }),
    ],
    [
        "PUT /acl-contracts/:id",
        CONTRACT,
        (t) => ({
            method: "put",
            path: `/api/acl-contracts/${t.contract}`,
            body: { retailerName: "y" },
        }),
    ],
    [
        "DELETE /acl-contracts/:id",
        CONTRACT,
        (t) => ({ method: "delete", path: `/api/acl-contracts/${t.contract}` }),
    ],
]

async function login(user: typeof owner): Promise<string> {
    await request(app).post("/api/users").send(user)
    const res = await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: user.password, channel: "MOBILE" })
    return res.body.data.token as string
}

async function createViaApi(token: string, path: string, body: object): Promise<string> {
    const res = await request(app).post(path).set("Authorization", `Bearer ${token}`).send(body)
    expect(res.status).toBe(201)
    return res.body.data.id as string
}

// Uma conta com um registro de cada recurso que tem dono.
async function seed(token: string, email: string, distributorId: string): Promise<Ids> {
    const property = await createViaApi(token, "/api/properties", {
        name: "Casa",
        distributorId,
        electricalSystem: "TRIPHASIC",
    })
    const area = await createViaApi(token, `/api/properties/${property}/areas`, { name: "Sala" })
    const device = await createViaApi(token, `/api/properties/${property}/areas/${area}/devices`, {
        name: "Chuveiro",
    })
    const meter = await createViaApi(token, "/api/meters", {
        ...meterBody,
        targetType: "PROPERTY",
        propertyId: property,
    })
    const alert = await createViaApi(token, "/api/alerts", {
        name: "Pico",
        referencePowerKw: 10,
        tolerancePercent: 2,
        meterId: meter,
    })

    // Inseridos direto: a API só os aceita para imóvel do Grupo A.
    const { id: userId } = await prismaHttpTest.user.findUniqueOrThrow({ where: { email } })
    const demandAlert = await prismaHttpTest.demandAlert.create({
        data: { userId, meterId: meter, name: "Demanda", thresholdPercent: 105 },
    })
    const contract = await prismaHttpTest.aclContract.create({
        data: {
            ...contractBody,
            validFrom: new Date(contractBody.validFrom),
            userId,
            propertyId: property,
        },
    })

    return {
        property,
        area,
        device,
        meter,
        alert,
        demandAlert: demandAlert.id,
        contract: contract.id,
    }
}

const nonexistent = (): Ids => ({
    property: randomUUID(),
    area: randomUUID(),
    device: randomUUID(),
    meter: randomUUID(),
    alert: randomUUID(),
    demandAlert: randomUUID(),
    contract: randomUUID(),
})

async function send(token: string, { method, path, body }: Call) {
    const call = request(app)[method](path).set("Authorization", `Bearer ${token}`)
    const res = await (body ? call.send(body) : call)
    return { status: res.status, body: res.body as unknown }
}

let theirs: Ids
let mine: Ids
let token: string

beforeEach(async () => {
    await cleanHttpDatabase()
    const distributor = await createTestDistributor(prismaHttpTest)
    const ownerToken = await login(owner)
    theirs = await seed(ownerToken, owner.email, distributor.id)
    token = await login(intruder)
    mine = await seed(token, intruder.email, distributor.id)
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

describe("recurso de outra conta responde como recurso inexistente", () => {
    it.each([
        ...hierarchyCases,
        ...simulationCases,
        ...targetCases,
        ...propertyQueryCases,
        ...recordCases,
    ])("%s", async (_label, message, build) => {
        const alien = await send(token, build(theirs, mine))
        const missing = await send(token, build(nonexistent(), mine))

        expect(missing).toEqual({ status: 404, body: { status: "error", message } })
        expect(alien).toEqual(missing)
    })
})

describe("trilha de auditoria", () => {
    const denied = () => prismaHttpTest.auditLog.findMany({ where: { action: "ACCESS_DENIED" } })

    it("registra a tentativa sobre recurso alheio e ignora id inexistente", async () => {
        await send(token, { method: "get", path: propertyPath(nonexistent()) })
        expect(await denied()).toHaveLength(0)

        await send(token, { method: "get", path: propertyPath(theirs) })
        expect(await denied()).toEqual([
            expect.objectContaining({ resourceId: theirs.property, outcome: "FAILURE" }),
        ])
    })
})
