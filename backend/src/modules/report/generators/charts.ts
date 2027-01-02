import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import { MARGIN, contentWidth } from "@/modules/report/generators/pdfLayout.js"

export interface ChartColumn {
    /** `null` deixa o lugar vazio: sem leitura não há coluna. */
    value: number | null
    color: string
    /** Rótulo do eixo, quando esta posição tem um. */
    label?: string
    boldLabel?: boolean
    /** Traço da meta sobre a coluna. */
    target?: number
    /** Valor escrito acima da coluna. */
    valueLabel?: string
}

export interface LegendItem {
    text: string
    color: string
    mark: "box" | "line" | "dashed" | "ring"
}

/** Largura mínima do eixo; números longos pedem mais. */
const AXIS_WIDTH = 30
const AXIS_GAP = 6
const PLOT_HEIGHT = 82
const TICKS = 4
const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 8, 10]
/** Altura total do gráfico, com o rótulo do topo e o eixo. */
export const CHART_HEIGHT = PLOT_HEIGHT + 24

/**
 * Passo "redondo" do eixo para que `TICKS` intervalos cubram o maior valor.
 *
 * @param max - Maior valor a desenhar.
 * @returns O passo entre duas linhas.
 */
export function axisStep(max: number): number {
    if (max <= 0) return 1
    const raw = max / TICKS
    const magnitude = 10 ** Math.floor(Math.log10(raw))
    return NICE_STEPS.find((step) => step * magnitude >= raw)! * magnitude
}

/**
 * Legenda numa linha, no ponto atual do documento.
 *
 * @param doc - Documento em montagem.
 * @param items - O que cada marca do gráfico significa.
 * @param box - Posição horizontal e largura; a página toda por padrão.
 * @param box.x - Borda esquerda.
 * @param box.width - Largura.
 */
export function drawLegend(
    doc: PDFKit.PDFDocument,
    items: LegendItem[],
    box = { x: MARGIN, width: contentWidth(doc) },
): void {
    let y = doc.y
    let x = box.x
    doc.font(FONTS.regular).fontSize(8.5)
    for (const item of items) {
        // Numa caixa estreita a legenda segue na linha de baixo.
        if (x > box.x && x + 16 + doc.widthOfString(item.text) > box.x + box.width) {
            x = box.x
            y += 12
        }
        if (item.mark === "box") {
            doc.rect(x, y + 1, 8, 8).fill(item.color)
        } else if (item.mark === "ring") {
            doc.circle(x + 4, y + 5, 3.5)
                .lineWidth(1.5)
                .fillAndStroke(REPORT_COLORS.white, item.color)
        } else {
            if (item.mark === "dashed") doc.dash(3, { space: 2 })
            doc.moveTo(x, y + 5)
                .lineTo(x + 12, y + 5)
                .lineWidth(1.2)
                .stroke(item.color)
            doc.undash()
        }
        const textX = x + (item.mark === "line" || item.mark === "dashed" ? 16 : 12)
        doc.fillColor(REPORT_COLORS.muted).text(item.text, textX, y, { lineBreak: false })
        x = textX + doc.widthOfString(item.text) + 12
    }
    doc.x = box.x
    doc.y = y + 14
}

interface Plot {
    left: number
    right: number
    bottom: number
    slot: number
    heightOf: (value: number) => number
}

const centerOf = (plot: Plot, index: number): number => plot.left + plot.slot * (index + 0.5)

const tickLabel = (step: number, tick: number) =>
    formatNumber(step * tick, Number.isInteger(step) ? 0 : 1)

function axisWidth(doc: PDFKit.PDFDocument, step: number): number {
    doc.font(FONTS.regular).fontSize(8)
    return Math.max(AXIS_WIDTH, doc.widthOfString(tickLabel(step, TICKS)) + AXIS_GAP + 2)
}

function drawGrid(doc: PDFKit.PDFDocument, plot: Plot, step: number): void {
    doc.font(FONTS.regular).fontSize(8)
    for (let tick = 0; tick <= TICKS; tick++) {
        const y = plot.bottom - plot.heightOf(step * tick)
        doc.moveTo(plot.left, y)
            .lineTo(plot.right, y)
            .lineWidth(0.5)
            .stroke(tick === 0 ? REPORT_COLORS.muted : REPORT_COLORS.grid)
        doc.fillColor(REPORT_COLORS.muted).text(tickLabel(step, tick), MARGIN, y - 5, {
            width: plot.left - MARGIN - AXIS_GAP,
            align: "right",
            lineBreak: false,
        })
    }
}

// Colunas, traços de meta e rótulos do eixo.
function drawColumns(doc: PDFKit.PDFDocument, plot: Plot, columns: ChartColumn[]): void {
    const width = Math.min(plot.slot * 0.76, 20)
    let labelEnd = 0
    columns.forEach((column, i) => {
        const center = centerOf(plot, i)
        if (column.value !== null && column.value > 0) {
            const height = plot.heightOf(column.value)
            doc.rect(center - width / 2, plot.bottom - height, width, height).fill(column.color)
        }
        if (column.target !== undefined) {
            const y = plot.bottom - plot.heightOf(column.target)
            doc.moveTo(center - width * 0.75, y)
                .lineTo(center + width * 0.75, y)
                .lineWidth(1.5)
                .stroke(REPORT_COLORS.ink)
        }
        if (!column.label) return
        doc.font(column.boldLabel ? FONTS.bold : FONTS.regular).fontSize(8)
        const half = doc.widthOfString(column.label) / 2
        // Um rótulo que encostaria no anterior fica de fora.
        if (center - half < labelEnd) return
        doc.fillColor(REPORT_COLORS.muted).text(column.label, center - half, plot.bottom + 3, {
            lineBreak: false,
        })
        labelEnd = center + half + 2
    })
}

// Desenhados por cima da linha de média, para o número não ser cortado por ela.
function drawValueLabels(doc: PDFKit.PDFDocument, plot: Plot, columns: ChartColumn[]): void {
    columns.forEach((column, i) => {
        if (!column.valueLabel || column.value === null) return
        doc.font(FONTS.bold).fontSize(8)
        doc.fillColor(REPORT_COLORS.ink).text(
            column.valueLabel,
            centerOf(plot, i) - doc.widthOfString(column.valueLabel) / 2,
            plot.bottom - plot.heightOf(column.value) - 11,
            { lineBreak: false },
        )
    })
}

// A área do gráfico, já com a grade desenhada.
function openPlot(doc: PDFKit.PDFDocument, max: number, positions: number): Plot {
    const step = axisStep(max)
    const left = MARGIN + axisWidth(doc, step)
    const right = MARGIN + contentWidth(doc)
    const plot: Plot = {
        left,
        right,
        bottom: doc.y + 12 + PLOT_HEIGHT,
        slot: (right - left) / Math.max(1, positions),
        heightOf: (value) => (value / (step * TICKS)) * PLOT_HEIGHT,
    }
    drawGrid(doc, plot, step)
    return plot
}

function closePlot(doc: PDFKit.PDFDocument, plot: Plot): void {
    doc.x = MARGIN
    doc.y = plot.bottom + 12
}

export interface ColumnGroup {
    label: string
    values: number[]
}

/**
 * Gráfico de colunas lado a lado, uma cor por série.
 *
 * @param doc - Documento em montagem.
 * @param groups - Uma posição do eixo por grupo, com um valor por série.
 * @param colors - Cor de cada série, na ordem dos valores.
 */
export function drawGroupedChart(
    doc: PDFKit.PDFDocument,
    groups: ColumnGroup[],
    colors: string[],
): void {
    const max = Math.max(0, ...groups.flatMap((group) => group.values))
    const plot = openPlot(doc, max, groups.length)
    const width = Math.min((plot.slot * 0.76) / colors.length, 18)
    groups.forEach((group, i) => {
        const center = centerOf(plot, i)
        const start = center - (width * group.values.length) / 2
        group.values.forEach((value, serie) => {
            if (value <= 0) return
            const height = plot.heightOf(value)
            doc.rect(start + serie * width, plot.bottom - height, width - 1, height).fill(
                colors[serie]!,
            )
        })
        doc.font(FONTS.regular).fontSize(8).fillColor(REPORT_COLORS.muted)
        doc.text(group.label, center - doc.widthOfString(group.label) / 2, plot.bottom + 3, {
            lineBreak: false,
        })
    })
    closePlot(doc, plot)
}

/**
 * Gráfico de colunas com eixo, linha de média opcional e traços de meta.
 *
 * @param doc - Documento em montagem.
 * @param columns - Uma posição por dia ou mês.
 * @param average - Altura da linha tracejada, quando houver.
 */
export function drawColumnChart(
    doc: PDFKit.PDFDocument,
    columns: ChartColumn[],
    average?: number,
): void {
    const max = Math.max(
        average ?? 0,
        ...columns.flatMap((column) => [column.value ?? 0, column.target ?? 0]),
    )
    const plot = openPlot(doc, max, columns.length)
    drawColumns(doc, plot, columns)
    if (average !== undefined) {
        const y = plot.bottom - plot.heightOf(average)
        doc.dash(3, { space: 2 })
        doc.moveTo(plot.left, y).lineTo(plot.right, y).lineWidth(1).stroke(REPORT_COLORS.ink)
        doc.undash()
    }
    drawValueLabels(doc, plot, columns)
    closePlot(doc, plot)
}
