import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { formatRange } from "@/modules/report/documents/alertsDocument.js"
import type { AlertEpisode, AlertsDocument } from "@/modules/report/report.types.js"
import { SECTION_GAP, drawCards, heading, type Card } from "@/modules/report/generators/blocks.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import {
    formatDuration,
    formatInstantDateTime,
    formatNumber,
} from "@/modules/report/generators/format.js"
import { drawCover, drawFrameOnContentPages } from "@/modules/report/generators/frame.js"
import {
    MARGIN,
    contentWidth,
    drawTable,
    emptyNote,
    openPdf,
} from "@/modules/report/generators/pdfLayout.js"

const NOTE =
    "O relatório mostra os disparos que começaram no período e já terminaram. Se um alerta ainda estava disparando na hora da emissão, ele só aparece em um relatório emitido depois do encerramento."

function alertCards(episodes: AlertEpisode[]): Card[] {
    const seconds = episodes.reduce((sum, episode) => sum + episode.durationSeconds, 0)
    const some = episodes.length > 0
    const peak = Math.max(...episodes.map((episode) => episode.maxPowerW))
    return [
        { label: "Disparos", value: String(episodes.length), note: null },
        {
            label: "Tempo total em disparo",
            value: some ? formatDuration(seconds) : "-",
            note: null,
        },
        {
            label: "Maior potência registrada (W)",
            value: some ? formatNumber(peak, 0) : "-",
            note: null,
        },
    ]
}

// Data numa linha e hora na outra, para a coluna caber sem cortar.
const twoLines = (instant: Date) => formatInstantDateTime(instant).replace(", ", "\n")

function episodeTable(doc: PDFKit.PDFDocument, episodes: AlertEpisode[]): void {
    const width = contentWidth(doc)
    const text = (header: string, share: number) => ({
        header,
        width: width * share,
        align: "left" as const,
        wrap: true,
    })
    const number = (header: string, share: number) => ({
        header,
        width: width * share,
        align: "right" as const,
    })
    drawTable(
        doc,
        [
            text("Alerta", 0.17),
            text("Faixa de referência", 0.18),
            text("Início", 0.12),
            text("Fim", 0.12),
            number("Duração", 0.11),
            number("Mín (W)", 0.1),
            number("Média (W)", 0.1),
            number("Máx (W)", 0.1),
        ],
        episodes.map((episode) => [
            episode.alertName,
            formatRange(episode),
            twoLines(episode.startedAt),
            twoLines(episode.endedAt),
            formatDuration(episode.durationSeconds),
            formatNumber(episode.minPowerW, 0),
            formatNumber(episode.avgPowerW, 0),
            formatNumber(episode.maxPowerW, 0),
        ]),
    )
}

/**
 * PDF do relatório de alertas: indicadores, a lista dos disparos com o lado
 * vigiado e o aviso sobre o disparo que ainda não terminou.
 *
 * @param data - Documento de alertas, com os disparos do período.
 * @returns O arquivo em bytes.
 */
export function generateAlertsPdf(data: AlertsDocument): Promise<Buffer> {
    const { doc, done } = openPdf()
    drawCover(doc, data)
    doc.addPage()

    drawCards(doc, alertCards(data.episodes))
    heading(doc, "Disparos no período", null, 40)
    if (data.episodes.length === 0) emptyNote(doc, "Nenhum alerta disparou no período.")
    else episodeTable(doc, data.episodes)

    doc.y += SECTION_GAP
    doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.muted)
    doc.text(NOTE, MARGIN, doc.y, { width: contentWidth(doc) })

    drawFrameOnContentPages(doc, data)
    doc.end()
    return done
}
