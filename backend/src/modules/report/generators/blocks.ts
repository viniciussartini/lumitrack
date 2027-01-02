import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS } from "@/modules/report/generators/fonts.js"
import { MARGIN, contentWidth, ensureSpace } from "@/modules/report/generators/pdfLayout.js"

// Os blocos que os relatórios compartilham: cartões de indicador e abertura de seção.

export const SECTION_GAP = 14
const CARD_GAP = 8.5
const CARD_PADDING = 8

export interface Card {
    label: string
    value: string
    note: string | null
}

/**
 * Uma fileira de cartões de indicador, de larguras iguais.
 *
 * @param doc - Documento em montagem.
 * @param list - Rótulo, valor e observação de cada cartão.
 */
export function drawCards(doc: PDFKit.PDFDocument, list: Card[]): void {
    const width = (contentWidth(doc) - CARD_GAP * (list.length - 1)) / list.length
    const inner = width - CARD_PADDING * 2
    const height = Math.max(
        ...list.map((card) => {
            doc.font(FONTS.regular).fontSize(9)
            const note = card.note ? doc.heightOfString(card.note, { width: inner }) : 0
            return CARD_PADDING * 2 + 31 + note
        }),
    )
    const top = doc.y
    list.forEach((card, i) => {
        const x = MARGIN + i * (width + CARD_GAP)
        doc.rect(x, top, width, height).lineWidth(0.75).stroke(REPORT_COLORS.cardBorder)
        doc.font(FONTS.bold).fontSize(9.5).fillColor(REPORT_COLORS.accent)
        doc.text(card.label, x + CARD_PADDING, top + CARD_PADDING, { width: inner })
        doc.fontSize(14.5).fillColor(REPORT_COLORS.ink)
        doc.text(card.value, x + CARD_PADDING, top + CARD_PADDING + 12, { width: inner })
        if (card.note) {
            doc.font(FONTS.regular).fontSize(9).fillColor(REPORT_COLORS.muted)
            doc.text(card.note, x + CARD_PADDING, top + CARD_PADDING + 31, { width: inner })
        }
    })
    doc.x = MARGIN
    doc.y = top + height + SECTION_GAP
}

/**
 * Título de uma seção e a frase que a resume.
 *
 * @param doc - Documento em montagem.
 * @param title - Título.
 * @param summary - Frase, quando há o que afirmar.
 * @param bodyHeight - O que precisa caber junto, para o título não ficar sozinho no pé da página.
 */
export function heading(
    doc: PDFKit.PDFDocument,
    title: string,
    summary: string | null,
    bodyHeight: number,
): void {
    ensureSpace(doc, 40 + bodyHeight)
    const width = contentWidth(doc)
    doc.font(FONTS.title).fontSize(16).fillColor(REPORT_COLORS.ink)
    doc.text(title, MARGIN, doc.y, { width })
    if (summary) {
        doc.font(FONTS.regular).fontSize(10).fillColor(REPORT_COLORS.muted)
        doc.text(summary, MARGIN, doc.y + 1, { width })
    }
    doc.y += 4
}
