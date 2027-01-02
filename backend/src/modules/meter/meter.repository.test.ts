import { randomBytes, createCipheriv } from "crypto"
import { describe, it, expect, beforeEach, afterAll } from "vitest"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { decryptMeterCredential } from "@/shared/crypto/meterCredentialEncryption.js"
import { DEMO_RESIDENTIAL_EMAIL } from "@/shared/config/demoAccounts.js"

// ─── Instâncias ───────────────────────────────────────────────────────────────

const meterRepository = new MeterRepository(prismaTest)
const userRepository = new UserRepository(prismaTest)
const userService = new UserService(userRepository)

// ─── Dados de apoio ───────────────────────────────────────────────────────────

let distributorSeq = 0

async function setupUserAndProperty() {
    const user = await userService.createUser({
        email: "joao@example.com",
        password: "SenhaForte@12345",
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })

    distributorSeq += 1
    const distributor = await prismaTest.energyDistributor.create({
        data: {
            name: "CEMIG",
            cnpj: `06.981.180/000${distributorSeq}-16`,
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

    return { user, property }
}

// ─── Setup e Teardown ─────────────────────────────────────────────────────────

beforeEach(async () => {
    await cleanDatabase()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

// ─────────────────────────────────────────────────────────────────────────────
// Cifra de Meter.extra.password + omissão do MeterResponse
// ─────────────────────────────────────────────────────────────────────────────

describe("MeterRepository — cifra da credencial MQTT", () => {
    it("nunca persiste extra.password em texto claro na coluna", async () => {
        const { property } = await setupUserAndProperty()
        const plaintext = "senha-mqtt-super-secreta"

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })

        const stored = await prismaTest.meter.findUniqueOrThrow({ where: { id: meter.id } })
        const storedExtra = stored.extra as Record<string, unknown>

        expect(storedExtra.password).toBeDefined()
        expect(storedExtra.password).not.toBe(plaintext)
        expect(typeof storedExtra.password).toBe("string")
        // Confirma que é de fato um ciphertext decifrável, não lixo qualquer.
        expect(decryptMeterCredential(storedExtra.password as string)).toBe(plaintext)
    })

    it("toMeterResponse nunca devolve a senha — expõe passwordSet: true no lugar", async () => {
        const { property } = await setupUserAndProperty()

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: "senha-mqtt-super-secreta" },
        })

        expect(meter.extra).not.toHaveProperty("password")
        expect(meter.extra).toMatchObject({ username: "user-mqtt", passwordSet: true })

        // Mesmo comportamento em toda leitura, não só no retorno do create.
        const fetched = await meterRepository.findById(meter.id)
        expect(fetched?.extra).not.toHaveProperty("password")
        expect(fetched?.extra).toMatchObject({ passwordSet: true })
    })

    it("medidor MQTT sem senha: passwordSet é false, sem lançar", async () => {
        const { property } = await setupUserAndProperty()

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt" },
        })

        expect(meter.extra).toMatchObject({ username: "user-mqtt", passwordSet: false })
    })

    it("medidor de outro protocolo não ganha passwordSet (extra passa intocado)", async () => {
        const { property } = await setupUserAndProperty()

        const meter = await meterRepository.create({
            name: "Medidor Forno",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MODBUS_TCP",
            host: "localhost",
            port: 502,
            address: "1",
            extra: {
                pollingIntervalMs: 5000,
                currentAddress: "2",
                powerAddress: "3",
                powerFactorAddress: "4",
            },
        })

        expect(meter.extra).toEqual({
            pollingIntervalMs: 5000,
            currentAddress: "2",
            powerAddress: "3",
            powerFactorAddress: "4",
        })
        expect(meter.extra).not.toHaveProperty("passwordSet")
    })

    it("findConnectionConfigById devolve extra.password decifrado, para uso do worker IoT", async () => {
        const { property } = await setupUserAndProperty()
        const plaintext = "senha-mqtt-super-secreta"

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })

        const config = await meterRepository.findConnectionConfigById(meter.id)

        expect(config?.extra).toEqual({ username: "user-mqtt", password: plaintext })
    })

    it("findAllConnectionConfigs decifra todos os medidores MQTT de uma vez", async () => {
        const { property } = await setupUserAndProperty()
        await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: "senha-1" },
        })

        const { configs, skippedMeterIds } = await meterRepository.findAllConnectionConfigs()

        expect(configs).toHaveLength(1)
        expect((configs[0]?.extra as Record<string, unknown>).password).toBe("senha-1")
        expect(skippedMeterIds).toEqual([])
    })

    it("findAllConnectionConfigs descarta só o medidor com credencial indecifrável, sem derrubar os demais", async () => {
        // Um medidor por property (constraint única) — uma segunda property
        // do mesmo usuário/distribuidora simula um segundo medidor distinto
        // (findAllConnectionConfigs busca globalmente, não por usuário).
        const { property: healthyProperty } = await setupUserAndProperty()
        const corruptedProperty = await prismaTest.property.create({
            data: {
                userId: healthyProperty.userId,
                distributorId: healthyProperty.distributorId,
                name: "Casa 2",
                electricalSystem: "MONOPHASIC",
            },
        })

        const healthy = await meterRepository.create({
            name: "Medidor Saudável",
            targetType: "PROPERTY",
            propertyId: healthyProperty.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/saudavel",
            extra: { username: "user-mqtt", password: "senha-boa" },
        })
        const corrupted = await meterRepository.create({
            name: "Medidor Corrompido",
            targetType: "PROPERTY",
            propertyId: corruptedProperty.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/corrompido",
            extra: { username: "user-mqtt", password: "senha-qualquer" },
        })

        // Simula uma credencial que não decifra mais com a chave atual (ex.:
        // METER_CREDENTIAL_ENCRYPTION_KEY rotacionada sem reciframento das
        // linhas antigas) — cifra com uma chave DIFERENTE da configurada no
        // ambiente de teste, no mesmo formato (iv + authTag + ciphertext) que
        // `encryptMeterCredential` produz, pra reproduzir o cenário real (tag
        // de autenticação rejeitada pela chave errada) em vez de uma string
        // curta que só falha por acidente de tamanho.
        const wrongKey = randomBytes(32)
        const iv = randomBytes(12)
        const cipher = createCipheriv("aes-256-gcm", wrongKey, iv)
        const ciphertext = Buffer.concat([cipher.update("senha-qualquer", "utf8"), cipher.final()])
        const corruptedCiphertext = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
            "base64",
        )

        await prismaTest.meter.update({
            where: { id: corrupted.id },
            data: { extra: { username: "user-mqtt", password: corruptedCiphertext } },
        })

        const { configs, skippedMeterIds } = await meterRepository.findAllConnectionConfigs()

        expect(configs).toHaveLength(1)
        expect(configs[0]?.meterId).toBe(healthy.id)
        expect((configs[0]?.extra as Record<string, unknown>).password).toBe("senha-boa")
        expect(skippedMeterIds).toEqual([corrupted.id])
    })

    it("update recifra a senha com um ciphertext novo (IV distinto)", async () => {
        const { property } = await setupUserAndProperty()
        const plaintext = "senha-mqtt-super-secreta"

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })
        const firstStored = await prismaTest.meter.findUniqueOrThrow({ where: { id: meter.id } })

        await meterRepository.update(meter.id, {
            name: "Medidor Geral",
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })
        const secondStored = await prismaTest.meter.findUniqueOrThrow({ where: { id: meter.id } })

        const firstExtra = firstStored.extra as Record<string, unknown>
        const secondExtra = secondStored.extra as Record<string, unknown>
        expect(secondExtra.password).not.toBe(firstExtra.password)

        const config = await meterRepository.findConnectionConfigById(meter.id)
        expect((config?.extra as Record<string, unknown>).password).toBe(plaintext)
    })

    it("update com `extra` presente mas sem `password` preserva a senha existente (não apaga)", async () => {
        const { property } = await setupUserAndProperty()
        const plaintext = "senha-mqtt-super-secreta"

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })

        // Cenário real do formulário de edição: a API nunca devolve a senha em
        // claro (sanitizeExtraForResponse troca por passwordSet), então o
        // cliente reenvia `extra` só com os campos que edita de fato — aqui,
        // trocando o username, sem reenviar a chave `password`.
        await meterRepository.update(meter.id, {
            name: "Medidor Geral",
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "novo-user" },
        })

        const config = await meterRepository.findConnectionConfigById(meter.id)
        expect((config?.extra as Record<string, unknown>).username).toBe("novo-user")
        expect((config?.extra as Record<string, unknown>).password).toBe(plaintext)
    })

    it("update com `extra` sem `password` preserva o MESMO ciphertext, sem recifrar", async () => {
        const { property } = await setupUserAndProperty()

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: "senha-mqtt-super-secreta" },
        })
        const before = await prismaTest.meter.findUniqueOrThrow({ where: { id: meter.id } })
        const ciphertextBefore = (before.extra as Record<string, unknown>).password

        await meterRepository.update(meter.id, {
            name: "Medidor Geral",
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "novo-user" },
        })
        const after = await prismaTest.meter.findUniqueOrThrow({ where: { id: meter.id } })
        const ciphertextAfter = (after.extra as Record<string, unknown>).password

        // Byte a byte igual, não só "decifra pro mesmo valor": preserveMqttPasswordIfMissing
        // recarrega o ciphertext já cifrado e o cola por cima do resultado de
        // encryptExtraForStorage — se ele passasse pela cifra de novo por engano,
        // o ciphertext mudaria (IV novo a cada chamada) mesmo decifrando igual.
        expect(ciphertextAfter).toBe(ciphertextBefore)
    })

    it("update sem `extra` no payload preserva a credencial existente (não apaga)", async () => {
        const { property } = await setupUserAndProperty()
        const plaintext = "senha-mqtt-super-secreta"

        const meter = await meterRepository.create({
            name: "Medidor Geral",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
            extra: { username: "user-mqtt", password: plaintext },
        })

        // Payload sem a chave `extra` — cenário real de um PUT que só muda
        // nome/host/port/topic (o schema de update permite `extra` ausente,
        // updateMeterSchema.ts:187, para não forçar reenvio da senha em toda
        // edição).
        await meterRepository.update(meter.id, {
            name: "Medidor Geral (renomeado)",
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "lumitrack/teste",
        })

        const config = await meterRepository.findConnectionConfigById(meter.id)
        expect((config?.extra as Record<string, unknown>).username).toBe("user-mqtt")
        expect((config?.extra as Record<string, unknown>).password).toBe(plaintext)
    })
})

describe("MeterRepository.findMeterIdsByTargets", () => {
    it("devolve alvo → medidor para vários alvos numa chamada, deixando de fora o alvo sem medidor", async () => {
        const { property } = await setupUserAndProperty()
        const areaWithMeter = await prismaTest.area.create({
            data: { propertyId: property.id, name: "Sala" },
        })
        const areaWithoutMeter = await prismaTest.area.create({
            data: { propertyId: property.id, name: "Quarto" },
        })
        const meter = await prismaTest.meter.create({
            data: {
                name: "Medidor Sala",
                targetType: "AREA",
                areaId: areaWithMeter.id,
                protocol: "MQTT",
                host: "localhost",
                port: 1883,
                topic: "casa/sala",
            },
        })

        const result = await meterRepository.findMeterIdsByTargets("AREA", [
            areaWithMeter.id,
            areaWithoutMeter.id,
        ])

        expect(result).toEqual(new Map([[areaWithMeter.id, meter.id]]))
    })

    it("não consulta o banco com lista vazia", async () => {
        expect((await meterRepository.findMeterIdsByTargets("PROPERTY", [])).size).toBe(0)
    })
})

describe("MeterRepository.findByIdWithTarget / findManyByIdsWithTarget — propriedade sem endereço", () => {
    it("traz a propriedade com os campos de tarifa e sem os quatro de endereço, em qualquer tipo de alvo", async () => {
        const { property } = await setupUserAndProperty()
        const area = await prismaTest.area.create({
            data: { propertyId: property.id, name: "Sala" },
        })
        const device = await prismaTest.device.create({ data: { areaId: area.id, name: "TV" } })
        const meters = await Promise.all(
            (
                [
                    ["PROPERTY", { propertyId: property.id }],
                    ["AREA", { areaId: area.id }],
                    ["DEVICE", { deviceId: device.id }],
                ] as const
            ).map(([targetType, target]) =>
                prismaTest.meter.create({
                    data: {
                        name: `Medidor ${targetType}`,
                        targetType,
                        ...target,
                        protocol: "MQTT",
                        host: "localhost",
                        port: 1883,
                        topic: `casa/${targetType}`,
                    },
                }),
            ),
        )

        const byId = await meterRepository.findManyByIdsWithTarget(meters.map((m) => m.id))
        const single = await meterRepository.findByIdWithTarget(meters[2]!.id)

        expect(byId.size).toBe(3)
        for (const row of [...byId.values(), single!]) {
            expect(row.property).toMatchObject({
                id: property.id,
                userId: property.userId,
                tariffGroup: "GROUP_B",
            })
            for (const field of ["address", "city", "state", "zipCode"]) {
                expect(row.property).not.toHaveProperty(field)
            }
        }
    })
})

describe("MeterRepository — dono do medidor na configuração de conexão", () => {
    it.each(["PROPERTY", "AREA", "DEVICE"] as const)(
        "marca a conta de demonstração quando o alvo é %s",
        async (targetType) => {
            const { user, property } = await setupUserAndProperty()
            const area = await prismaTest.area.create({
                data: { propertyId: property.id, name: "Sala" },
            })
            const device = await prismaTest.device.create({
                data: { areaId: area.id, name: "Forno" },
            })
            const target = {
                PROPERTY: { propertyId: property.id },
                AREA: { areaId: area.id },
                DEVICE: { deviceId: device.id },
            }[targetType]
            const meter = await prismaTest.meter.create({
                data: {
                    name: "Medidor",
                    targetType,
                    ...target,
                    protocol: "MQTT",
                    host: "localhost",
                    port: 1883,
                    topic: "t",
                },
            })

            const common = await meterRepository.findConnectionConfigById(meter.id)
            await prismaTest.user.update({
                where: { id: user.id },
                data: { email: DEMO_RESIDENTIAL_EMAIL },
            })
            const demo = await meterRepository.findConnectionConfigById(meter.id)
            const { configs } = await meterRepository.findAllConnectionConfigs()

            expect(common?.demoAccount).toBe(false)
            expect(demo?.demoAccount).toBe(true)
            expect(configs.map((config) => config.demoAccount)).toEqual([true])
        },
    )
})
