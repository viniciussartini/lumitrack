import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { DEMAND_OVERAGE_TOLERANCE } from "@/shared/tariff/tariff.service.js"
import type { DemandRow } from "@/modules/report/documents/demandDocument.js"
import { axisStep } from "@/modules/report/generators/charts.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"

const BAR_HEIGHT = 18
/** Altura de uma barra com os rótulos de cima e a escala de baixo. */
export const DEMAND_BAR_HEIGHT = 58

interface Box {
    x: number
    width: number
}

// Rótulo centrado num ponto, sem sair da área do gráfico.
function centeredLabel(doc: PDFKit.PDFDocument, text: string, at: number, y: number, box: Box) {
    const width = doc.widthOfString(text)
    const x = Math.min(Math.max(at - width / 2, box.x), box.x + box.width - width)
    doc.text(text, x, y, { lineBreak: false })
    return { from: x, to: x + width }
}

function drawScale(doc: PDFKit.PDFDocument, box: Box, y: number, max: number, limit: number) {
    doc.font(FONTS.regular).fontSize(8.5).fillColor(REPORT_COLORS.muted)
    const label = `Tolerância: ${formatNumber(limit, 0)} kW`
    const taken = centeredLabel(doc, label, box.x + (limit / max) * box.width, y, box)
    const step = axisStep(max)
    for (let value = 0; value < max; value += step) {
        const text = value === 0 ? "0 kW" : formatNumber(value, 0)
        const x = box.x + (value / max) * box.width
        const end = x + doc.widthOfString(text)
        // A marca que encostaria no rótulo da tolerância fica de fora.
        if (end + 6 > taken.from && x - 6 < taken.to) continue
        doc.text(text, x, y, { lineBreak: false })
    }
}

/**
 * Barra da demanda medida contra a contratada e o limite de tolerância.
 *
 * @param doc - Documento em montagem.
 * @param row - Demanda de um posto.
 * @param box - Posição horizontal e largura.
 * @param box.x - Borda esquerda.
 * @param box.width - Largura.
 */
export function drawDemandBar(doc: PDFKit.PDFDocument, row: DemandRow, box: Box): void {
    const limit = row.contractedKw * DEMAND_OVERAGE_TOLERANCE
    const max = Math.max(limit, row.measuredKw ?? 0, 1) * 1.04
    const at = (value: number) => box.x + (value / max) * box.width
    const top = doc.y + 16

    doc.rect(box.x, top, box.width, BAR_HEIGHT).fill(REPORT_COLORS.track)
    if (row.measuredKw !== null) {
        const length = at(row.measuredKw) - box.x
        doc.rect(box.x, top, length, BAR_HEIGHT).fill(REPORT_COLORS.bar)
        const text = `Medida: ${formatNumber(row.measuredKw)} kW`
        doc.font(FONTS.bold).fontSize(9)
        // Numa barra curta demais o número vai ao lado dela, em tinta escura.
        const inside = doc.widthOfString(text) + 16 <= length
        doc.fillColor(inside ? REPORT_COLORS.white : REPORT_COLORS.ink)
        doc.text(text, box.x + (inside ? 8 : length + 8), top + 4, { lineBreak: false })
    }

    doc.moveTo(at(row.contractedKw), top - 5)
        .lineTo(at(row.contractedKw), top + BAR_HEIGHT + 5)
        .lineWidth(1.5)
        .stroke(REPORT_COLORS.ink)
    doc.dash(3, { space: 2 })
    doc.moveTo(at(limit), top - 5)
        .lineTo(at(limit), top + BAR_HEIGHT + 5)
        .lineWidth(1.5)
        .stroke(REPORT_COLORS.warning)
    doc.undash()

    doc.font(FONTS.bold).fontSize(8.5).fillColor(REPORT_COLORS.ink)
    const contracted = `Contratada: ${formatNumber(row.contractedKw, 0)} kW`
    centeredLabel(doc, contracted, at(row.contractedKw), top - 16, box)
    drawScale(doc, box, top + BAR_HEIGHT + 8, max, limit)

    doc.x = box.x
    doc.y = top + BAR_HEIGHT + 24
}
