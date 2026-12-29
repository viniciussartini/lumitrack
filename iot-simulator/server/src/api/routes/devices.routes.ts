import { Router } from "express"
import { NotFoundError } from "@/shared/errors.js"
import type { SimulationStore } from "@/simulation/store.js"
import type { SimulationEngine } from "@/simulation/simulationEngine.js"
import { assertFreeTopic, assertOwnLoad, assertValidAggregate } from "@/api/deviceRules.js"
import {
    aggregateSchema,
    anomalySchema,
    loadSchema,
    powerSchema,
    updateDeviceSchema,
} from "@/api/schemas.js"
import { scheduleSchema } from "@/simulation/schedule/scheduleSchema.js"

function found<T>(device: T | undefined): T {
    if (!device) throw new NotFoundError("Dispositivo não encontrado")
    return device
}

// Programação, acionamento e soma: o que decide quando e quanto a carga consome.
function loadRoutes(router: Router, store: SimulationStore, engine: SimulationEngine): void {
    router.put("/:id/schedule", (req, res) => {
        const schedule = scheduleSchema.parse(req.body)
        assertOwnLoad(found(store.getDevice(req.params.id!)))

        res.json(engine.setSchedule(req.params.id!, schedule))
    })

    router.post("/:id/load", (req, res) => {
        const { durationMinutes } = loadSchema.parse(req.body)
        assertOwnLoad(found(store.getDevice(req.params.id!)))

        res.json(engine.activateLoad(req.params.id!, durationMinutes))
    })

    router.delete("/:id/load", (req, res) => {
        res.json(found(engine.deactivateLoad(req.params.id!)))
    })

    router.put("/:id/aggregate", (req, res) => {
        const aggregate = aggregateSchema.parse(req.body)
        const device = found(store.getDevice(req.params.id!))
        assertValidAggregate(store, device, aggregate)

        res.json(engine.setAggregate(device.id, aggregate))
    })

    router.delete("/:id/aggregate", (req, res) => {
        res.json(found(engine.setAggregate(req.params.id!, null)))
    })
}

export function devicesRoutes(store: SimulationStore, engine: SimulationEngine): Router {
    const router = Router()

    router.patch("/:id", (req, res) => {
        const patch = updateDeviceSchema.parse(req.body)
        if (patch.topic !== undefined) assertFreeTopic(store, patch.topic, req.params.id)
        const device = store.updateDevice(req.params.id!, patch)
        if (!device) throw new NotFoundError("Dispositivo não encontrado")

        res.json(device)
    })

    router.delete("/:id", (req, res) => {
        engine.removeDevice(req.params.id!)
        const deleted = store.deleteDevice(req.params.id!)
        if (!deleted) throw new NotFoundError("Dispositivo não encontrado")

        res.status(204).end()
    })

    router.post("/:id/power", (req, res) => {
        const { on } = powerSchema.parse(req.body)
        const device = on ? engine.powerOn(req.params.id!) : engine.powerOff(req.params.id!)
        if (!device) throw new NotFoundError("Dispositivo não encontrado")

        res.json(device)
    })

    router.post("/:id/anomaly", (req, res) => {
        const { multiplier, durationSeconds } = anomalySchema.parse(req.body ?? {})
        const device = engine.triggerAnomaly(req.params.id!, multiplier, durationSeconds)
        if (!device) throw new NotFoundError("Dispositivo não encontrado")

        res.json(device)
    })

    router.delete("/:id/anomaly", (req, res) => {
        const device = engine.clearAnomaly(req.params.id!)
        if (!device) throw new NotFoundError("Dispositivo não encontrado")

        res.json(device)
    })

    loadRoutes(router, store, engine)

    return router
}
