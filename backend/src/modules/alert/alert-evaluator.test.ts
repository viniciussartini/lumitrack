import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import { AlertEvaluator } from "@/modules/alert/alert-evaluator.js"
import { AlertRepository } from "@/modules/alert/alert.repository.js"
import { AlertService } from "@/modules/alert/alert.service.js"
import { AlertTriggerEventRepository } from "@/modules/alert/alert-trigger-event.repository.js"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { PropertyRepository } from "@/modules/property/property.repository.js"
import { PropertyService } from "@/modules/property/property.service.js"
import { DistributorRepository } from "@/modules/distributor/distributor.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { UserEventHub } from "@/shared/sse/user-event-hub.js"
import { NotificationStore } from "@/shared/notifications/notification-store.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"

const alertRepository = new AlertRepository(prismaTest)
const alertTriggerEventRepository = new AlertTriggerEventRepository(prismaTest)
const meterRepository = new MeterRepository(prismaTest)
const propertyRepository = new PropertyRepository(prismaTest)
const distributorRepository = new DistributorRepository(prismaTest)
const propertyService = new PropertyService(propertyRepository, distributorRepository)
const userRepository = new UserRepository(prismaTest)
const userService = new UserService(userRepository)

const meterTargetRepos = { meterRepository }

async function setupMeterAndAlert(
    overrides: {
        referencePowerKw?: number
        tolerancePercent?: number
        enabled?: boolean
        onlyAbove?: boolean
    } = {},
) {
    const user = await userService.createUser({
        email: "joao@example.com",
        password: "SenhaForte@12345",
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })
    const distributor = await createTestDistributor(prismaTest)
    const property = await propertyService.create(user.id, {
        name: "Casa",
        distributorId: distributor.id,
        electricalSystem: "TRIPHASIC",
    })
    const meter = await prismaTest.meter.create({
        data: {
            name: "Medidor",
            targetType: "PROPERTY",
            propertyId: property.id,
            protocol: "MQTT",
            host: "localhost",
            port: 1883,
            topic: "t",
        },
    })
    const alert = await prismaTest.alert.create({
        data: {
            userId: user.id,
            meterId: meter.id,
            name: "Pico de potência",
            referencePowerKw: overrides.referencePowerKw ?? 10,
            tolerancePercent: overrides.tolerancePercent ?? 2,
            enabled: overrides.enabled ?? true,
            onlyAbove: overrides.onlyAbove ?? false,
        },
    })
    return { user, property, meter, alert }
}

function buildEvaluator() {
    const userEventHub = new UserEventHub()
    const notificationStore = new NotificationStore()
    const evaluator = new AlertEvaluator(
        alertRepository,
        alertTriggerEventRepository,
        meterTargetRepos,
        userEventHub,
        notificationStore,
    )
    return { evaluator, userEventHub, notificationStore }
}

beforeEach(async () => {
    await cleanDatabase()
})
afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("AlertEvaluator", () => {
    describe("loadCache", () => {
        it("carrega os alertas habilitados agrupados por meterId", async () => {
            const { user, meter } = await setupMeterAndAlert()
            const { evaluator, userEventHub } = buildEvaluator()
            const events: Array<{ event: string; payload: unknown }> = []
            userEventHub.addListener(user.id, (event, payload) => events.push({ event, payload }))

            await evaluator.loadCache()

            // 10kW ± 2% → faixa [9800, 10200]W. 3 amostras fora abrem o episódio.
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())

            expect(events.some((e) => e.event === "alert-firing")).toBe(true)
        })

        it("não avalia alertas desabilitados", async () => {
            const { meter } = await setupMeterAndAlert({ enabled: false })
            const { evaluator } = buildEvaluator()

            await evaluator.loadCache()
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())

            const alertRow = await prismaTest.alert.findFirstOrThrow()
            expect(evaluator.isFiring(alertRow.id)).toBe(false)
        })
    })

    describe("histerese — abertura de episódio", () => {
        it("não abre episódio com menos de 3 amostras consecutivas fora da faixa", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())

            expect(evaluator.isFiring(alert.id)).toBe(false)
        })

        it("abre episódio na 3ª amostra consecutiva fora da faixa e emite alert-firing start", async () => {
            const { user, meter, alert } = await setupMeterAndAlert()
            const { evaluator, userEventHub } = buildEvaluator()
            await evaluator.loadCache()

            const events: Array<{ event: string; payload: unknown }> = []
            userEventHub.addListener(user.id, (event, payload) => events.push({ event, payload }))

            const at = new Date("2026-01-01T10:00:00Z")
            await evaluator.evaluate(meter.id, 15000, at)
            await evaluator.evaluate(meter.id, 15000, at)
            await evaluator.evaluate(meter.id, 15000, at)

            expect(evaluator.isFiring(alert.id)).toBe(true)
            expect(events).toHaveLength(1)
            expect(events[0]).toEqual({
                event: "alert-firing",
                payload: {
                    type: "start",
                    alertId: alert.id,
                    alertName: "Pico de potência",
                    meterId: meter.id,
                    startedAt: at,
                },
            })
        })

        it("amostra dentro da faixa reseta a contagem de amostras fora", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 10000, new Date()) // dentro da faixa — reseta
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())

            expect(evaluator.isFiring(alert.id)).toBe(false)
        })
    })

    describe("histerese — fechamento de episódio", () => {
        it("não fecha episódio com menos de 5 amostras consecutivas dentro da faixa", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            for (let i = 0; i < 4; i++) await evaluator.evaluate(meter.id, 10000, new Date())

            expect(evaluator.isFiring(alert.id)).toBe(true)
        })

        it("fecha o episódio na 5ª amostra consecutiva dentro da faixa: persiste evento, emite end e notificação", async () => {
            const { user, meter, alert } = await setupMeterAndAlert()
            const { evaluator, userEventHub, notificationStore } = buildEvaluator()
            await evaluator.loadCache()

            const events: Array<{ event: string; payload: unknown }> = []
            userEventHub.addListener(user.id, (event, payload) => events.push({ event, payload }))

            // As 3 amostras que ABREM o episódio (a 3ª confirma e inicializa
            // min/max/soma) — amostras anteriores à confirmação não entram
            // na estatística, só a partir do momento em que o episódio é
            // confirmado.
            const startedAt = new Date("2026-01-01T10:00:00Z")
            await evaluator.evaluate(meter.id, 15000, startedAt)
            await evaluator.evaluate(meter.id, 15000, startedAt)
            await evaluator.evaluate(meter.id, 15000, startedAt) // confirma: min=max=soma=15000, count=1

            const endedAt = new Date("2026-01-01T10:00:10Z")
            for (let i = 0; i < 4; i++) await evaluator.evaluate(meter.id, 10000, endedAt)
            await evaluator.evaluate(meter.id, 10000, endedAt) // 5ª amostra dentro — fecha

            expect(evaluator.isFiring(alert.id)).toBe(false)

            const persisted = await prismaTest.alertTriggerEvent.findFirstOrThrow({
                where: { alertId: alert.id },
            })
            expect(persisted.startedAt).toEqual(startedAt)
            expect(persisted.endedAt).toEqual(endedAt)
            expect(persisted.durationSeconds).toBe(10)
            expect(persisted.minPowerW).toBe(10000)
            expect(persisted.maxPowerW).toBe(15000)
            expect(persisted.sampleCount).toBe(6) // 1 (confirmação) + 5 (fechamento)
            expect(persisted.avgPowerW).toBeCloseTo((15000 + 10000 * 5) / 6, 6)

            const endEvent = events.find(
                (e) => e.event === "alert-firing" && (e.payload as { type: string }).type === "end",
            )
            expect(endEvent).toBeDefined()

            const notificationEvent = events.find((e) => e.event === "notification")
            expect(notificationEvent).toBeDefined()
            const notification = notificationEvent!.payload as {
                alertName: string
                targetPath: string
                message: string
            }
            expect(notification.alertName).toBe("Pico de potência")
            expect(notification.targetPath).toBe(
                `/propriedades/${(await prismaTest.property.findFirstOrThrow()).id}`,
            )
            expect(notification.message).toContain("Pico de potência")

            expect(notificationStore.findAllByUser(user.id)).toHaveLength(1)
        })

        it("pode reabrir um novo episódio depois de fechar o anterior", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            for (let i = 0; i < 5; i++) await evaluator.evaluate(meter.id, 10000, new Date())
            expect(evaluator.isFiring(alert.id)).toBe(false)

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            expect(evaluator.isFiring(alert.id)).toBe(true)
        })
    })

    describe("alerta só acima da faixa", () => {
        async function start(onlyAbove: boolean) {
            const setup = await setupMeterAndAlert({ onlyAbove })
            const built = buildEvaluator()
            await built.evaluator.loadCache()
            const feed = async (powerW: number, times: number) => {
                for (let i = 0; i < times; i++) {
                    await built.evaluator.evaluate(setup.meter.id, powerW, new Date())
                }
            }
            return { ...setup, ...built, feed }
        }

        it("não abre episódio com o medidor em 0 W", async () => {
            const { alert, evaluator, feed } = await start(true)

            await feed(0, 10)

            expect(evaluator.isFiring(alert.id)).toBe(false)
        })

        it("abre episódio com a potência acima do limite", async () => {
            const { alert, evaluator, feed } = await start(true)

            await feed(10201, 3)

            expect(evaluator.isFiring(alert.id)).toBe(true)
        })

        it("fecha o episódio quando a potência cai para qualquer valor abaixo do limite", async () => {
            const { alert, evaluator, feed } = await start(true)
            await feed(15000, 3)

            await feed(0, 5)

            expect(evaluator.isFiring(alert.id)).toBe(false)
            expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
        })

        it.each([false, true])(
            "encerra e grava o episódio quando o lado vigiado muda (só acima antes: %s)",
            async (before) => {
                const { alert, meter, evaluator, feed } = await start(before)
                await feed(15000, 3)

                await prismaTest.alert.update({
                    where: { id: alert.id },
                    data: { onlyAbove: !before },
                })
                await evaluator.invalidateMeter(meter.id)

                expect(evaluator.isFiring(alert.id)).toBe(false)
                expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
            },
        )

        it("recomeça a contagem quando o lado vigiado muda antes de abrir", async () => {
            const { alert, meter, evaluator, feed } = await start(false)
            await feed(15000, 2)

            await prismaTest.alert.update({ where: { id: alert.id }, data: { onlyAbove: true } })
            await evaluator.invalidateMeter(meter.id)
            await feed(15000, 1)

            expect(evaluator.isFiring(alert.id)).toBe(false)
        })

        it("mantém o episódio aberto quando só o nome do alerta muda", async () => {
            const { alert, meter, evaluator, feed } = await start(true)
            await feed(15000, 3)

            await prismaTest.alert.update({ where: { id: alert.id }, data: { name: "Outro" } })
            await evaluator.invalidateMeter(meter.id)

            expect(evaluator.isFiring(alert.id)).toBe(true)
        })
    })

    describe("invalidateMeter", () => {
        it("encerra o episódio imediatamente quando o alerta é desabilitado durante o disparo", async () => {
            const { user, meter, alert } = await setupMeterAndAlert()
            const { evaluator, userEventHub } = buildEvaluator()
            await evaluator.loadCache()

            const events: Array<{ event: string }> = []
            userEventHub.addListener(user.id, (event) => events.push({ event }))

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            expect(evaluator.isFiring(alert.id)).toBe(true)

            await prismaTest.alert.update({ where: { id: alert.id }, data: { enabled: false } })
            await evaluator.invalidateMeter(meter.id)

            expect(evaluator.isFiring(alert.id)).toBe(false)
            const persisted = await prismaTest.alertTriggerEvent.findFirst({
                where: { alertId: alert.id },
            })
            expect(persisted).not.toBeNull()
            expect(events.filter((e) => e.event === "notification")).toHaveLength(1)
        })

        it("não avalia mais amostras do medidor após o alerta ser excluído", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            await prismaTest.alert.delete({ where: { id: alert.id } })
            await evaluator.invalidateMeter(meter.id)

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            expect(evaluator.isFiring(alert.id)).toBe(false)
        })
    })

    describe("concorrência e falhas no fechamento", () => {
        async function openAndAlmostClose() {
            const setup = await setupMeterAndAlert()
            const built = buildEvaluator()
            await built.evaluator.loadCache()
            for (const powerW of [15000, 15000, 15000, 10000, 10000, 10000, 10000]) {
                await built.evaluator.evaluate(setup.meter.id, powerW, new Date())
            }
            return { ...setup, ...built }
        }

        it("grava um só evento quando amostras chegam enquanto o episódio fecha", async () => {
            const { user, meter, evaluator, notificationStore } = await openAndAlmostClose()

            await Promise.all([
                evaluator.evaluate(meter.id, 10000, new Date()),
                evaluator.evaluate(meter.id, 10000, new Date()),
            ])

            expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
            expect(notificationStore.findAllByUser(user.id)).toHaveLength(1)
        })

        it("grava um só evento quando o alerta é desabilitado enquanto o episódio fecha", async () => {
            const { meter, alert, evaluator } = await openAndAlmostClose()

            const closing = evaluator.evaluate(meter.id, 10000, new Date())
            await prismaTest.alert.update({ where: { id: alert.id }, data: { enabled: false } })
            await Promise.all([closing, evaluator.invalidateMeter(meter.id)])

            expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
        })

        it("tenta gravar de novo na amostra seguinte quando a gravação falha", async () => {
            const { meter, evaluator } = await openAndAlmostClose()
            const create = vi
                .spyOn(alertTriggerEventRepository, "create")
                .mockRejectedValueOnce(new Error("banco fora"))

            await evaluator.evaluate(meter.id, 10000, new Date())
            await evaluator.evaluate(meter.id, 10000, new Date())

            expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
            create.mockRestore()
        })

        it("não regrava o evento quando só a notificação falha", async () => {
            const { meter, alert, evaluator } = await openAndAlmostClose()
            const resolve = vi
                .spyOn(meterRepository, "findByIdWithTarget")
                .mockRejectedValueOnce(new Error("banco fora"))

            await evaluator.evaluate(meter.id, 10000, new Date())
            await evaluator.evaluate(meter.id, 10000, new Date())

            expect(await prismaTest.alertTriggerEvent.count()).toBe(1)
            expect(evaluator.isFiring(alert.id)).toBe(false)
            resolve.mockRestore()
        })

        it("descarta a contagem de um alerta desabilitado que ainda não disparava", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()
            await evaluator.evaluate(meter.id, 15000, new Date())
            await evaluator.evaluate(meter.id, 15000, new Date())

            for (const enabled of [false, true]) {
                await prismaTest.alert.update({ where: { id: alert.id }, data: { enabled } })
                await evaluator.invalidateMeter(meter.id)
            }
            await evaluator.evaluate(meter.id, 15000, new Date())

            expect(evaluator.isFiring(alert.id)).toBe(false)
        })
    })

    describe("exclusão do alerta em disparo", () => {
        it("conclui sem erro e tira o alerta dos que estão disparando", async () => {
            const { user, meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()
            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            const service = new AlertService(alertRepository, meterTargetRepos, evaluator)

            await service.delete(alert.id, user.id)

            expect(evaluator.getFiringByUser(user.id)).toEqual([])
        })
    })

    describe("getFiringByUser", () => {
        it("retorna apenas os alertas do próprio usuário em disparo", async () => {
            const { user: userA, meter: meterA, alert: alertA } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            for (let i = 0; i < 3; i++) await evaluator.evaluate(meterA.id, 15000, new Date())

            const firingA = evaluator.getFiringByUser(userA.id)
            expect(firingA).toHaveLength(1)
            expect(firingA[0]!.alertId).toBe(alertA.id)

            expect(evaluator.getFiringByUser("outro-usuario-qualquer")).toEqual([])
        })
    })

    describe("múltiplos alertas no mesmo medidor", () => {
        it("avalia cada alerta de forma independente", async () => {
            const { user, meter } = await setupMeterAndAlert({
                referencePowerKw: 10,
                tolerancePercent: 2,
            })
            const secondAlert = await prismaTest.alert.create({
                data: {
                    userId: user.id,
                    meterId: meter.id,
                    name: "Alerta 2",
                    referencePowerKw: 20,
                    tolerancePercent: 5,
                    enabled: true,
                },
            })
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()

            // 15000W está fora da faixa do primeiro alerta (9800-10200) mas
            // dentro da faixa do segundo (19000-21000)? Não — 15000 também
            // está fora da faixa do segundo. Usamos 20000W (dentro do 2º).
            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 20000, new Date())

            const firstAlertId = (
                await prismaTest.alert.findFirstOrThrow({ where: { name: "Pico de potência" } })
            ).id
            expect(evaluator.isFiring(firstAlertId)).toBe(true) // 20000 fora de [9800,10200]
            expect(evaluator.isFiring(secondAlert.id)).toBe(false) // 20000 dentro de [19000,21000]
        })
    })

    describe("forgetMeter", () => {
        it("descarta o episódio de um medidor excluído sem tentar persistir", async () => {
            const { meter, alert } = await setupMeterAndAlert()
            const { evaluator } = buildEvaluator()
            await evaluator.loadCache()
            for (let i = 0; i < 3; i++) await evaluator.evaluate(meter.id, 15000, new Date())
            await prismaTest.meter.delete({ where: { id: meter.id } })

            evaluator.forgetMeter(meter.id)

            expect(evaluator.isFiring(alert.id)).toBe(false)
            expect(await prismaTest.alertTriggerEvent.count()).toBe(0)
        })
    })
})
