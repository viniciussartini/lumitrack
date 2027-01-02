import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import type { PhaseVoltage, VoltageBand } from "@/modules/report/qualitySummaries.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import { MARGIN, contentWidth } from "@/modules/report/generators/pdfLayout.js"

const ROW_HEIGHT = 23
const NAME_WIDTH = 40
// Folga de cada lado para o número que fica fora da barra.
const LABEL_ROOM = 34

export interface MeasuredPhase extends PhaseVoltage {
    avg: number
}

/**
 * @param phases - Quantidade de fases desenhadas.
 * @returns A altura do gráfico, com o eixo.
 */
export const rangeChartHeight = (phases: number): number => phases * ROW_HEIGHT + 16

/**
 * Do mínimo ao máximo de cada fase, com a média marcada, sobre a faixa
 * adequada.
 *
 * @param doc - Documento em montagem.
 * @param phases - Fases medidas.
 * @param band - Faixa adequada.
 */
export function drawVoltageRangeChart(
    doc: PDFKit.PDFDocument,
    phases: MeasuredPhase[],
    band: VoltageBand,
): void {
    const low = Math.min(band.min, ...phases.map((item) => item.min))
    const high = Math.max(band.max, ...phases.map((item) => item.max))
    const left = MARGIN + NAME_WIDTH + LABEL_ROOM
    const width = contentWidth(doc) - NAME_WIDTH - LABEL_ROOM * 2
    const at = (value: number) => left + ((value - low) / (high - low)) * width
    const top = doc.y + 2
    const bottom = top + phases.length * ROW_HEIGHT

    doc.rect(at(band.min), top, at(band.max) - at(band.min), bottom - top).fill(
        REPORT_COLORS.adequate,
    )
    phases.forEach((item, i) => {
        const y = top + ROW_HEIGHT * (i + 0.5)
        doc.moveTo(at(item.min), y)
            .lineTo(at(item.max), y)
            .lineWidth(6)
            .lineCap("round")
            .stroke(REPORT_COLORS.bar)
        doc.lineCap("butt")
        doc.circle(at(item.avg), y, 3.5)
            .lineWidth(1.5)
            .fillAndStroke(REPORT_COLORS.white, REPORT_COLORS.ink)
        doc.font(FONTS.bold).fontSize(9).fillColor(REPORT_COLORS.ink)
        doc.text(`Fase ${item.phase}`, MARGIN, y - 5, { lineBreak: false })
        doc.font(FONTS.regular).fontSize(8.5).fillColor(REPORT_COLORS.muted)
        const min = formatNumber(item.min)
        doc.text(min, at(item.min) - doc.widthOfString(min) - 8, y - 5, { lineBreak: false })
        doc.text(formatNumber(item.max), at(item.max) + 8, y - 5, { lineBreak: false })
    })

    doc.font(FONTS.regular).fontSize(8.5).fillColor(REPORT_COLORS.muted)
    for (const tick of [band.min, band.nominal, band.max]) {
        const text = `${tick} V`
        doc.text(text, at(tick) - doc.widthOfString(text) / 2, bottom + 3, { lineBreak: false })
    }
    doc.x = MARGIN
    doc.y = bottom + 18
}
