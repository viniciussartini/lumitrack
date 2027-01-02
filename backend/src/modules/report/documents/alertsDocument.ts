import type { ReportBase, ReportDocument } from "@/modules/report/report.types.js"
import {
    formatDuration,
    formatInstantDateTime,
    formatNumber,
} from "@/modules/report/generators/format.js"

/** Um episódio de disparo de alerta, já com os dados do alerta que o originou. */
export interface AlertEpisode {
    alertName: string
    referencePowerKw: number
    tolerancePercent: number
    onlyAbove: boolean
    startedAt: Date
    endedAt: Date
    durationSeconds: number
    minPowerW: number
    avgPowerW: number
    maxPowerW: number
}

/**
 * A faixa de referência do alerta, já com o lado vigiado: com o alerta só
 * acima, a margem vale apenas para cima.
 *
 * @param episode - Disparo.
 * @returns O texto da faixa.
 */
export function formatRange(episode: AlertEpisode): string {
    const { referencePowerKw, tolerancePercent, onlyAbove } = episode
    const reference = `${formatNumber(referencePowerKw, 2)} kW`
    const tolerance = `${formatNumber(tolerancePercent, 1)}%`
    return onlyAbove ? `${reference} + ${tolerance} (só acima)` : `${reference} ± ${tolerance}`
}

/** O documento de alertas leva também os disparos crus, que o PDF desenha. */
export interface AlertsDocument extends ReportDocument {
    episodes: AlertEpisode[]
}

/**
 * Relatório de alertas: resumo do período e uma linha por episódio de disparo.
 *
 * @param base - Cabeçalho comum do relatório.
 * @param episodes - Episódios iniciados no período, do mais antigo ao mais recente.
 * @returns O documento, ainda independente do formato de saída.
 */
export function buildAlertsDocument(base: ReportBase, episodes: AlertEpisode[]): AlertsDocument {
    const totalSeconds = episodes.reduce((sum, episode) => sum + episode.durationSeconds, 0)
    const peakW = episodes.reduce<number | null>(
        (best, episode) => (best === null || episode.maxPowerW > best ? episode.maxPowerW : best),
        null,
    )

    return {
        ...base,
        episodes,
        summary: [
            { label: "Episódios de disparo", value: episodes.length },
            {
                label: "Tempo total em disparo",
                value: episodes.length === 0 ? null : formatDuration(totalSeconds),
            },
            { label: "Maior potência registrada (W)", value: { value: peakW, digits: 0 } },
        ],
        tables: [
            {
                title: "Episódios de disparo",
                columns: [
                    { header: "Alerta", align: "left" },
                    { header: "Faixa de referência", align: "left" },
                    { header: "Início", align: "left" },
                    { header: "Fim", align: "left" },
                    { header: "Duração", align: "right" },
                    { header: "Mín (W)", align: "right" },
                    { header: "Média (W)", align: "right" },
                    { header: "Máx (W)", align: "right" },
                ],
                rows: episodes.map((episode) => [
                    episode.alertName,
                    formatRange(episode),
                    formatInstantDateTime(episode.startedAt),
                    formatInstantDateTime(episode.endedAt),
                    formatDuration(episode.durationSeconds),
                    { value: episode.minPowerW, digits: 0 },
                    { value: episode.avgPowerW, digits: 0 },
                    { value: episode.maxPowerW, digits: 0 },
                ]),
                emptyNote: "Nenhum episódio de disparo no período.",
            },
        ],
        notes: [
            "Inclui os episódios que começaram no período e já terminaram; um disparo em andamento na hora da emissão aparece só depois de encerrado.",
        ],
    }
}
