import { REPORT_COLORS } from "@/shared/pdf/brand.js"
import { FONTS } from "@/modules/report/generators/fonts.js"

export interface Segment {
    /** Largura relativa. */
    size: number
    color: string
    /** Escrito dentro do trecho, quando cabe. */
    label?: string
}

const GAP = 1.5

/**
 * Barra única dividida em trechos proporcionais.
 *
 * @param doc - Documento em montagem.
 * @param segments - Trechos, da esquerda para a direita.
 * @param box - Posição e tamanho da barra.
 * @param box.x - Borda esquerda.
 * @param box.y - Topo.
 * @param box.width - Largura.
 * @param box.height - Altura.
 */
export function drawStackedBar(
    doc: PDFKit.PDFDocument,
    segments: Segment[],
    box: { x: number; y: number; width: number; height: number },
): void {
    const total = segments.reduce((sum, segment) => sum + segment.size, 0)
    if (total <= 0) return
    let x = box.x
    doc.font(FONTS.bold).fontSize(8.5)
    for (const segment of segments) {
        const width = (segment.size / total) * box.width
        if (width <= 0) continue
        doc.rect(x, box.y, Math.max(width - GAP, 0.5), box.height).fill(segment.color)
        if (segment.label && doc.widthOfString(segment.label) + 8 <= width) {
            doc.fillColor(REPORT_COLORS.white)
            doc.text(segment.label, x + 5, box.y + box.height / 2 - 5, { lineBreak: false })
        }
        x += width
    }
}
