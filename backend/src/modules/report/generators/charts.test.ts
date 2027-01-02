import { afterEach, describe, expect, it, vi } from "vitest"
import { drawColumnChart } from "@/modules/report/generators/charts.js"
import { drawLineChart } from "@/modules/report/generators/lineChart.js"
import { drawTable, openPdf } from "@/modules/report/generators/pdfLayout.js"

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

describe("gráfico de linhas com falhas de leitura", () => {
    it("traça o trecho em aberto antes de preencher o ponto de um dia isolado", () => {
        const { doc } = openPdf()
        const ops: string[] = []
        for (const op of ["lineTo", "stroke", "circle", "fill"] as const) {
            const original = doc[op] as (...args: unknown[]) => PDFKit.PDFDocument
            vi.spyOn(doc, op).mockImplementation((...args: unknown[]) => {
                ops.push(op)
                return original.apply(doc, args)
            })
        }

        drawLineChart(doc, {
            series: [{ color: "#000000", values: [1, 2, 3, null, 2, null, 1, 2] }],
            labels: Array.from({ length: 8 }, () => undefined),
            axis: { min: 0, max: 4 },
        })

        const dot = ops.indexOf("circle")
        const before = ops.slice(0, dot)
        expect(dot).toBeGreaterThan(-1)
        // Os traços da grade vêm antes; o da série precisa fechar o último `lineTo`.
        expect(before.lastIndexOf("stroke")).toBeGreaterThan(before.lastIndexOf("lineTo"))
    })
})

describe("tabela que começa no fim da página", () => {
    const columns = [{ header: "Dia", width: 100, align: "left" as const }]
    const headersDrawn = (startY: (bottom: number) => number, rows: number) => {
        const { doc } = openPdf()
        doc.y = startY(doc.page.height - doc.page.margins.bottom)
        const write = vi.spyOn(doc, "text")
        drawTable(
            doc,
            columns,
            Array.from({ length: rows }, (_, i) => [String(i)]),
        )
        return write.mock.calls.filter((call) => String(call[0]) === "Dia").length
    }

    it("abre a página nova com um só cabeçalho", () => {
        expect(headersDrawn((bottom) => bottom - 2, 2)).toBe(1)
    })

    it("não deixa o cabeçalho sozinho no pé da página", () => {
        expect(headersDrawn((bottom) => bottom - 25, 2)).toBe(1)
    })

    it("repete o cabeçalho quando quebra no meio", () => {
        expect(headersDrawn(() => 100, 60)).toBe(2)
    })
})
