import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { DEMAND_OVERAGE_TOLERANCE } from "@/shared/tariff/tariff.service.js"
import type { DemandRow, GroupAMonthly, ReportData } from "@/modules/report/report.types.js"
import { peakPriceSummary } from "@/modules/report/groupASummaries.js"
import { SECTION_GAP, heading } from "@/modules/report/generators/blocks.js"
import { drawLegend } from "@/modules/report/generators/charts.js"
import { drawChildren } from "@/modules/report/generators/consumptionBody.js"
import { DEMAND_BAR_HEIGHT, drawDemandBar } from "@/modules/report/generators/demandBar.js"
import { DEMAND_NOTES, peakSentence } from "@/modules/report/generators/demandPdf.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import {
    MARGIN,
    contentWidth,
    drawTable,
    ensureSpace,
} from "@/modules/report/generators/pdfLayout.js"
import { drawStackedBar } from "@/modules/report/generators/stackedBar.js"

const GREEN_NOTE = "Na modalidade Verde, há uma só demanda contratada para todos os horários."
const TIMELINE_HEIGHT = 20

type Window = NonNullable<GroupAMonthly["peakWindow"]>
type Posts = NonNullable<GroupAMonthly["bill"]>["breakdown"]["energyByPost"]

const optional = (value: number | null) => (value === null ? "-" : formatNumber(value))

function demandTable(doc: PDFKit.PDFDocument, rows: DemandRow[]): void {
    const width = contentWidth(doc)
    const column = (header: string, share: number, align: "left" | "right" = "right") => ({
        header,
        width: width * share,
        align,
    })
    drawTable(
        doc,
        [
            column("Posto tarifário", 0.2, "left"),
            column("Contratada (kW)", 0.17),
            column("Medida (kW)", 0.15),
            column("Utilizado (%)", 0.16),
            column("Excesso (kW)", 0.16),
            column("Tolerância (kW)", 0.16),
        ],
        rows.map((row) => {
            const measured = row.measuredKw
            return [
                row.postLabel,
                formatNumber(row.contractedKw),
                optional(measured),
                optional(
                    measured === null || row.contractedKw <= 0
                        ? null
                        : (measured / row.contractedKw) * 100,
                ),
                optional(measured === null ? null : Math.max(0, measured - row.contractedKw)),
                formatNumber(row.contractedKw * DEMAND_OVERAGE_TOLERANCE),
            ]
        }),
    )
}

function notes(doc: PDFKit.PDFDocument, rows: DemandRow[]): void {
    const [measure, charge, dash] = DEMAND_NOTES as [string, string, string]
    const list = [
        measure,
        ...(rows.length === 1 ? [GREEN_NOTE] : []),
        charge,
        ...(rows.some((row) => row.measuredKw === null) ? [dash] : []),
    ]
    doc.y += 8
    for (const note of list) {
        doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.muted)
        doc.text(note, MARGIN, doc.y, { width: contentWidth(doc) })
        doc.y += 2
    }
    doc.y += SECTION_GAP
}

function drawDemand(doc: PDFKit.PDFDocument, rows: DemandRow[]): void {
    if (rows.length === 0) return
    heading(doc, "Demanda contratada e medida", peakSentence(rows), DEMAND_BAR_HEIGHT)
    for (const row of rows) {
        if (rows.length > 1) {
            doc.font(FONTS.bold).fontSize(10).fillColor(REPORT_COLORS.accent)
            doc.text(row.postLabel, MARGIN, doc.y + 4)
        }
        drawDemandBar(doc, row, { x: MARGIN, width: contentWidth(doc) })
    }
    doc.y += 4
    demandTable(doc, rows)
    notes(doc, rows)
}

// O dia útil em 24 horas, com a janela de ponta destacada.
function drawPeakWindow(doc: PDFKit.PDFDocument, window: Window): void {
    const { startHour, endHour } = window
    heading(
        doc,
        "Horário de ponta",
        `A ponta vai das ${startHour}h às ${endHour}h, de segunda a sexta. Sábados, domingos e feriados são fora de ponta o dia todo.`,
        TIMELINE_HEIGHT + 16,
    )
    const width = contentWidth(doc)
    const top = doc.y + 2
    drawStackedBar(
        doc,
        [
            { size: startHour, color: REPORT_COLORS.bar, label: "Fora de ponta" },
            { size: endHour - startHour, color: REPORT_COLORS.warning, label: "Ponta" },
            { size: 24 - endHour, color: REPORT_COLORS.bar },
        ],
        { x: MARGIN, y: top, width, height: TIMELINE_HEIGHT },
    )
    doc.font(FONTS.regular).fontSize(8.5).fillColor(REPORT_COLORS.muted)
    let labelEnd = 0
    for (const hour of [0, 6, 12, startHour, endHour, 24].sort((a, b) => a - b)) {
        const text = `${hour}h`
        const size = doc.widthOfString(text)
        const at = MARGIN + (hour / 24) * width - size / 2
        const x = Math.min(Math.max(at, MARGIN), MARGIN + width - size)
        if (x < labelEnd) continue
        doc.text(text, x, top + TIMELINE_HEIGHT + 4, { lineBreak: false })
        labelEnd = x + size + 4
    }
    doc.x = MARGIN
    doc.y = top + TIMELINE_HEIGHT + 16 + SECTION_GAP
}

const POSTS = [
    { post: "OFF_PEAK", label: "Fora de ponta", color: REPORT_COLORS.bar },
    { post: "PEAK", label: "Ponta", color: REPORT_COLORS.warning },
] as const

type PostRow = { label: string; color: string; kwh: number; brl: number }

const sum = (rows: PostRow[], key: "kwh" | "brl") => rows.reduce((acc, row) => acc + row[key], 0)

const percent = (part: number, total: number) =>
    total > 0 ? `${formatNumber((part / total) * 100)}%` : "-"

// Duas barras, consumo e custo, para comparar o peso de cada posto nos dois.
function postBars(doc: PDFKit.PDFDocument, rows: PostRow[]): void {
    const labelWidth = 96
    for (const [title, key] of [
        ["Consumo", "kwh"],
        ["Custo do consumo", "brl"],
    ] as const) {
        const top = doc.y + 2
        doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.text)
        doc.text(title, MARGIN, top + 3, { lineBreak: false })
        drawStackedBar(
            doc,
            rows.map((row) => ({
                size: row[key],
                color: row.color,
                label: percent(row[key], sum(rows, key)),
            })),
            { x: MARGIN + labelWidth, y: top, width: contentWidth(doc) - labelWidth, height: 16 },
        )
        doc.y = top + 20
    }
    doc.y += 2
    drawLegend(
        doc,
        rows.map((row) => ({ text: row.label, color: row.color, mark: "box" as const })),
    )
}

function postTable(doc: PDFKit.PDFDocument, rows: PostRow[]): void {
    const width = contentWidth(doc)
    const totalKwh = sum(rows, "kwh")
    const totalBrl = sum(rows, "brl")
    const price = (brl: number, kwh: number) => (kwh > 0 ? formatNumber(brl / kwh, 3) : "-")
    const line = (label: string, kwh: number, brl: number) => [
        label,
        formatNumber(kwh),
        percent(kwh, totalKwh),
        formatNumber(brl, 2),
        price(brl, kwh),
    ]
    drawTable(
        doc,
        [
            { header: "Posto", width: width * 0.24, align: "left" },
            { header: "Consumo (kWh)", width: width * 0.2, align: "right" },
            { header: "Participação", width: width * 0.18, align: "right" },
            { header: "Custo (R$)", width: width * 0.2, align: "right" },
            { header: "R$ por kWh", width: width * 0.18, align: "right" },
        ],
        rows.map((row) => line(row.label, row.kwh, row.brl)),
        line("Total", totalKwh, totalBrl),
    )
    doc.y += SECTION_GAP
}

function drawPosts(doc: PDFKit.PDFDocument, posts: Posts): void {
    const rows: PostRow[] = POSTS.flatMap(({ post, label, color }) => {
        const found = posts.find((item) => item.post === post)
        return found ? [{ label, color, kwh: found.kwhConsumed, brl: found.brl }] : []
    })
    if (sum(rows, "kwh") <= 0) return
    const [offPeak, peak] = rows
    const summary = peak && offPeak ? peakPriceSummary(peak, offPeak) : null
    ensureSpace(doc, 150)
    heading(doc, "Consumo e custo por posto", summary, 110)
    postBars(doc, rows)
    postTable(doc, rows)
}

/**
 * Página de demanda e postos do relatório mensal do Grupo A: demanda
 * contratada e medida, horário de ponta, consumo e custo por posto e consumo
 * por área. A seção sem dado é omitida.
 *
 * @param doc - Documento em montagem; a página nova é aberta aqui.
 * @param data - Conteúdo do relatório.
 * @param groupA - Dados próprios do Grupo A.
 */
export function drawGroupADemandPage(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    groupA: GroupAMonthly,
): void {
    doc.addPage()
    drawDemand(doc, groupA.demand)
    if (groupA.peakWindow) drawPeakWindow(doc, groupA.peakWindow)
    if (groupA.bill) drawPosts(doc, groupA.bill.breakdown.energyByPost)
    drawChildren(doc, data, "Áreas")
}
