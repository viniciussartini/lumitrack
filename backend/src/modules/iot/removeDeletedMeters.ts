import { logger } from "@/shared/logger/logger.js"

const log = logger.child({ module: "removeDeletedMeters" })

/** Peças do worker IoT que guardam estado por medidor. */
export interface MeterCleanupDeps {
    manager: { monitoredIds(): string[]; stop(meterId: string): Promise<void> }
    processor: { bufferedMeterIds(): string[]; forget(meterId: string): void }
    meterRepository: { findExistingIds(ids: string[]): Promise<string[]> }
    alertEvaluator: { forgetMeter(meterId: string): void }
}

/**
 * Encerra a conexão e descarta o estado em memória dos medidores que já não
 * existem no banco. A exclusão em cascata apaga o medidor sem passar pelo
 * módulo `meter`, por isso a conferência parte do que o worker monitora.
 *
 * @param deps - Peças do worker e a consulta de medidores existentes.
 * @returns Os ids dos medidores descartados.
 */
export async function removeDeletedMeters(deps: MeterCleanupDeps): Promise<string[]> {
    const { manager, processor, meterRepository, alertEvaluator } = deps
    const inMemory = [...new Set([...manager.monitoredIds(), ...processor.bufferedMeterIds()])]
    if (inMemory.length === 0) return []

    const existing = new Set(await meterRepository.findExistingIds(inMemory))
    const removed = inMemory.filter((id) => !existing.has(id))

    for (const meterId of removed) {
        // A conexão cai antes do descarte, para não reabastecer o buffer.
        try {
            await manager.stop(meterId)
        } catch (err) {
            // A falha de um não pode deixar os demais conectados.
            log.error({ meterId, err }, "Falha ao encerrar a conexão do medidor excluído")
        }
        processor.forget(meterId)
        alertEvaluator.forgetMeter(meterId)
    }

    return removed
}
