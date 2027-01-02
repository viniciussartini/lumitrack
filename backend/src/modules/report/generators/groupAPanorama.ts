import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"
import type {
    DemandRow,
    GroupAMonthly,
    ReportData,
    ReportMonthlyExtras,
} from "@/modules/report/report.types.js"
import { demandSummary, groupADailySummary } from "@/modules/report/groupASummaries.js"
import { SECTION_GAP, drawCards, type Card } from "@/modules/report/generators/blocks.js"
import { billParts } from "@/modules/report/generators/billParts.js"
import { drawLegend } from "@/modules/report/generators/charts.js"
import {
    costCard,
    drawDailyChart,
    drawGoal,
    goalCard,
    totalCard,
} from "@/modules/report/generators/consumptionBody.js"
import { DEMAND_BAR_HEIGHT, drawDemandBar } from "@/modules/report/generators/demandBar.js"
import { drawDemandNotice } from "@/modules/report/generators/demandNotice.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatBrl, formatNumber } from "@/modules/report/generators/format.js"
import {
    MARGIN,
    contentWidth,
    emptyNote,
    ensureSpace,
} from "@/modules/report/generators/pdfLayout.js"
import { drawStackedBar } from "@/modules/report/generators/stackedBar.js"
import { toSaoPauloLocal } from "@/shared/time/localTime.js"

const CARDS_PER_ROW = 3
const COLUMN_GAP = 18
const SPLIT_HEIGHT = 18

/**
 * @param rows - Demanda por posto.
 * @returns O posto que mais usou da própria contratada, ou `null` sem medição.
 */
export function worstDemand(rows: DemandRow[]): (DemandRow & { measuredKw: number }) | null {
    const measured = rows.flatMap((row) =>
        row.measuredKw === null || row.contractedKw <= 0
            ? []
            : [{ ...row, measuredKw: row.measuredKw }],
    )
    if (measured.length === 0) return null
    return measured.reduce((top, row) =>
        row.measuredKw / row.contractedKw > top.measuredKw / top.contractedKw ? row : top,
    )
}

function demandCard(rows: DemandRow[]): Card[] {
    const worst = worstDemand(rows)
    if (!worst) return []
    const post = rows.length > 1 ? `, ${worst.postLabel.toLowerCase()}` : ""
    return [
        {
            label: "Demanda medida",
            value: `${formatNumber(worst.measuredKw)} kW`,
            note: `${formatNumber((worst.measuredKw / worst.contractedKw) * 100)}% da contratada${post}`,
        },
    ]
}

function peakCard({ bill, peakWindow }: GroupAMonthly): Card[] {
    if (!bill || !peakWindow) return []
    const posts = bill.breakdown.energyByPost
    const total = posts.reduce((sum, post) => sum + post.kwhConsumed, 0)
    const peak = posts.find((post) => post.post === "PEAK")
    if (!peak || total <= 0) return []
    return [
        {
            label: "Consumo na ponta",
            value: `${formatNumber((peak.kwhConsumed / total) * 100)}%`,
            note: `${formatNumber(peak.kwhConsumed)} kWh, das ${peakWindow.startHour}h às ${peakWindow.endHour}h`,
        },
    ]
}

function drawPanoramaCards(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    monthly: ReportMonthlyExtras,
    groupA: GroupAMonthly,
): void {
    const cards = [
        totalCard(data, monthly),
        ...costCard(data, monthly.costBrl, "Total da conta"),
        ...demandCard(groupA.demand),
        ...peakCard(groupA),
        ...marketCard(data, groupA),
        ...goalCard(monthly.goal),
    ]
    for (let i = 0; i < cards.length; i += CARDS_PER_ROW) {
        const row = cards.slice(i, i + CARDS_PER_ROW)
        drawCards(doc, row)
        if (i + CARDS_PER_ROW < cards.length) doc.y -= SECTION_GAP / 2
    }
    if (groupA.bill) return
    emptyNote(
        doc,
        data.daily.length === 0
            ? "Sem leituras no mês, a conta não foi calculada."
            : "Não foi possível calcular a conta com o cadastro atual da propriedade, então custo, composição e comparação ficam de fora.",
    )
    doc.y += SECTION_GAP
}

// As parcelas em quatro grupos; o que é pequeno vai junto no último.
function billSplit(breakdown: GroupABreakdown) {
    const parts = billParts(breakdown)
    const sumOf = (...keys: (typeof parts)[number]["key"][]) =>
        parts.filter((part) => keys.includes(part.key)).reduce((sum, part) => sum + part.brl, 0)
    return [
        { label: "Consumo", brl: sumOf("OFF_PEAK", "PEAK"), color: REPORT_COLORS.bar },
        { label: "Tributos", brl: sumOf("TAXES"), color: REPORT_COLORS.ink },
        { label: "Demanda", brl: sumOf("DEMAND", "OVERAGE"), color: REPORT_COLORS.barSoft },
        {
            label: sumOf("FLAG") > 0 ? "Bandeira, CIP e reativa" : "CIP e reativa",
            brl: sumOf("FLAG", "REACTIVE", "LIGHTING"),
            color: REPORT_COLORS.other,
        },
    ].filter((part) => part.brl > 0)
}

// Economia do mês do relatório; sem contrato nele, não há cartão.
function marketCard(data: ReportData, { market }: GroupAMonthly): Card[] {
    const month = market.at(-1)
    const reportMonth = toSaoPauloLocal(data.period.from).getUTCMonth()
    if (!month || month.monthStart.getUTCMonth() !== reportMonth) return []
    const saved = month.acrBrl - month.aclBrl
    const percent = formatNumber(month.acrBrl > 0 ? (Math.abs(saved) / month.acrBrl) * 100 : 0)
    // Menos de meio centavo não aparece no valor impresso.
    const costlier = saved <= -0.005
    return [
        {
            label: costlier ? "Custo a mais no mercado livre" : "Economia no mercado livre",
            value: formatBrl(Math.abs(saved)),
            note: `${percent}% ${costlier ? "acima do" : "em relação ao"} cativo`,
        },
    ]
}

interface Box {
    x: number
    width: number
}

function columnTitle(doc: PDFKit.PDFDocument, title: string, box: Box): void {
    doc.font(FONTS.title).fontSize(16).fillColor(REPORT_COLORS.ink)
    doc.text(title, box.x, doc.y, { width: box.width })
    doc.y += 4
}

function drawSplit(doc: PDFKit.PDFDocument, breakdown: GroupABreakdown, box: Box): void {
    const parts = billSplit(breakdown)
    const total = parts.reduce((sum, part) => sum + part.brl, 0)
    const share = (brl: number) => (brl / total) * 100
    const top = doc.y + 16
    drawStackedBar(
        doc,
        parts.map((part) => ({
            size: part.brl,
            color: part.color,
            label: `${formatNumber(share(part.brl), 0)}%`,
        })),
        { ...box, y: top, height: SPLIT_HEIGHT },
    )
    doc.y = top + SPLIT_HEIGHT + 8
    drawLegend(
        doc,
        parts.map((part) => ({
            // Um trecho fino demais para ter número dentro leva o número na legenda.
            text:
                share(part.brl) < 5
                    ? `${part.label}: ${formatNumber(share(part.brl))}%`
                    : part.label,
            color: part.color,
            mark: "box" as const,
        })),
        box,
    )
}

// Demanda e divisão da conta lado a lado.
function drawDemandAndSplit(doc: PDFKit.PDFDocument, groupA: GroupAMonthly): void {
    const worst = worstDemand(groupA.demand)
    if (!worst && !groupA.bill) return
    ensureSpace(doc, 28 + DEMAND_BAR_HEIGHT)
    const width = (contentWidth(doc) - COLUMN_GAP) / 2
    const left = { x: MARGIN, width }
    const right = { x: MARGIN + width + COLUMN_GAP, width }
    const top = doc.y
    let bottom = top

    if (worst) {
        columnTitle(doc, "Demanda", left)
        drawDemandBar(doc, worst, left)
        bottom = doc.y
    }
    if (groupA.bill) {
        doc.y = top
        columnTitle(doc, "Divisão da conta", right)
        drawSplit(doc, groupA.bill.breakdown, right)
        bottom = Math.max(bottom, doc.y)
    }
    doc.x = MARGIN
    doc.y = bottom + SECTION_GAP
}

const isSunday = (day: Date): boolean => day.getUTCDay() === 0

/**
 * Página de panorama do relatório mensal do Grupo A: indicadores, aviso de
 * demanda, consumo por dia, demanda ao lado da divisão da conta e a meta.
 *
 * @param doc - Documento já na primeira página de conteúdo.
 * @param data - Conteúdo do relatório.
 * @param groupA - Dados próprios do Grupo A.
 */
export function drawGroupAPanorama(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    groupA: GroupAMonthly,
): void {
    drawPanoramaCards(doc, data, data.monthly!, groupA)
    if (groupA.demand.length > 0) {
        const summary = demandSummary(groupA.demand)
        if (summary.situation !== "WITHIN_CONTRACT") drawDemandNotice(doc, summary)
    }
    drawDailyChart(doc, data, {
        summary: groupADailySummary,
        legend: [
            { text: "Segunda a sábado (kWh)", color: REPORT_COLORS.bar, mark: "box" },
            { text: "Domingo (kWh)", color: REPORT_COLORS.barSoft, mark: "box" },
        ],
        colorOf: (day) => (isSunday(day) ? REPORT_COLORS.barSoft : REPORT_COLORS.bar),
    })
    drawDemandAndSplit(doc, groupA)
    drawGoal(doc, data)
}
