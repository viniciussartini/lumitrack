import { readFile, rename } from "node:fs/promises"
import path from "node:path"
import { z } from "zod"
import { logger } from "@/shared/logger.js"
import { deviceParamsSchema } from "@/simulation/paramsSchema.js"
import type { RestoredNetwork, SimulationStore } from "@/simulation/store.js"
import { DEFAULT_ANOMALY_STATE, type AnomalyState } from "@/simulation/types.js"

// Aumentar quando o formato mudar, e converter a versão anterior na leitura.
const STATE_VERSION = 1

const deviceSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    topic: z.string().min(1),
    poweredOn: z.boolean(),
    params: deviceParamsSchema,
    anomaly: z.object({
        active: z.boolean(),
        multiplier: z.number().positive(),
        endsAt: z.number().nullable(),
    }),
})

const stateSchema = z.object({
    version: z.literal(STATE_VERSION),
    networks: z.array(
        z.object({
            id: z.string().min(1),
            name: z.string().min(1),
            devices: z.array(deviceSchema),
        }),
    ),
})

export type StateFileResult =
    | { status: "loaded"; networks: RestoredNetwork[] }
    // Não havia arquivo, ou ele era inválido e foi preservado com outro nome.
    | { status: "absent" }
    // Não dá para ler nem tirar do caminho: gravar por cima poderia destruí-lo.
    | { status: "unreadable" }

/**
 * @param store Estado em execução.
 * @returns O conteúdo do arquivo de configuração, sem leituras nem contadores.
 */
export function serializeState(store: SimulationStore): string {
    const networks = store.snapshot().map(({ id, name, devices }) => ({
        id,
        name,
        devices: devices.map((device) => ({
            id: device.id,
            name: device.name,
            topic: device.topic,
            poweredOn: device.poweredOn,
            params: device.params,
            anomaly: device.anomaly,
        })),
    }))

    return JSON.stringify({ version: STATE_VERSION, networks })
}

function discardExpired(anomaly: AnomalyState, now: number): AnomalyState {
    const expired = anomaly.active && anomaly.endsAt !== null && anomaly.endsAt <= now
    return expired ? { ...DEFAULT_ANOMALY_STATE } : anomaly
}

function parseState(content: string, now: number): RestoredNetwork[] {
    const { networks } = stateSchema.parse(JSON.parse(content))

    return networks.map((network) => ({
        ...network,
        devices: network.devices.map((device) => ({
            ...device,
            anomaly: discardExpired(device.anomaly, now),
        })),
    }))
}

async function setAside(filePath: string, now: number, cause: unknown): Promise<StateFileResult> {
    const { dir, name, ext } = path.parse(filePath)
    const stamp = new Date(now).toISOString().replaceAll(":", "-")
    const preservedPath = path.join(dir, `${name}.invalid-${stamp}${ext}`)

    try {
        await rename(filePath, preservedPath)
    } catch (renameError) {
        logger.error(
            { err: renameError, cause },
            "[Configuração] Arquivo não pode ser lido nem renomeado. Nada será gravado.",
        )
        return { status: "unreadable" }
    }

    logger.error(
        { err: cause, preservedPath },
        "[Configuração] Arquivo inválido, preservado com outro nome.",
    )
    return { status: "absent" }
}

/**
 * Lê a configuração gravada. Nunca lança: arquivo ruim não impede o simulador
 * de subir.
 *
 * @param filePath Caminho do arquivo.
 * @param now Momento da leitura, para descartar anomalias já vencidas.
 * @returns As redes lidas, ou o motivo de não haver nenhuma.
 */
export async function readStateFile(filePath: string, now = Date.now()): Promise<StateFileResult> {
    try {
        const content = await readFile(filePath, "utf-8")
        return { status: "loaded", networks: parseState(content, now) }
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return { status: "absent" }
        return setAside(filePath, now, error)
    }
}
