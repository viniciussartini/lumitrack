import { ensurePlans, isScheduledOn, type Random } from "@/simulation/schedule/dayPlan.js"
import { generateSample, generateSumSample } from "@/simulation/signalGenerator.js"
import type { SimulationStore } from "@/simulation/store.js"
import type { Aggregate, ElectricalSample, VirtualDevice } from "@/simulation/types.js"

/**
 * Amostra de cada medidor por segundo. Quem publica e quem soma recebem a mesma
 * amostra do mesmo instante, para o total bater com as partes.
 */
export class LoadSampler {
    private readonly cache = new Map<string, { second: number; sample: ElectricalSample }>()

    /**
     * @param store Store da simulação.
     * @param random Fonte do sorteio dos acionamentos.
     */
    constructor(
        private readonly store: SimulationStore,
        private readonly random: Random = Math.random,
    ) {}

    /**
     * @param device Medidor, no ar ou não: a carga existe mesmo sem envio.
     * @param now Instante da amostra.
     * @returns A amostra do segundo de `now`.
     */
    sampleAt(device: VirtualDevice, now: number): ElectricalSample {
        const second = Math.floor(now / 1000)
        const cached = this.cache.get(device.id)
        if (cached?.second === second) return cached.sample

        const sample = device.aggregate
            ? this.sum(device, device.aggregate, now)
            : generateSample(device.params, device.anomaly, second, this.isLoadOn(device, now))
        this.cache.set(device.id, { second, sample })
        return sample
    }

    /**
     * @param deviceId Medidor removido.
     */
    forget(deviceId: string): void {
        this.cache.delete(deviceId)
    }

    private sum(device: VirtualDevice, aggregate: Aggregate, now: number): ElectricalSample {
        const parts = aggregate.sourceIds.flatMap((id) => {
            const source = this.store.getDevice(id)
            // Um total não entra em outro, o que também impede ciclo.
            return source && !source.aggregate ? [this.sampleAt(source, now)] : []
        })
        return generateSumSample(device.params, device.anomaly, parts, aggregate.baseLoadW)
    }

    // Anomalia liga a carga; depois vêm o acionamento manual e a programação.
    private isLoadOn(device: VirtualDevice, now: number): boolean {
        const plans = ensurePlans(device.schedule, device.dayPlans, now, this.random)
        if (plans !== device.dayPlans) this.store.setDayPlans(device.id, plans)

        if (device.anomaly.active) return true
        if (device.manualUntil !== null && now < device.manualUntil) return true
        return isScheduledOn(device.schedule, plans, now)
    }
}
