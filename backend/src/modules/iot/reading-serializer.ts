import type { MeterReadingSample } from "@/modules/iot/iot-worker/IoTDataProcessor.js"

const UNBALANCE_DECIMALS = 2

function roundUnbalance(value: number): number {
    const factor = 10 ** UNBALANCE_DECIMALS
    return Math.round(value * factor) / factor
}

function toCompact(sample: MeterReadingSample): object {
    const { meterId, voltage, current, powerW, receivedAt } = sample
    return { meterId, voltage, current, powerW, receivedAt }
}

function toDetailed(sample: MeterReadingSample): object {
    if (sample.voltageUnbalance === undefined) return sample
    return { ...sample, voltageUnbalance: roundUnbalance(sample.voltageUnbalance) }
}

export type ReadingSerializer = (sample: MeterReadingSample, detailed: boolean) => string

/**
 * Serializador do evento `reading`, compartilhado entre todas as conexões: a
 * mesma amostra chega como o mesmo objeto a todo listener, então cada forma é
 * serializada uma vez só, e as entradas saem da memória junto com a amostra.
 *
 * @returns Função que devolve o JSON compacto (o que as telas mostram de
 * qualquer medidor) ou o detalhado (todas as grandezas).
 */
export function createReadingSerializer(): ReadingSerializer {
    const compact = new WeakMap<MeterReadingSample, string>()
    const detailedCache = new WeakMap<MeterReadingSample, string>()

    return (sample, detailed) => {
        const cache = detailed ? detailedCache : compact
        let payload = cache.get(sample)
        if (payload === undefined) {
            payload = JSON.stringify(detailed ? toDetailed(sample) : toCompact(sample))
            cache.set(sample, payload)
        }
        return payload
    }
}
