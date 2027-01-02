import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import type { DemandSummary } from "@/modules/report/groupASummaries.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { MARGIN, contentWidth, ensureSpace } from "@/modules/report/generators/pdfLayout.js"
import { SECTION_GAP } from "@/modules/report/generators/blocks.js"

const PADDING = 10
const ICON_SPACE = 24

// Triângulo de atenção, desenhado para não depender de uma fonte de ícones.
function drawWarningIcon(doc: PDFKit.PDFDocument, x: number, y: number): void {
    doc.path(`M ${x + 6} ${y} L ${x + 12} ${y + 11} L ${x} ${y + 11} Z`)
        .lineWidth(1.2)
        .stroke(REPORT_COLORS.warningText)
    doc.moveTo(x + 6, y + 4)
        .lineTo(x + 6, y + 7)
        .moveTo(x + 6, y + 8.5)
        .lineTo(x + 6, y + 9.5)
        .stroke(REPORT_COLORS.warningText)
}

/**
 * Aviso da situação da demanda: destacado quando ela passou da contratada e
 * neutro nos outros casos.
 *
 * @param doc - Documento em montagem.
 * @param summary - Situação e texto.
 */
export function drawDemandNotice(doc: PDFKit.PDFDocument, summary: DemandSummary): void {
    const warning = summary.situation === "WITHIN_TOLERANCE" || summary.situation === "CHARGED"
    const width = contentWidth(doc)
    const textX = MARGIN + PADDING + (warning ? ICON_SPACE : 0)
    const textWidth = MARGIN + width - PADDING - textX
    const text = summary.detail ? `${summary.headline} ${summary.detail}` : summary.headline
    doc.font(FONTS.bold).fontSize(10)
    const height = doc.heightOfString(text, { width: textWidth }) + PADDING * 2

    ensureSpace(doc, height)
    const top = doc.y
    doc.rect(MARGIN, top, width, height)
        .lineWidth(0.75)
        .fillAndStroke(
            warning ? REPORT_COLORS.warningFill : REPORT_COLORS.white,
            warning ? REPORT_COLORS.warning : REPORT_COLORS.cardBorder,
        )
    if (warning) drawWarningIcon(doc, MARGIN + PADDING, top + PADDING)

    doc.fillColor(REPORT_COLORS.text)
    doc.text(summary.headline, textX, top + PADDING, {
        width: textWidth,
        continued: summary.detail !== null,
    })
    if (summary.detail) doc.font(FONTS.regular).text(` ${summary.detail}`)

    doc.x = MARGIN
    doc.y = top + height + SECTION_GAP
}
