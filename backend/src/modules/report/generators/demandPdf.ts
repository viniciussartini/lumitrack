import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { DEMAND_OVERAGE_TOLERANCE } from "@/shared/tariff/tariff.service.js"
import type { DemandDocument } from "@/modules/report/report.types.js"
import type { DemandRow } from "@/modules/report/report.types.js"
import { demandSummary } from "@/modules/report/groupASummaries.js"
import { isInProgress } from "@/modules/report/summaries.js"
import { SECTION_GAP, drawCards, heading, type Card } from "@/modules/report/generators/blocks.js"
import { DEMAND_BAR_HEIGHT, drawDemandBar } from "@/modules/report/generators/demandBar.js"
import { drawDemandNotice } from "@/modules/report/generators/demandNotice.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatInstantDateTime, formatNumber } from "@/modules/report/generators/format.js"
import { drawCover, drawFrameOnContentPages } from "@/modules/report/generators/frame.js"
import {
    MARGIN,
    contentWidth,
    drawTable,
    emptyNote,
    openPdf,
} from "@/modules/report/generators/pdfLayout.js"

export const DEMAND_NOTES = [
    "A demanda medida é a maior potência média em um intervalo de 15 minutos no mês, calculada para cada posto.",
    `A cobrança por ultrapassagem só se aplica quando a medida excede a contratada em mais de ${formatNumber((DEMAND_OVERAGE_TOLERANCE - 1) * 100, 0)}% (REN ANEEL 1.000/2021, art. 301).`,
    "O traço (-) indica que o mês não teve nenhum intervalo de 15 minutos com medição completa.",
]

const measured = (rows: DemandRow[]) =>
    rows.flatMap((row) => (row.measuredKw === null ? [] : [{ ...row, measuredKw: row.measuredKw }]))

const kw = (value: number) => `${formatNumber(value)} kW`

// Três indicadores; sem nenhuma medição, os três ficam ausentes.
function demandCards(rows: DemandRow[]): Card[] {
    const values = measured(rows)
    const over = values.filter((row) => row.measuredKw > row.contractedKw)
    const excess = Math.max(0, ...over.map((row) => row.measuredKw - row.contractedKw))
    // O posto com menos folga é o que manda.
    const margin = Math.min(
        ...values.map((row) => row.contractedKw * DEMAND_OVERAGE_TOLERANCE - row.measuredKw),
    )
    // Sem saber se algum posto passou, os cartões não afirmam que nenhum passou.
    const known = demandSummary(rows).situation !== "UNMEASURED"
    return [
        {
            label: "Postos acima da contratada",
            value: known ? String(over.length) : "-",
            note: null,
        },
        { label: "Excesso sobre a contratada", value: known ? kw(excess) : "-", note: null },
        {
            label:
                margin < 0 ? "Acima do limite de tolerância" : "Folga até o limite de tolerância",
            value: known ? kw(Math.abs(margin)) : "-",
            note: null,
        },
    ]
}

const dateTime = (instant: Date) => formatInstantDateTime(instant).replace(", ", " às ")

/**
 * @param rows - Demanda por posto.
 * @returns A frase do pico do mês, ou `null` sem medição.
 */
export function peakSentence(rows: DemandRow[]): string | null {
    const values = measured(rows)
    if (values.length === 0) return null
    const peak = values.reduce((top, row) => (row.measuredKw > top.measuredKw ? row : top))
    const when = peak.peakAt ? `, em ${dateTime(peak.peakAt)}` : ""
    return `O pico do mês foi de ${kw(peak.measuredKw)}${when}.`
}

// As mesmas três situações do aviso, por posto.
function situation(row: DemandRow): string {
    if (row.measuredKw === null) return "-"
    if (row.measuredKw <= row.contractedKw) return "Dentro do contratado"
    return row.measuredKw > DEMAND_OVERAGE_TOLERANCE * row.contractedKw
        ? "Acima da tolerância"
        : "Dentro da tolerância"
}

function drawDemandTable(doc: PDFKit.PDFDocument, rows: DemandRow[]): void {
    const width = contentWidth(doc)
    drawTable(
        doc,
        [
            { header: "Posto tarifário", width: width * 0.15, align: "left" },
            { header: "Contratada (kW)", width: width * 0.16, align: "right" },
            { header: "Medida (kW)", width: width * 0.13, align: "right" },
            { header: "Utilizado (%)", width: width * 0.13, align: "right" },
            { header: "Situação", width: width * 0.21, align: "left" },
            { header: "Data e hora do pico", width: width * 0.22, align: "left" },
        ],
        rows.map((row) => [
            row.postLabel,
            formatNumber(row.contractedKw),
            row.measuredKw === null ? "-" : formatNumber(row.measuredKw),
            row.measuredKw === null || row.contractedKw <= 0
                ? "-"
                : formatNumber((row.measuredKw / row.contractedKw) * 100),
            situation(row),
            row.peakAt ? dateTime(row.peakAt) : "-",
        ]),
    )
}

function drawNotes(doc: PDFKit.PDFDocument): void {
    doc.y += SECTION_GAP
    for (const note of DEMAND_NOTES) {
        doc.font(FONTS.regular).fontSize(10).fillColor(REPORT_COLORS.muted)
        doc.text(note, MARGIN, doc.y, { width: contentWidth(doc) })
        doc.y += 3
    }
}

/**
 * PDF do relatório de demanda: indicadores, aviso de ultrapassagem, a demanda
 * de cada posto em barra e em tabela, e as notas de leitura.
 *
 * @param data - Documento de demanda, com as linhas por posto.
 * @returns O arquivo em bytes.
 */
export function generateDemandPdf(data: DemandDocument): Promise<Buffer> {
    const { doc, done } = openPdf()
    drawCover(doc, data)
    doc.addPage()

    const rows = data.demand
    if (rows.length === 0) {
        emptyNote(doc, "Nenhuma demanda contratada cadastrada.")
    } else {
        drawCards(doc, demandCards(rows))
        drawDemandNotice(doc, demandSummary(rows, isInProgress(data)))
        heading(doc, "Demanda contratada e medida", peakSentence(rows), DEMAND_BAR_HEIGHT)
        for (const row of rows) {
            if (rows.length > 1) {
                doc.font(FONTS.bold).fontSize(10).fillColor(REPORT_COLORS.accent)
                doc.text(row.postLabel, MARGIN, doc.y + 4)
            }
            drawDemandBar(doc, row, { x: MARGIN, width: contentWidth(doc) })
        }
        doc.y += 4
        drawDemandTable(doc, rows)
        drawNotes(doc)
    }

    drawFrameOnContentPages(doc, data)
    doc.end()
    return done
}
