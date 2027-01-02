import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { POWER_QUALITY_QUANTITIES, type PowerQualityStats } from "@/modules/meter/meter-quality.js"
import type { PowerQualityDocument } from "@/modules/report/report.types.js"
import {
    dailyVoltageSummary,
    distortionSummary,
    voltageBand,
    voltageSummary,
    type VoltageBand,
} from "@/modules/report/qualitySummaries.js"
import { SECTION_GAP, drawCards, heading, type Card } from "@/modules/report/generators/blocks.js"
import { axisStep, drawLegend, type LegendItem } from "@/modules/report/generators/charts.js"
import { dayLabel, periodDays } from "@/modules/report/generators/consumptionBody.js"
import { drawTables } from "@/modules/report/generators/documentTables.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import { drawCover, drawFrameOnContentPages } from "@/modules/report/generators/frame.js"
import {
    LINE_CHART_HEIGHT,
    drawLineChart,
    type LineChart,
} from "@/modules/report/generators/lineChart.js"
import { MARGIN, contentWidth, emptyNote, openPdf } from "@/modules/report/generators/pdfLayout.js"
import {
    drawVoltageRangeChart,
    rangeChartHeight,
    type MeasuredPhase,
} from "@/modules/report/generators/voltageRangeChart.js"

const PHASES = ["A", "B", "C"] as const

// Os valores medidos de uma grandeza, fase a fase; fase sem dado fica de fora.
function measuredPhases(stats: PowerQualityStats, key: string): MeasuredPhase[] {
    const quantity = POWER_QUALITY_QUANTITIES.find((item) => item.key === key)!
    return quantity.columns.flatMap((name, i) => {
        const stat = stats.period[name]
        if (stat?.min == null || stat.avg === null || stat.max === null) return []
        return [{ phase: PHASES[i] ?? "A", min: stat.min, avg: stat.avg, max: stat.max }]
    })
}

interface Overall {
    min: number
    avg: number
    max: number
    maxPhase: string
}

function overall(stats: PowerQualityStats, key: string): Overall | null {
    const phases = measuredPhases(stats, key)
    if (phases.length === 0) return null
    const top = phases.reduce((best, item) => (item.max > best.max ? item : best))
    return {
        min: Math.min(...phases.map((item) => item.min)),
        avg: phases.reduce((sum, item) => sum + item.avg, 0) / phases.length,
        max: top.max,
        maxPhase: top.phase,
    }
}

function card(
    label: string,
    data: Overall | null,
    value: (data: Overall) => string,
    note: (data: Overall) => string,
): Card {
    return { label, value: data ? value(data) : "-", note: data ? note(data) : null }
}

function panoramaCards(stats: PowerQualityStats): Card[] {
    const n = formatNumber
    const thdNote = (data: Overall) => `Máximo de ${n(data.max, 2)}%, na fase ${data.maxPhase}`
    return [
        card(
            "Tensão média",
            overall(stats, "voltage"),
            (d) => `${n(d.avg)} V`,
            (d) => `De ${n(d.min)} a ${n(d.max)} V no período`,
        ),
        card(
            "Fator de potência médio",
            overall(stats, "powerFactor"),
            (d) => n(d.avg, 3),
            (d) => `De ${n(d.min, 3)} a ${n(d.max, 3)}`,
        ),
        card(
            "Frequência média",
            overall(stats, "frequency"),
            (d) => `${n(d.avg, 2)} Hz`,
            (d) => `De ${n(d.min, 2)} a ${n(d.max, 2)} Hz`,
        ),
        card(
            "THD de tensão, média",
            overall(stats, "thdVoltage"),
            (d) => `${n(d.avg, 2)}%`,
            thdNote,
        ),
        card(
            "THD de corrente, média",
            overall(stats, "thdCurrent"),
            (d) => `${n(d.avg, 2)}%`,
            thdNote,
        ),
        card(
            "Desequilíbrio de tensão",
            overall(stats, "unbalance"),
            (d) => `${n(d.avg, 2)}%`,
            (d) => `Máximo de ${n(d.max, 2)}%`,
        ),
    ]
}

const round = (value: number) => Math.round(value * 10) / 10

function drawPhases(doc: PDFKit.PDFDocument, phases: MeasuredPhase[], band: VoltageBand): void {
    // Compara com o valor impresso, para o texto não contradizer o gráfico.
    const printed = phases.map((item) => ({ ...item, min: round(item.min), max: round(item.max) }))
    heading(
        doc,
        "Tensão por fase",
        voltageSummary(printed, band),
        14 + rangeChartHeight(phases.length),
    )
    drawLegend(doc, [
        { text: "Do mínimo ao máximo (V)", color: REPORT_COLORS.bar, mark: "line" },
        { text: "Média", color: REPORT_COLORS.ink, mark: "ring" },
        {
            text: `Faixa adequada para ${band.nominal} V`,
            color: REPORT_COLORS.adequate,
            mark: "box",
        },
    ])
    drawVoltageRangeChart(doc, printed, band)
    doc.y += SECTION_GAP / 2
}

interface Days {
    labels: (string | undefined)[]
    /** Média diária de uma grandeza em cada dia do período; `null` sem dado. */
    series: (key: string) => (number | null)[]
}

function periodSeries(data: PowerQualityDocument): Days {
    const days = periodDays(data.period)
    const byDay = new Map(data.quality.daily.map((row) => [row.day.getTime(), row.averages]))
    return {
        labels: days.map((day, i) => dayLabel(day, i, days.length)),
        series: (key) => days.map((day) => byDay.get(day.getTime())?.[key] ?? null),
    }
}

const present = (values: (number | null)[]): number[] => values.filter((value) => value !== null)

function section(
    doc: PDFKit.PDFDocument,
    title: string,
    summary: string | null,
    legend: LegendItem[],
    chart: LineChart,
): void {
    heading(doc, title, summary, 14 + LINE_CHART_HEIGHT)
    if (legend.length > 0) drawLegend(doc, legend)
    drawLineChart(doc, chart)
}

// O eixo cobre a faixa adequada e os dados, em múltiplos de 5 V.
function voltageAxis(values: number[], band: VoltageBand): LineChart["axis"] {
    return {
        min: Math.floor((Math.min(band.min, ...values) - 5) / 5) * 5,
        max: Math.ceil((Math.max(band.max, ...values) + 2) / 5) * 5,
    }
}

function drawDailyVoltage(doc: PDFKit.PDFDocument, days: Days, band: VoltageBand): void {
    const values = days.series("voltage")
    const measured = present(values)
    section(
        doc,
        "Tensão média por dia (V)",
        dailyVoltageSummary(measured),
        [
            { text: "Tensão (V)", color: REPORT_COLORS.bar, mark: "line" },
            { text: "Faixa adequada", color: REPORT_COLORS.adequate, mark: "box" },
        ],
        {
            series: [{ color: REPORT_COLORS.bar, values }],
            labels: days.labels,
            axis: voltageAxis(measured, band),
            band,
        },
    )
}

function drawDailyDistortion(doc: PDFKit.PDFDocument, days: Days): void {
    const series = [
        { text: "Corrente (%)", key: "thdCurrent", color: REPORT_COLORS.bar },
        { text: "Tensão (%)", key: "thdVoltage", color: REPORT_COLORS.warning },
    ]
        .map((item) => ({ ...item, values: days.series(item.key) }))
        .filter((item) => present(item.values).length > 0)
    if (series.length === 0) return
    const max = Math.max(...series.flatMap((item) => present(item.values)))
    section(
        doc,
        "Distorção harmônica por dia (%)",
        distortionSummary(present(days.series("thdVoltage")), present(days.series("thdCurrent"))),
        series.map((item) => ({ text: item.text, color: item.color, mark: "line" as const })),
        { series, labels: days.labels, axis: { min: 0, max: axisStep(max) * 4 } },
    )
}

function drawNote(doc: PDFKit.PDFDocument, band: VoltageBand | null): void {
    const range = band
        ? `A faixa adequada de tensão é a do Módulo 8 do PRODIST para tensão nominal de ${band.nominal} V, deduzida das medições. A comparação é indicativa e não substitui a apuração oficial, que usa leituras de 10 minutos. `
        : ""
    doc.y += 4
    doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.muted)
    doc.text(`${range}THD é a sigla em inglês para distorção harmônica total.`, MARGIN, doc.y, {
        width: contentWidth(doc),
    })
}

function drawPanorama(doc: PDFKit.PDFDocument, data: PowerQualityDocument): void {
    const cards = panoramaCards(data.quality)
    drawCards(doc, cards.slice(0, 3))
    doc.y -= SECTION_GAP / 2
    drawCards(doc, cards.slice(3))

    const phases = measuredPhases(data.quality, "voltage")
    const band = voltageBand(phases.map((item) => item.avg))
    const days = periodSeries(data)
    if (band) {
        drawPhases(doc, phases, band)
        drawDailyVoltage(doc, days, band)
    }
    drawDailyDistortion(doc, days)
    drawNote(doc, band)
}

/**
 * PDF do relatório de qualidade de energia: indicadores, tensão por fase contra
 * a faixa adequada, gráficos diários e as tabelas do período e de cada dia.
 * Seção sem nenhum dado é omitida.
 *
 * @param data - Documento de qualidade, com as estatísticas do período.
 * @returns O arquivo em bytes.
 */
export function generateQualityPdf(data: PowerQualityDocument): Promise<Buffer> {
    const { doc, done } = openPdf()
    drawCover(doc, data)
    doc.addPage()

    if (data.quality.daily.length === 0) {
        emptyNote(doc, "Sem leituras no período.")
    } else {
        drawPanorama(doc, data)
        doc.addPage()
        drawTables(doc, data.tables)
        doc.y += SECTION_GAP
        for (const note of data.notes) emptyNote(doc, note)
    }

    drawFrameOnContentPages(doc, data)
    doc.end()
    return done
}
