import { readFile, rename } from "node:fs/promises"
import path from "node:path"
import { z } from "zod"
import { logger } from "@/shared/logger.js"
import { deviceParamsSchema } from "@/simulation/paramsSchema.js"
import { scheduleSchema } from "@/simulation/schedule/scheduleSchema.js"
import { withDemoConfiguration } from "@/simulation/demoSchedules.js"
import type { RestoredNetwork, SimulationStore } from "@/simulation/store.js"
import { DEFAULT_ANOMALY_STATE, type AnomalyState } from "@/simulation/types.js"

// Aumentar quando o formato mudar, e converter a versão anterior na leitura.
const STATE_VERSION = 2

const activations = z.array(z.tuple([z.number(), z.number()]))

const deviceSchemaV1 = z.object({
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

const deviceSchema = deviceSchemaV1.extend({
    schedule: scheduleSchema,
    dayPlans: z.array(
        z.object({
            date: z.string(),
            rules: z.record(z.string(), activations),
            carried: activations,
        }),
    ),
    manualUntil: z.number().nullable(),
    aggregate: z
        .object({ baseLoadW: z.number().min(0), sourceIds: z.array(z.string()) })
        .nullable(),
})

const networksOf = <T extends z.ZodType>(device: T) =>
    z.array(z.object({ id: z.string().min(1), name: z.string().min(1), devices: z.array(device) }))

const stateSchema = z.discriminatedUnion("version", [
    z.object({ version: z.literal(1), networks: networksOf(deviceSchemaV1) }),
    z.object({ version: z.literal(STATE_VERSION), networks: networksOf(deviceSchema) }),
])

// A versão 1 não tinha programação: a demonstração recebe a inicial, e os
// demais medidores seguem sempre ligados.
function upgrade(state: z.infer<typeof stateSchema>): RestoredNetwork[] {
    if (state.version === STATE_VERSION) return state.networks

    const converted = new Map(
        withDemoConfiguration(state.networks.flatMap((network) => network.devices)).map(
            (device) => [device.id, { ...device, dayPlans: [], manualUntil: null }],
        ),
    )
    return state.networks.map((network) => ({
        ...network,
        devices: network.devices.map((device) => converted.get(device.id)!),
    }))
}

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
            schedule: device.schedule,
            dayPlans: device.dayPlans,
            manualUntil: device.manualUntil,
            aggregate: device.aggregate,
        })),
    }))

    return JSON.stringify({ version: STATE_VERSION, networks })
}

function discardExpired(anomaly: AnomalyState, now: number): AnomalyState {
    const expired = anomaly.active && anomaly.endsAt !== null && anomaly.endsAt <= now
    return expired ? { ...DEFAULT_ANOMALY_STATE } : anomaly
}

function parseState(content: string, now: number): RestoredNetwork[] {
    const networks = upgrade(stateSchema.parse(JSON.parse(content)))

    return networks.map((network) => ({
        ...network,
        devices: network.devices.map((device) => ({
            ...device,
            anomaly: discardExpired(device.anomaly, now),
            manualUntil:
                device.manualUntil !== null && device.manualUntil > now ? device.manualUntil : null,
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

    // Só o sufixo: o caminho vem do ambiente, que também guarda os segredos.
    logger.error(
        { err: cause, suffix: `.invalid-${stamp}` },
        "[Configuração] Arquivo inválido, preservado ao lado com o sufixo.",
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
