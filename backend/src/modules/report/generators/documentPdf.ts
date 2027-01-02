import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { drawCover, drawFrameOnContentPages } from "@/modules/report/generators/frame.js"
import type { ReportCell, ReportDocument, ReportTable } from "@/modules/report/report.types.js"
import {
    contentWidth,
    drawTable,
    emptyNote,
    openPdf,
    sectionTitle,
    type Column,
} from "@/modules/report/generators/pdfLayout.js"
import { formatNumber } from "@/modules/report/generators/format.js"

/**
 * Texto de uma célula no PDF: número com as casas pedidas e ausência como "-".
 *
 * @param cell - Célula do documento.
 * @returns O texto impresso.
 */
export function formatCell(cell: ReportCell): string {
    if (cell === null) return "-"
    if (typeof cell === "string") return cell
    if (typeof cell === "number") return formatNumber(cell, 0)
    return cell.value === null ? "-" : formatNumber(cell.value, cell.digits)
}

// Colunas de texto levam mais largura que as numéricas: peso 2 contra 1. Em
// tabela com muitas colunas a folga do texto diminui, para os títulos numéricos
// não quebrarem no meio da palavra.
function tableColumns(doc: PDFKit.PDFDocument, table: ReportTable): Column[] {
    const textWeight = table.columns.length > 6 ? 1.3 : 2
    const weights = table.columns.map((column) => (column.align === "left" ? textWeight : 1))
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return table.columns.map((column, i) => ({
        header: column.header,
        align: column.align,
        width: (contentWidth(doc) * (weights[i] ?? 1)) / total,
    }))
}

function drawSummary(doc: PDFKit.PDFDocument, data: ReportDocument): void {
    doc.fontSize(9)
    for (const line of data.summary) {
        doc.font(FONTS.bold)
            .fillColor(REPORT_COLORS.faint)
            .text(`${line.label}: `, { continued: true })
        doc.font(FONTS.regular).fillColor(REPORT_COLORS.text).text(formatCell(line.value))
    }
}

/**
 * As tabelas de um relatório, cada uma com o seu título; tabela sem linhas
 * mostra o aviso dela.
 *
 * @param doc - Documento em montagem.
 * @param tables - Tabelas prontas.
 */
export function drawTables(doc: PDFKit.PDFDocument, tables: ReportTable[]): void {
    for (const table of tables) {
        sectionTitle(doc, table.title)
        if (table.rows.length === 0) {
            emptyNote(doc, table.emptyNote)
            continue
        }
        drawTable(
            doc,
            tableColumns(doc, table),
            table.rows.map((row) => row.map(formatCell)),
        )
    }
}

function drawNotes(doc: PDFKit.PDFDocument, notes: string[]): void {
    if (notes.length === 0) return
    doc.moveDown(1)
    for (const note of notes) emptyNote(doc, note)
}

/**
 * PDF A4 dos relatórios de resumo e tabelas (alertas, qualidade de energia e
 * demanda), com a mesma capa, cabeçalho e rodapé dos demais e tabelas paginadas.
 *
 * @param data - Relatório já montado.
 * @returns O arquivo em bytes.
 */
export function generateDocumentPdf(data: ReportDocument): Promise<Buffer> {
    const { doc, done } = openPdf()

    drawCover(doc, data)
    doc.addPage()
    drawSummary(doc, data)
    drawTables(doc, data.tables)
    drawNotes(doc, data.notes)
    drawFrameOnContentPages(doc, data)

    doc.end()
    return done
}
