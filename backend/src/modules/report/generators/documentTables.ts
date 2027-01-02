import {
    contentWidth,
    drawTable,
    emptyNote,
    sectionTitle,
    type Column,
} from "@/modules/report/generators/pdfLayout.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import type { ReportCell, ReportTable } from "@/modules/report/report.types.js"

/**
 * Texto de uma célula no PDF: número com as casas pedidas e ausência como "-".
 *
 * @param cell - Célula do documento.
 * @returns O texto impresso.
 */
function formatCell(cell: ReportCell): string {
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
