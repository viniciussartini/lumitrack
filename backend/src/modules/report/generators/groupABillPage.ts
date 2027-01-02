import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import type { GroupAMonthly, MarketMonth } from "@/modules/report/report.types.js"
import { billSummary, marketSummary } from "@/modules/report/groupASummaries.js"
import { MONTH_NAMES } from "@/modules/report/summaries.js"
import { billParts } from "@/modules/report/generators/billParts.js"
import { SECTION_GAP, heading } from "@/modules/report/generators/blocks.js"
import { CHART_HEIGHT, drawGroupedChart, drawLegend } from "@/modules/report/generators/charts.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import {
    MARGIN,
    contentWidth,
    drawTable,
    ensureSpace,
} from "@/modules/report/generators/pdfLayout.js"

const ROW_HEIGHT = 16.5
const BILL_NOTE =
    "As parcelas de demanda, consumo e reativa estão sem tributos, que aparecem em uma linha própria."
const MARKET_NOTES = [
    "Os dois cenários usam o mesmo consumo medido. A bandeira do cenário cativo é a que vigora na emissão, aplicada a todos os meses.",
    "O custo no mercado livre usa a tarifa contratada e não inclui a liquidação, ao PLD, da diferença entre o volume contratado e o consumido.",
]

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function notes(doc: PDFKit.PDFDocument, list: string[]): void {
    doc.y += 8
    for (const note of list) {
        doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.muted)
        doc.text(note, MARGIN, doc.y, { width: contentWidth(doc) })
        doc.y += 2
    }
    doc.y += SECTION_GAP
}

// Nome, barra, valor e participação, numa linha.
function billRow(
    doc: PDFKit.PDFDocument,
    cells: [name: string, value: string, share: string],
    style: { bold: boolean; color: string; rule: string; bar?: number },
): void {
    const width = contentWidth(doc)
    const y = doc.y
    const options = { height: 12, ellipsis: true }
    doc.font(style.bold ? FONTS.bold : FONTS.regular)
        .fontSize(9.5)
        .fillColor(style.color)
    doc.text(cells[0], MARGIN + 4, y + 4, { ...options, width: width * 0.36 })
    doc.text(cells[1], MARGIN + width * 0.64, y + 4, {
        ...options,
        width: width * 0.18,
        align: "right",
    })
    doc.text(cells[2], MARGIN + width * 0.82, y + 4, {
        ...options,
        width: width * 0.18 - 4,
        align: "right",
    })
    if (style.bar !== undefined) {
        const length = Math.max(style.bar * (width * 0.26), 0.5)
        doc.rect(MARGIN + width * 0.38, y + 4.5, length, 8).fill(REPORT_COLORS.bar)
    }
    doc.y = y + ROW_HEIGHT
    doc.moveTo(MARGIN, doc.y)
        .lineTo(MARGIN + width, doc.y)
        .lineWidth(0.5)
        .stroke(style.rule)
}

// Uma parcela que arredondaria para 0,0% não sai como zero.
function shareLabel(brl: number, total: number): string {
    const percent = total > 0 ? (brl / total) * 100 : 0
    return percent < 0.05 ? "menos de 0,1%" : `${formatNumber(percent)}%`
}

function drawBill(doc: PDFKit.PDFDocument, bill: NonNullable<GroupAMonthly["bill"]>): void {
    const parts = billParts(bill.breakdown)
    const largest = Math.max(...parts.map((part) => part.brl))
    heading(
        doc,
        "Composição da conta",
        billSummary(parts, bill.totalBrl),
        ROW_HEIGHT * (parts.length + 2),
    )
    billRow(doc, ["Parcela", "Valor (R$)", "Participação"], {
        bold: true,
        color: REPORT_COLORS.accent,
        rule: REPORT_COLORS.accentRule,
    })
    for (const part of parts) {
        billRow(doc, [part.label, formatNumber(part.brl, 2), shareLabel(part.brl, bill.totalBrl)], {
            bold: false,
            color: REPORT_COLORS.text,
            rule: REPORT_COLORS.rule,
            bar: part.brl / largest,
        })
    }
    billRow(doc, ["Total da conta", formatNumber(bill.totalBrl, 2), "100%"], {
        bold: true,
        color: REPORT_COLORS.text,
        rule: REPORT_COLORS.rule,
    })
    notes(doc, [BILL_NOTE])
}

function marketTable(doc: PDFKit.PDFDocument, months: MarketMonth[]): void {
    const width = contentWidth(doc)
    const line = (label: string, acr: number, acl: number) => [
        label,
        formatNumber(acr, 2),
        formatNumber(acl, 2),
        formatNumber(acr - acl, 2),
        acr > 0 ? `${formatNumber(((acr - acl) / acr) * 100)}%` : "-",
    ]
    const total = (key: "acrBrl" | "aclBrl") => months.reduce((sum, month) => sum + month[key], 0)
    const header = (title: string, share: number) => ({
        header: title,
        width: width * share,
        align: "right" as const,
    })
    drawTable(
        doc,
        [
            {
                header: `Mês de ${months[0]!.monthStart.getUTCFullYear()}`,
                width: width * 0.2,
                align: "left",
            },
            header("Cativo, ACR (R$)", 0.22),
            header("Livre, ACL (R$)", 0.22),
            header("Economia (R$)", 0.2),
            header("Economia (%)", 0.16),
        ],
        months.map((month) =>
            line(
                capitalize(MONTH_NAMES[month.monthStart.getUTCMonth()]!),
                month.acrBrl,
                month.aclBrl,
            ),
        ),
        line("Total", total("acrBrl"), total("aclBrl")),
    )
}

function drawMarket(doc: PDFKit.PDFDocument, months: MarketMonth[]): void {
    if (months.length === 0) return
    ensureSpace(doc, 60 + CHART_HEIGHT)
    heading(doc, "Mercado livre e mercado cativo", marketSummary(months), 14 + CHART_HEIGHT)
    drawLegend(doc, [
        { text: "Cativo, ACR (R$)", color: REPORT_COLORS.barSoft, mark: "box" },
        { text: "Mercado livre, ACL (R$)", color: REPORT_COLORS.bar, mark: "box" },
    ])
    drawGroupedChart(
        doc,
        months.map((month) => ({
            label: MONTH_NAMES[month.monthStart.getUTCMonth()]!,
            values: [month.acrBrl, month.aclBrl],
        })),
        [REPORT_COLORS.barSoft, REPORT_COLORS.bar],
    )
    marketTable(doc, months)
    notes(doc, MARKET_NOTES)
}

/**
 * Página da conta no relatório mensal do Grupo A: a composição por parcela e,
 * para quem está no mercado livre, a comparação com o cativo no ano. Sem conta
 * calculada, a página não existe.
 *
 * @param doc - Documento em montagem; a página nova é aberta aqui.
 * @param groupA - Dados próprios do Grupo A.
 */
export function drawGroupABillPage(doc: PDFKit.PDFDocument, groupA: GroupAMonthly): void {
    if (!groupA.bill) return
    doc.addPage()
    drawBill(doc, groupA.bill)
    drawMarket(doc, groupA.market)
}
