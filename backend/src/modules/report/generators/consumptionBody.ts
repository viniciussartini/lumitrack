import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import type {
    ReportChildRow,
    ReportData,
    ReportMonthlyExtras,
} from "@/modules/report/report.types.js"
import {
    childrenSummary,
    dailySummary,
    goalSummary,
    isCompleteDay,
    isInProgress,
    MONTH_NAMES,
    monthComparison,
    type SummaryDay,
    unmeasuredKwh,
} from "@/modules/report/summaries.js"
import {
    CHART_HEIGHT,
    drawColumnChart,
    drawLegend,
    type ChartColumn,
    type LegendItem,
} from "@/modules/report/generators/charts.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import {
    capitalize,
    formatBrl,
    formatLocalDay,
    formatNumber,
} from "@/modules/report/generators/format.js"
import {
    MARGIN,
    contentWidth,
    drawTable,
    emptyNote,
    ensureSpace,
} from "@/modules/report/generators/pdfLayout.js"
import { SECTION_GAP, drawCards, heading, type Card } from "@/modules/report/generators/blocks.js"
import { toSaoPauloLocal } from "@/shared/time/localTime.js"
import { DAY_MS } from "@/shared/time/durations.js"

const SHARE_ROW_HEIGHT = 16.5
const shortMonth = (month: number) => MONTH_NAMES[month - 1]!.slice(0, 3)

// Sem leituras não há total nem média a mostrar: zero seria um valor inventado.
const kwhValue = (data: ReportData, value: number): string =>
    data.daily.length > 0 ? `${formatNumber(value)} kWh` : "-"

function consumptionCards(data: ReportData): Card[] {
    const { totalKwh, averageDailyKwh, peakDay } = data.kpis
    return [
        { label: "Consumo total", value: kwhValue(data, totalKwh), note: null },
        { label: "Média diária", value: kwhValue(data, averageDailyKwh), note: null },
        {
            label: "Maior consumo diário",
            value: peakDay ? `${formatNumber(peakDay.kwhConsumed)} kWh` : "-",
            note: peakDay ? `Em ${formatLocalDay(peakDay.day)}` : null,
        },
    ]
}

/**
 * @param data - Conteúdo do relatório.
 * @param costBrl - Custo do mês, quando calculado.
 * @param label - Nome do cartão.
 * @returns O cartão de custo, ou nenhum sem custo ou sem leitura.
 */
export function costCard(data: ReportData, costBrl: number | null, label: string): Card[] {
    if (costBrl === null || data.daily.length === 0) return []
    const { totalKwh } = data.kpis
    const note = totalKwh > 0 ? `${formatBrl(costBrl / totalKwh)} por kWh, em média` : null
    return [{ label, value: formatBrl(costBrl), note }]
}

/**
 * @param goal - Meta do ano, quando há.
 * @returns O cartão do mês do relatório, ou nenhum sem meta ou sem leitura.
 */
export function goalCard(goal: ReportMonthlyExtras["goal"]): Card[] {
    const month = goal?.months.at(-1)
    if (!month || month.kwh === null || month.targetKwh <= 0) return []
    return [
        {
            label: "Meta do mês",
            value: `${formatNumber((month.kwh / month.targetKwh) * 100)}% da meta`,
            note: `${formatNumber(month.kwh, 0)} de ${formatNumber(month.targetKwh, 0)} kWh`,
        },
    ]
}

/**
 * @param data - Conteúdo do relatório.
 * @param monthly - Dados do mês.
 * @returns O cartão de consumo total, com a comparação com o mês anterior.
 */
export function totalCard(data: ReportData, monthly: ReportMonthlyExtras): Card {
    const inProgress = isInProgress(data)
    return {
        label: "Consumo total",
        value: kwhValue(data, data.kpis.totalKwh),
        note: data.daily.length > 0 ? monthComparison(monthly.variationPercent, inProgress) : null,
    }
}

function monthlyCards(data: ReportData, monthly: ReportMonthlyExtras): Card[] {
    const { averageDailyKwh, peakDay } = data.kpis
    const average: Card = {
        label: "Média diária",
        value: kwhValue(data, averageDailyKwh),
        note: peakDay
            ? `Maior: ${formatNumber(peakDay.kwhConsumed)} kWh, em ${formatLocalDay(peakDay.day)}`
            : null,
    }
    return [
        totalCard(data, monthly),
        ...costCard(data, monthly.costBrl, "Custo do mês"),
        average,
        ...goalCard(monthly.goal),
    ]
}

/**
 * Todos os dias do período, com ou sem leitura, na convenção de dia local nos
 * getters UTC.
 *
 * @param period - Período do relatório.
 * @param period.from - Início, inclusivo.
 * @param period.to - Fim, exclusivo.
 * @returns Os dias, em ordem.
 */
export function periodDays(period: { from: Date; to: Date }): Date[] {
    const first = toSaoPauloLocal(period.from)
    const last = toSaoPauloLocal(new Date(period.to.getTime() - 1))
    const start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate())
    const count = Math.floor((last.getTime() - start) / DAY_MS) + 1
    return Array.from({ length: count }, (_, i) => new Date(start + i * DAY_MS))
}

/**
 * Em janelas curtas o eixo marca o dia 1 e os múltiplos de 5; nas longas, o
 * começo de cada mês.
 *
 * @param day - Dia da posição.
 * @param index - Posição no eixo.
 * @param total - Quantidade de posições.
 * @returns O rótulo, ou `undefined` quando a posição fica sem.
 */
export function dayLabel(day: Date, index: number, total: number): string | undefined {
    const dayOfMonth = day.getUTCDate()
    if (total > 62) return dayOfMonth === 1 ? shortMonth(day.getUTCMonth() + 1) : undefined
    if (index === 0 && dayOfMonth !== 1) return formatLocalDay(day).slice(0, 5)
    return dayOfMonth === 1 || dayOfMonth % 5 === 0 ? String(dayOfMonth) : undefined
}

/** O que muda no gráfico diário de um relatório para outro. */
export interface DailyChartStyle {
    summary: (days: SummaryDay[]) => string | null
    /** As séries da legenda; a média entra depois delas. */
    legend: LegendItem[]
    colorOf: (day: Date) => string
}

const PLAIN_DAYS = (scope: "mês" | "período"): DailyChartStyle => ({
    summary: (days) => dailySummary(days, scope),
    legend: [{ text: "Consumo do dia (kWh)", color: REPORT_COLORS.bar, mark: "box" }],
    colorOf: () => REPORT_COLORS.bar,
})

/**
 * Seção do consumo por dia: a frase, a legenda e o gráfico com a média.
 *
 * @param doc - Documento em montagem.
 * @param data - Conteúdo do relatório.
 * @param style - Frase, legenda e cor de cada dia.
 */
export function drawDailyChart(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    style: DailyChartStyle = PLAIN_DAYS(data.monthly ? "mês" : "período"),
): void {
    if (data.daily.length === 0) {
        heading(doc, "Consumo por dia", null, 14)
        emptyNote(doc, "Sem leituras no período.")
        doc.y += SECTION_GAP
        return
    }
    const summary = style.summary(
        data.daily.map((row) => ({
            day: row.day,
            kwhConsumed: row.kwhConsumed,
            complete: isCompleteDay(row.day, data.period, data.generatedAt),
        })),
    )
    heading(doc, "Consumo por dia", summary, 14 + CHART_HEIGHT)
    drawLegend(doc, [
        ...style.legend,
        {
            text: `Média diária: ${formatNumber(data.kpis.averageDailyKwh)} kWh`,
            color: REPORT_COLORS.ink,
            mark: "dashed",
        },
    ])

    const byDay = new Map(data.daily.map((row) => [row.day.getTime(), row.kwhConsumed]))
    const days = periodDays(data.period)
    const max = data.kpis.peakDay?.day.getTime()
    const columns = days.map((day, i): ChartColumn => {
        const value = byDay.get(day.getTime()) ?? null
        const label = dayLabel(day, i, days.length)
        return {
            value,
            color: style.colorOf(day),
            ...(label && { label }),
            ...(day.getTime() === max && value !== null && { valueLabel: formatNumber(value) }),
        }
    })
    drawColumnChart(doc, columns, data.kpis.averageDailyKwh)
    doc.y += SECTION_GAP
}

interface ShareRow {
    name: string
    kwh: number | null
    share: number | null
    color: string
}

function shareRows(data: ReportData, rows: ReportChildRow[]): ShareRow[] {
    const result: ShareRow[] = rows.map((row) => ({
        name: row.name,
        kwh: row.kwhConsumed,
        share: row.sharePercent,
        color: REPORT_COLORS.bar,
    }))
    const rest = unmeasuredKwh(data.kpis.totalKwh, rows)
    if (rest !== null) {
        result.push({
            name: "Demais consumos",
            kwh: rest,
            share: (rest / data.kpis.totalKwh) * 100,
            color: REPORT_COLORS.other,
        })
    }
    return result
}

function shareColumns(doc: PDFKit.PDFDocument) {
    const width = contentWidth(doc)
    return {
        name: { x: MARGIN, width: width * 0.33 },
        bar: { x: MARGIN + width * 0.33, width: width * 0.33 },
        kwh: { x: MARGIN + width * 0.66, width: width * 0.18 },
        share: { x: MARGIN + width * 0.84, width: width * 0.16 },
    }
}

// Escreve uma linha de texto da tabela e devolve o topo dela.
function shareLine(
    doc: PDFKit.PDFDocument,
    cells: [name: string, kwh: string, share: string],
    style: { bold: boolean; color: string },
): number {
    const columns = shareColumns(doc)
    const y = doc.y
    doc.font(style.bold ? FONTS.bold : FONTS.regular)
        .fontSize(9.5)
        .fillColor(style.color)
    const options = { height: 12, ellipsis: true }
    doc.text(cells[0], columns.name.x + 4, y + 4, { ...options, width: columns.name.width - 8 })
    for (const [text, column] of [
        [cells[1], columns.kwh],
        [cells[2], columns.share],
    ] as const) {
        doc.text(text, column.x, y + 4, { ...options, width: column.width - 4, align: "right" })
    }
    doc.y = y + SHARE_ROW_HEIGHT
    return y
}

function shareRule(doc: PDFKit.PDFDocument, color: string, weight: number): void {
    doc.moveTo(MARGIN, doc.y)
        .lineTo(MARGIN + contentWidth(doc), doc.y)
        .lineWidth(weight)
        .stroke(color)
}

function drawShareTable(doc: PDFKit.PDFDocument, firstHeader: string, data: ReportData): void {
    const rows = shareRows(data, data.children!.rows)
    const scale = Math.max(...rows.map((row) => row.kwh ?? 0))
    const { bar } = shareColumns(doc)
    const header = () => {
        shareLine(doc, [firstHeader, "Consumo (kWh)", "Participação"], {
            bold: true,
            color: REPORT_COLORS.accent,
        })
        shareRule(doc, REPORT_COLORS.accentRule, 1.5)
    }

    header()
    for (const row of rows) {
        if (doc.y + SHARE_ROW_HEIGHT > doc.page.height - doc.page.margins.bottom) {
            doc.addPage()
            header()
        }
        const cells: [string, string, string] = [
            row.name,
            row.kwh === null ? "-" : formatNumber(row.kwh),
            row.share === null ? "-" : `${formatNumber(row.share)}%`,
        ]
        const y = shareLine(doc, cells, { bold: false, color: REPORT_COLORS.text })
        if (row.kwh !== null && row.kwh > 0) {
            const length = (row.kwh / scale) * (bar.width - 8)
            doc.rect(bar.x, y + 4.5, length, 8).fill(row.color)
        }
        shareRule(doc, REPORT_COLORS.rule, 0.5)
    }
    ensureSpace(doc, SHARE_ROW_HEIGHT)
    const share = data.kpis.totalKwh > 0 ? "100%" : "-"
    shareLine(doc, ["Total", formatNumber(data.kpis.totalKwh), share], {
        bold: true,
        color: REPORT_COLORS.text,
    })
}

/**
 * Consumo por ambiente ou dispositivo, quando o alvo tem filhos.
 *
 * @param doc - Documento em montagem.
 * @param data - Conteúdo do relatório.
 * @param rooms - Como o relatório chama as divisões da propriedade.
 */
export function drawChildren(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    rooms: "Ambientes" | "Áreas" = "Ambientes",
): void {
    if (!data.children) return
    const { rows } = data.children
    const kind = data.children.kind === "Ambientes" ? rooms : data.children.kind
    const noun = kind.toLowerCase().slice(0, -1)
    const measured = rows.some((row) => row.kwhConsumed !== null)
    heading(
        doc,
        `Consumo por ${noun}`,
        childrenSummary(kind, rows),
        measured ? SHARE_ROW_HEIGHT * 3 : 14,
    )
    if (rows.length === 0) emptyNote(doc, `Nenhum item em ${kind.toLowerCase()}.`)
    // Sem nenhum filho medido a frase já diz tudo, e a tabela seria só de traços.
    else if (measured) {
        drawShareTable(doc, noun.charAt(0).toUpperCase() + noun.slice(1), data)
    }
    doc.y += SECTION_GAP
}

/**
 * Consumo e meta mês a mês, quando há meta e leitura.
 *
 * @param doc - Documento em montagem.
 * @param data - Conteúdo do relatório.
 */
export function drawGoal(doc: PDFKit.PDFDocument, data: ReportData): void {
    const goal = data.monthly?.goal
    if (!goal) return
    // Nenhum mês com leitura: não há o que comparar com a meta.
    if (goal.months.every((month) => month.kwh === null)) return
    const summary = goalSummary(goal.months, isInProgress(data))

    heading(doc, `Consumo e meta em ${goal.year}`, summary, 14 + CHART_HEIGHT)
    const current = goal.months.at(-1)!.month
    drawLegend(doc, [
        {
            text: `${capitalize(MONTH_NAMES[current - 1]!)} (kWh)`,
            color: REPORT_COLORS.bar,
            mark: "box",
        },
        ...(goal.months.length > 1
            ? [
                  {
                      text: "Meses anteriores (kWh)",
                      color: REPORT_COLORS.barSoft,
                      mark: "box" as const,
                  },
              ]
            : []),
        { text: "Meta do mês", color: REPORT_COLORS.ink, mark: "line" },
    ])
    drawColumnChart(
        doc,
        goal.months.map((month) => ({
            value: month.kwh,
            color: month.month === current ? REPORT_COLORS.bar : REPORT_COLORS.barSoft,
            label: shortMonth(month.month),
            boldLabel: month.month === current,
            target: month.targetKwh,
        })),
    )
}

/**
 * Tabela do consumo diário, em página própria.
 *
 * @param doc - Documento em montagem.
 * @param data - Conteúdo do relatório.
 */
export function drawDailyTable(doc: PDFKit.PDFDocument, data: ReportData): void {
    // Sem leituras, a seção do gráfico já avisou.
    if (data.daily.length === 0) return
    doc.addPage()
    heading(doc, "Consumo diário", null, 0)
    const width = contentWidth(doc)
    drawTable(
        doc,
        [
            { header: "Dia", width: width * 0.3, align: "left" },
            { header: "Consumo (kWh)", width: width * 0.35, align: "right" },
            { header: "Potência média (W)", width: width * 0.35, align: "right" },
        ],
        data.daily.map((row) => [
            formatLocalDay(row.day),
            formatNumber(row.kwhConsumed),
            formatNumber(row.avgPowerW, 0),
        ]),
        ["Total", formatNumber(data.kpis.totalKwh), ""],
    )
}

/**
 * Miolo dos relatórios de consumo e mensal: indicadores, consumo por dia, por
 * ambiente ou dispositivo, meta no ano (só no mensal) e a tabela diária. Cada
 * seção abre com a frase que a resume, e o bloco sem dado é omitido ou diz que
 * não há.
 *
 * @param doc - Documento já na primeira página de conteúdo.
 * @param data - Conteúdo do relatório.
 */
export function drawConsumptionBody(doc: PDFKit.PDFDocument, data: ReportData): void {
    drawCards(doc, data.monthly ? monthlyCards(data, data.monthly) : consumptionCards(data))
    drawDailyChart(doc, data)
    drawChildren(doc, data)
    drawGoal(doc, data)
    drawDailyTable(doc, data)
}
