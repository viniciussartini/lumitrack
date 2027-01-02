import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { LOGO_GRADIENT, LOGO_PATH, LOGO_VIEWBOX } from "@/shared/pdf/logo.js"
import type { ReportBase } from "@/modules/report/report.types.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import {
    formatInstantDateTime,
    formatPeriodLabel,
    reportTitle,
} from "@/modules/report/generators/format.js"
import { MARGIN, contentWidth } from "@/modules/report/generators/pdfLayout.js"
import { APP_TIMEZONE } from "@/shared/time/appTimezone.js"

// Medidas em pontos: são as da cópia de design, feita em pixels, vezes 0,75.
const COVER_PADDING = 54
const COLUMN_GAP = 24
const HEADER_TOP = 42
const HEADER_RULE_Y = 92
const FOOTER_RULE_Y = 794

const COVER_WORDMARK = ["#8fb0d6", "#a9c6a2", "#e2ef8f"] as const
const HEADER_WORDMARK = ["#5980a6", "#96b18f", "#d4e277"] as const

function drawLogo(doc: PDFKit.PDFDocument, x: number, y: number, width: number): void {
    doc.save()
    doc.translate(x, y).scale(width / LOGO_VIEWBOX.width)
    const gradient = doc.linearGradient(...LOGO_GRADIENT.from, ...LOGO_GRADIENT.to)
    for (const [offset, color] of LOGO_GRADIENT.stops) gradient.stop(offset, color)
    doc.path(LOGO_PATH).fill(gradient)
    doc.restore()
}

// "Lumi" numa cor só e "Track" em degradê.
function drawWordmark(
    doc: PDFKit.PDFDocument,
    at: { x: number; y: number; size: number },
    lumiColor: string,
    trackColors: readonly [string, string, string],
): void {
    doc.font(FONTS.bold).fontSize(at.size)
    const lumiWidth = doc.widthOfString("Lumi")
    const gradient = doc.linearGradient(
        at.x + lumiWidth,
        at.y,
        at.x + lumiWidth + doc.widthOfString("Track"),
        at.y,
    )
    trackColors.forEach((color, i) => gradient.stop(i / 2, color))

    doc.fillColor(lumiColor).text("Lumi", at.x, at.y, { lineBreak: false })
    doc.fill(gradient).text("Track", at.x + lumiWidth, at.y, { lineBreak: false })
}

/**
 * O período como a capa o chama: o mês por extenso nos relatórios mensais e o
 * intervalo de datas nos demais.
 *
 * @param data - Cabeçalho do relatório.
 * @returns O texto.
 */
export function coverPeriodLabel(data: ReportBase): string {
    if (data.type !== "MONTHLY" && data.type !== "DEMAND") {
        return formatPeriodLabel(data.period.from, data.period.to)
    }
    const month = data.period.from.toLocaleDateString("pt-BR", {
        timeZone: APP_TIMEZONE,
        month: "long",
        year: "numeric",
    })
    return month.charAt(0).toUpperCase() + month.slice(1)
}

const emissionLabel = (data: ReportBase): string =>
    formatInstantDateTime(data.generatedAt).replace(", ", " às ")

// Os dados do pé da capa, em duas colunas. Área e dispositivo entram com o próprio nome.
function coverFields(data: ReportBase): [label: string, value: string][] {
    const target: [string, string][] =
        data.target.kind === "Propriedade"
            ? []
            : [[data.target.kind === "Área" ? "Ambiente" : "Dispositivo", data.target.name]]
    return [
        ["Propriedade", data.property.name],
        ...target,
        ["Distribuidora", data.property.distributorName ?? "-"],
        ["Enquadramento tarifário", data.property.tariffLabel],
        ...(data.coverDetails ?? []),
        ["Emitido em", emissionLabel(data)],
    ]
}

// Desenha de baixo para cima e devolve o topo do bloco, para o título assentar sobre ele.
function drawCoverFields(doc: PDFKit.PDFDocument, data: ReportBase): number {
    const fields = coverFields(data)
    const columnWidth = (doc.page.width - COVER_PADDING * 2 - COLUMN_GAP) / 2
    const rows = Array.from({ length: Math.ceil(fields.length / 2) }, (_, i) =>
        fields.slice(i * 2, i * 2 + 2),
    )
    doc.font(FONTS.bold).fontSize(13.5)
    const heights = rows.map(
        (row) =>
            15 +
            Math.max(...row.map(([, value]) => doc.heightOfString(value, { width: columnWidth }))),
    )
    const top =
        doc.page.height -
        COVER_PADDING -
        heights.reduce((sum, height) => sum + height, 0) -
        15 * (rows.length - 1)

    let y = top
    rows.forEach((row, i) => {
        row.forEach(([label, value], column) => {
            const x = COVER_PADDING + column * (columnWidth + COLUMN_GAP)
            doc.font(FONTS.regular).fontSize(10.5).fillColor(REPORT_COLORS.coverLabel)
            doc.text(label, x, y, { width: columnWidth })
            doc.font(FONTS.bold).fontSize(13.5).fillColor(REPORT_COLORS.white)
            doc.text(value, x, y + 15, { width: columnWidth })
        })
        y += heights[i]! + 15
    })
    return top
}

/**
 * Capa, na primeira página do documento: marca, título, período e os dados do
 * alvo.
 *
 * @param doc - Documento recém-aberto.
 * @param data - Cabeçalho do relatório.
 */
export function drawCover(doc: PDFKit.PDFDocument, data: ReportBase): void {
    const { width, height, margins } = doc.page
    // A capa ocupa a folha toda: sem isto, o texto do pé abriria outra página.
    const bottomMargin = margins.bottom
    margins.bottom = 0

    doc.rect(0, 0, width, height).fill(REPORT_COLORS.ink)
    doc.save()
    doc.fillOpacity(0.2)
    drawLogo(doc, width - 308, -72, 420)
    doc.restore()
    drawLogo(doc, COVER_PADDING, COVER_PADDING, 48)
    drawWordmark(
        doc,
        { x: COVER_PADDING + 60, y: COVER_PADDING + 9, size: 30 },
        REPORT_COLORS.white,
        COVER_WORDMARK,
    )

    const textWidth = width - COVER_PADDING * 2
    const fieldsTop = drawCoverFields(doc, data)
    const lineY = fieldsTop - 18
    doc.moveTo(COVER_PADDING, lineY)
        .lineTo(width - COVER_PADDING, lineY)
        .lineWidth(0.75)
        .stroke(REPORT_COLORS.coverLine)

    const periodY = lineY - 54 - 20
    doc.font(FONTS.regular).fontSize(16.5).fillColor(REPORT_COLORS.coverPeriod)
    doc.text(coverPeriodLabel(data), COVER_PADDING, periodY, { width: textWidth })

    const title = data.headings?.title ?? reportTitle(data.type)
    const titleOptions = { width: 450, lineGap: -6 }
    doc.font(FONTS.title).fontSize(48).fillColor(REPORT_COLORS.white)
    const titleY = periodY - 15 - doc.heightOfString(title, titleOptions)
    doc.text(title, COVER_PADDING, titleY, titleOptions)

    const ruleY = titleY - 15 - 4.5
    doc.rect(COVER_PADDING, ruleY, 54, 4.5).fill(REPORT_COLORS.lime)
    doc.font(FONTS.bold).fontSize(12).fillColor(REPORT_COLORS.coverLabel)
    doc.text(data.headings?.kicker ?? "MONITORAMENTO DE ENERGIA", COVER_PADDING, ruleY - 15 - 14, {
        characterSpacing: 1.7,
        lineBreak: false,
    })

    margins.bottom = bottomMargin
    doc.fillColor(REPORT_COLORS.text)
}

function drawHeader(doc: PDFKit.PDFDocument, data: ReportBase): void {
    doc.font(FONTS.title).fontSize(21).fillColor(REPORT_COLORS.ink)
    doc.text(data.headings?.header ?? reportTitle(data.type), MARGIN, HEADER_TOP, {
        lineBreak: false,
    })

    doc.font(FONTS.regular).fontSize(10.5).fillColor(REPORT_COLORS.muted)
    doc.text(
        `${data.target.name}, ${formatPeriodLabel(data.period.from, data.period.to)}`,
        MARGIN,
        HEADER_TOP + 28,
        { width: 360, height: 13, ellipsis: true },
    )

    const right = doc.page.width - MARGIN
    doc.font(FONTS.bold).fontSize(15)
    const wordmarkX = right - doc.widthOfString("LumiTrack")
    drawWordmark(
        doc,
        { x: wordmarkX, y: HEADER_TOP + 4, size: 15 },
        REPORT_COLORS.ink,
        HEADER_WORDMARK,
    )
    drawLogo(doc, wordmarkX - 27, HEADER_TOP, 21)

    doc.moveTo(MARGIN, HEADER_RULE_Y)
        .lineTo(right, HEADER_RULE_Y)
        .lineWidth(1.5)
        .stroke(REPORT_COLORS.ink)
}

function drawFooter(doc: PDFKit.PDFDocument, data: ReportBase, page: string): void {
    doc.moveTo(MARGIN, FOOTER_RULE_Y)
        .lineTo(doc.page.width - MARGIN, FOOTER_RULE_Y)
        .lineWidth(0.75)
        .stroke(REPORT_COLORS.rule)
    doc.font(FONTS.regular).fontSize(8.5).fillColor(REPORT_COLORS.faint)
    doc.text(`Emitido em ${emissionLabel(data)}`, MARGIN, FOOTER_RULE_Y + 8, { lineBreak: false })
    doc.text(page, MARGIN, FOOTER_RULE_Y + 8, {
        width: contentWidth(doc),
        align: "right",
        lineBreak: false,
    })
}

/**
 * Cabeçalho e rodapé em todas as páginas depois da capa, já com o total de
 * páginas. Precisa de `bufferPages` para voltar às páginas escritas.
 *
 * @param doc - Documento com a capa e o conteúdo.
 * @param data - Cabeçalho do relatório.
 */
export function drawFrameOnContentPages(doc: PDFKit.PDFDocument, data: ReportBase): void {
    const { start, count } = doc.bufferedPageRange()
    for (let i = start + 1; i < start + count; i++) {
        doc.switchToPage(i)
        const bottomMargin = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        drawHeader(doc, data)
        drawFooter(doc, data, `Página ${i + 1} de ${count}`)
        doc.page.margins.bottom = bottomMargin
    }
}
