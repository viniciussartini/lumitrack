import { afterEach, describe, expect, it, vi } from "vitest"
import { drawColumnChart } from "@/modules/report/generators/charts.js"
import { openPdf } from "@/modules/report/generators/pdfLayout.js"

afterEach(() => vi.restoreAllMocks())

describe("eixo do gráfico de colunas", () => {
    it("reserva largura para o número inteiro, sem quebrá-lo em duas linhas", () => {
        const { doc } = openPdf()
        const write = vi.spyOn(doc, "text")

        drawColumnChart(doc, [{ value: 75_000, color: "#000000" }])

        const labels = write.mock.calls.map((call) => {
            const [text, x, y, options] = call as unknown as [
                string,
                number,
                number,
                PDFKit.Mixins.TextOptions,
            ]
            return { text, x, y, options }
        })
        expect(labels.map((label) => label.text)).toContain("80.000")
        for (const label of labels) {
            expect(label.options.width).toBeGreaterThan(doc.widthOfString(label.text))
        }
    })
})
