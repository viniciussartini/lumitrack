import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import { MARGIN, contentWidth } from "@/modules/report/generators/pdfLayout.js"

const AXIS_WIDTH = 30
const PLOT_HEIGHT = 82
const TICKS = 4
/** Altura total do gráfico, com o eixo. */
export const LINE_CHART_HEIGHT = PLOT_HEIGHT + 22

export interface LineChart {
    /** Uma posição por dia; `null` interrompe a linha. */
    series: { color: string; values: (number | null)[] }[]
    /** Rótulo do eixo de cada posição que tem um. */
    labels: (string | undefined)[]
    axis: { min: number; max: number }
    /** Faixa destacada atrás das linhas. */
    band?: { min: number; max: number }
}

interface Plot {
    left: number
    right: number
    bottom: number
    x: (index: number) => number
    y: (value: number) => number
}

function openPlot(doc: PDFKit.PDFDocument, chart: LineChart): Plot {
    const left = MARGIN + AXIS_WIDTH
    const right = MARGIN + contentWidth(doc)
    const bottom = doc.y + 6 + PLOT_HEIGHT
    const slot = (right - left) / Math.max(1, chart.labels.length)
    const { min, max } = chart.axis
    return {
        left,
        right,
        bottom,
        x: (index) => left + slot * (index + 0.5),
        y: (value) => bottom - ((value - min) / (max - min)) * PLOT_HEIGHT,
    }
}

function drawGrid(doc: PDFKit.PDFDocument, plot: Plot, axis: LineChart["axis"]): void {
    const step = (axis.max - axis.min) / TICKS
    doc.font(FONTS.regular).fontSize(8)
    for (let tick = 0; tick <= TICKS; tick++) {
        const value = axis.min + step * tick
        const y = plot.y(value)
        doc.moveTo(plot.left, y)
            .lineTo(plot.right, y)
            .lineWidth(0.5)
            .stroke(tick === 0 ? REPORT_COLORS.muted : REPORT_COLORS.grid)
        const text = formatNumber(value, Number.isInteger(step) ? 0 : 1)
        doc.fillColor(REPORT_COLORS.muted).text(text, MARGIN, y - 5, {
            width: AXIS_WIDTH - 6,
            align: "right",
            lineBreak: false,
        })
    }
}

function drawSeries(
    doc: PDFKit.PDFDocument,
    plot: Plot,
    { color, values }: LineChart["series"][number],
): void {
    let drawing = false
    // Um dia sem vizinho não forma linha: vira um ponto.
    const alone: [x: number, y: number][] = []
    values.forEach((value, i) => {
        if (value === null) {
            drawing = false
        } else if (values[i - 1] == null && values[i + 1] == null) {
            alone.push([plot.x(i), plot.y(value)])
        } else {
            if (drawing) doc.lineTo(plot.x(i), plot.y(value))
            else doc.moveTo(plot.x(i), plot.y(value))
            drawing = true
        }
    })
    doc.lineWidth(1.5).stroke(color)
    // Preencher um ponto consome o caminho em aberto, então vem depois do traço.
    for (const [x, y] of alone) doc.circle(x, y, 2).fill(color)
}

function drawLabels(doc: PDFKit.PDFDocument, plot: Plot, labels: LineChart["labels"]): void {
    doc.font(FONTS.regular).fontSize(8).fillColor(REPORT_COLORS.muted)
    let labelEnd = 0
    labels.forEach((label, i) => {
        if (!label) return
        const half = doc.widthOfString(label) / 2
        if (plot.x(i) - half < labelEnd) return
        doc.text(label, plot.x(i) - half, plot.bottom + 3, { lineBreak: false })
        labelEnd = plot.x(i) + half + 2
    })
}

/**
 * Gráfico de linhas por dia, com faixa de referência opcional.
 *
 * @param doc - Documento em montagem.
 * @param chart - Séries, rótulos, limites do eixo e faixa.
 */
export function drawLineChart(doc: PDFKit.PDFDocument, chart: LineChart): void {
    const plot = openPlot(doc, chart)
    if (chart.band) {
        const top = plot.y(chart.band.max)
        doc.rect(plot.left, top, plot.right - plot.left, plot.y(chart.band.min) - top).fill(
            REPORT_COLORS.adequate,
        )
    }
    drawGrid(doc, plot, chart.axis)
    for (const series of chart.series) drawSeries(doc, plot, series)
    drawLabels(doc, plot, chart.labels)
    doc.x = MARGIN
    doc.y = plot.bottom + 16
}
