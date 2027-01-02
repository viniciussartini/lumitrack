import PDFDocument from "pdfkit"
import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS, registerReportFonts } from "@/modules/report/generators/fonts.js"

export const MARGIN = 48
// O topo guarda o cabeçalho e o pé, o rodapé: o conteúdo não entra neles.
const CONTENT_TOP = 108
const CONTENT_BOTTOM = 64
const ROW_HEIGHT = 18

export interface Column {
    header: string
    width: number
    align: "left" | "right"
    /** O texto desta coluna quebra em várias linhas, em vez de terminar em reticências. */
    wrap?: boolean
}

/**
 * Largura útil da página, entre as margens.
 *
 * @param doc - Documento em montagem.
 * @returns A largura em pontos.
 */
export function contentWidth(doc: PDFKit.PDFDocument): number {
    return doc.page.width - MARGIN * 2
}

/**
 * Passa para a próxima página quando o bloco não cabe no que resta desta.
 *
 * @param doc - Documento em montagem.
 * @param height - Altura do bloco, em pontos.
 */
export function ensureSpace(doc: PDFKit.PDFDocument, height: number): void {
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage()
}

/**
 * Abre uma seção, com o espaçamento antes e depois.
 *
 * @param doc - Documento em montagem.
 * @param title - Título da seção.
 */
export function sectionTitle(doc: PDFKit.PDFDocument, title: string): void {
    doc.moveDown(1)
    doc.fontSize(16).font(FONTS.title).fillColor(REPORT_COLORS.ink).text(title)
    doc.moveDown(0.4)
}

// O título de coluna que não cabe numa linha quebra, em vez de terminar em reticências.
function headerHeight(doc: PDFKit.PDFDocument, columns: Column[]): number {
    doc.fontSize(9).font(FONTS.bold)
    const tallest = Math.max(
        ...columns.map((column) => doc.heightOfString(column.header, { width: column.width - 8 })),
    )
    return Math.max(ROW_HEIGHT, Math.ceil(tallest) + 8)
}

// A linha cresce para caber a célula mais alta das colunas que quebram.
function rowHeightOf(doc: PDFKit.PDFDocument, columns: Column[], cells: string[]): number {
    doc.fontSize(9).font(FONTS.regular)
    const heights = columns.map((column, i) =>
        column.wrap ? doc.heightOfString(cells[i] ?? "", { width: column.width - 8 }) + 7 : 0,
    )
    return Math.max(ROW_HEIGHT, Math.ceil(Math.max(...heights)))
}

function drawTableRow(
    doc: PDFKit.PDFDocument,
    columns: Column[],
    cells: string[],
    y: number,
    bold: boolean,
    color?: string,
    rowHeight = ROW_HEIGHT,
): void {
    // Linha em negrito com cor própria é a de totais, que não leva o traço do cabeçalho.
    const header = bold && !color
    let x = MARGIN
    doc.fontSize(9)
        .font(bold ? FONTS.bold : FONTS.regular)
        .fillColor(color ?? (bold ? REPORT_COLORS.accent : REPORT_COLORS.text))
    columns.forEach((column, i) => {
        doc.text(cells[i] ?? "", x + 4, y + 4, {
            width: column.width - 8,
            align: column.align,
            // Com a altura de uma linha, o texto longo termina em reticências.
            height: rowHeight - ROW_HEIGHT + 12,
            ellipsis: true,
        })
        x += column.width
    })
    doc.moveTo(MARGIN, y + rowHeight)
        .lineTo(MARGIN + contentWidth(doc), y + rowHeight)
        .lineWidth(header ? 0.8 : 0.3)
        .stroke(header ? REPORT_COLORS.accentRule : REPORT_COLORS.rule)
}

/**
 * Quebra de página manual: repete o cabeçalho da tabela na página nova, para uma tabela
 * de 92 linhas continuar legível.
 *
 * @param doc - Documento em montagem.
 * @param columns - Título, largura e alinhamento de cada coluna.
 * @param rows - Células já formatadas.
 * @param total - Linha de totais, em negrito, ao final.
 */
export function drawTable(
    doc: PDFKit.PDFDocument,
    columns: Column[],
    rows: string[][],
    total?: string[],
): void {
    const pageBottom = doc.page.height - doc.page.margins.bottom
    let y = doc.y
    const headers = columns.map((c) => c.header)
    const headHeight = headerHeight(doc, columns)
    const drawHeader = (): void => {
        drawTableRow(doc, columns, headers, y, true, undefined, headHeight)
        y += headHeight
    }

    const startPageIfNeeded = (height = ROW_HEIGHT): void => {
        if (y + height > pageBottom) {
            doc.addPage()
            y = doc.page.margins.top
            drawHeader()
        }
    }

    // O cabeçalho não fica sozinho no pé da página: vai junto com a primeira linha.
    const firstHeight = rows[0] ? rowHeightOf(doc, columns, rows[0]) : ROW_HEIGHT
    if (y + headHeight + firstHeight > pageBottom) {
        doc.addPage()
        y = doc.page.margins.top
    }
    drawHeader()
    for (const row of rows) {
        const height = rowHeightOf(doc, columns, row)
        startPageIfNeeded(height)
        drawTableRow(doc, columns, row, y, false, undefined, height)
        y += height
    }
    if (total) {
        startPageIfNeeded()
        drawTableRow(doc, columns, total, y, true, REPORT_COLORS.text)
        y += ROW_HEIGHT
    }
    doc.x = MARGIN
    doc.y = y
}

/**
 * Escreve o aviso que ocupa o lugar de uma seção sem dados.
 *
 * @param doc - Documento em montagem.
 * @param message - Aviso.
 */
export function emptyNote(doc: PDFKit.PDFDocument, message: string): void {
    doc.fontSize(9).font(FONTS.regular).fillColor(REPORT_COLORS.faint).text(message)
    doc.font(FONTS.regular).fillColor(REPORT_COLORS.text)
}

/**
 * Abre um documento A4 com as fontes do relatório e páginas em buffer (o
 * rodapé paginado precisa voltar às páginas já escritas).
 *
 * @returns O documento e a promessa do arquivo pronto, resolvida em `doc.end()`.
 */
export function openPdf(): { doc: PDFKit.PDFDocument; done: Promise<Buffer> } {
    const doc = new PDFDocument({
        size: "A4",
        margins: { top: CONTENT_TOP, bottom: CONTENT_BOTTOM, left: MARGIN, right: MARGIN },
        bufferPages: true,
    })
    registerReportFonts(doc)
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))

    const done = new Promise<Buffer>((resolve, reject) => {
        doc.on("end", () => resolve(Buffer.concat(chunks)))
        doc.on("error", reject)
    })
    return { doc, done }
}
