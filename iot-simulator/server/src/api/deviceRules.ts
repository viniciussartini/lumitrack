import { UnprocessableError } from "@/shared/errors.js"
import type { SimulationStore } from "@/simulation/store.js"
import type { Aggregate, VirtualDevice } from "@/simulation/types.js"

/**
 * Um medidor que soma outros não tem carga própria para programar ou acionar.
 *
 * @param device Medidor alvo da operação.
 * @throws UnprocessableError quando ele é um medidor de soma.
 */
export function assertOwnLoad(device: VirtualDevice): void {
    if (device.aggregate) {
        throw new UnprocessableError("Um medidor que soma outros não tem carga própria.")
    }
}

/**
 * A soma tem um nível só: um total não soma a si mesmo nem a outro total, e
 * quem já entra em uma soma não vira um.
 *
 * @param store Store da simulação.
 * @param device Medidor que passará a somar.
 * @param aggregate Soma pedida.
 * @throws UnprocessableError quando a soma pedida quebra a regra.
 */
export function assertValidAggregate(
    store: SimulationStore,
    device: VirtualDevice,
    aggregate: Aggregate,
): void {
    const isSummed = store
        .listNetworks()
        .some((network) =>
            [...network.devices.values()].some((other) =>
                other.aggregate?.sourceIds.includes(device.id),
            ),
        )
    if (isSummed) {
        throw new UnprocessableError("Este medidor já entra na soma de outro.")
    }

    const invalid = aggregate.sourceIds.some((id) => {
        const source = store.getDevice(id)
        return !source || id === device.id || source.aggregate !== null
    })
    if (invalid) {
        throw new UnprocessableError("Só entram na soma medidores existentes que não somam outros.")
    }
}
