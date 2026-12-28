import { writeFileAtomically } from "@/shared/atomicWrite.js"
import { logger } from "@/shared/logger.js"
import { bootstrapDemoDevices, startDemoDevices } from "@/simulation/demoBootstrap.js"
import type { SimulationEngine } from "@/simulation/simulationEngine.js"
import { readStateFile } from "@/simulation/stateFile.js"
import { StatePersistence, type PersistenceStatus } from "@/simulation/statePersistence.js"
import type { SimulationStore } from "@/simulation/store.js"

export interface Configuration {
    /** `true` quando as redes vieram do arquivo, mesmo que sejam nenhuma. */
    restored: boolean
    status(): PersistenceStatus
    /** Espera a gravação pendente. Chamar antes de encerrar o processo. */
    close(): Promise<void>
}

/**
 * Carrega a configuração gravada no store e passa a gravar as mudanças.
 *
 * @param store Store ainda vazio.
 * @param filePath Arquivo de configuração. Sem ele, o estado fica só em memória.
 * @returns A configuração aberta.
 */
export async function openConfiguration(
    store: SimulationStore,
    filePath: string | undefined,
): Promise<Configuration> {
    const inMemory = (status: PersistenceStatus): Configuration => ({
        restored: false,
        status: () => status,
        close: async () => {},
    })

    if (!filePath) return inMemory("disabled")

    const result = await readStateFile(filePath)
    if (result.status === "unreadable") return inMemory("failing")
    if (result.status === "loaded") store.restore(result.networks)

    const persistence = new StatePersistence(store, (content) =>
        writeFileAtomically(filePath, content),
    )
    persistence.start()

    return {
        restored: result.status === "loaded",
        status: () => persistence.status(),
        close: () => persistence.stop(),
    }
}

/**
 * Põe os dispositivos para publicar: os que estavam no ar, se a configuração
 * foi restaurada; senão, os de demonstração, se pedidos.
 *
 * @param store Store já carregado.
 * @param engine Motor que liga os dispositivos.
 * @param options O que decide de onde vêm os dispositivos.
 * @param options.restored Vem de `openConfiguration`.
 * @param options.demoBootstrap Cria a rede de demonstração.
 */
export function startDevices(
    store: SimulationStore,
    engine: SimulationEngine,
    options: { restored: boolean; demoBootstrap: boolean },
): void {
    if (options.restored) {
        const devices = store.snapshot().flatMap((network) => network.devices)
        const poweredOn = devices.filter((device) => device.poweredOn)
        for (const device of poweredOn) engine.powerOn(device.id)
        logger.info(
            `[Configuração] ${devices.length} device(s) restaurado(s), ${poweredOn.length} no ar.`,
        )
        return
    }

    if (!options.demoBootstrap) return

    const result = bootstrapDemoDevices(store)
    if (!result) return

    startDemoDevices(engine, result)
    logger.info(
        `[Bootstrap] Rede de demonstração criada com ${result.deviceIds.length} device(s) ligado(s).`,
    )
}
