import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import { buildDemandDocument } from "@/modules/report/documents/demandDocument.js"
import { generateReportCsv } from "@/modules/report/generators/reportCsv.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import type { DemandRow, ReportBase } from "@/modules/report/report.types.js"

const base: ReportBase = {
    type: "DEMAND",
    generatedAt: new Date("2026-12-27T23:04:22.000Z"),
    target: { kind: "Propriedade", name: "Galpão Industrial" },
    property: { name: "Galpão Industrial", distributorName: "Celesc", tariffLabel: "Grupo A · A4" },
    period: {
        from: new Date("2026-11-01T03:00:00.000Z"),
        to: new Date("2026-12-01T03:00:00.000Z"),
    },
}

const row = (measuredKw: number | null, postLabel = "Único", contractedKw = 180): DemandRow => ({
    postLabel,
    contractedKw,
    measuredKw,
    peakAt: measuredKw === null ? null : new Date("2026-11-25T22:54:13.000Z"),
})

async function render(rows: DemandRow[]) {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(buildDemandDocument(base, "Verde", rows))
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

afterEach(() => vi.restoreAllMocks())

describe("relatório de demanda em PDF", () => {
    it("diz que houve ultrapassagem e que ficou dentro da tolerância", async () => {
        const { texts, pages } = await render([row(183.3)])

        expect(pages).toBe(2)
        expect(texts).toEqual(
            expect.arrayContaining([
                "Modalidade tarifária",
                "A demanda passou da contratada em 3,3 kW.",
                " O excesso foi de 1,8% e ficou dentro da tolerância de 5%, sem cobrança de ultrapassagem.",
                "O pico do mês foi de 183,3 kW, em 25/11/2026 às 19:54:13.",
                "Folga até o limite de tolerância",
                "5,7 kW",
                "Dentro da tolerância",
                "Medida: 183,3 kW",
                "Tolerância: 189 kW",
            ]),
        )
    })

    it("acima da tolerância, troca a folga pelo quanto passou dela", async () => {
        const { texts } = await render([row(198)])

        expect(texts).toContain("Acima do limite de tolerância")
        expect(texts).toContain("9,0 kW")
        expect(texts).toContain("Acima da tolerância")
    })

    it("desenha os dois postos da Azul", async () => {
        const { texts } = await render([row(150, "Ponta", 160), row(170, "Fora de ponta", 180)])

        expect(texts).toContain("A demanda ficou dentro da contratada.")
        expect(texts.filter((text) => text.startsWith("Medida: "))).toHaveLength(2)
    })

    it("sem medição, não inventa valor", async () => {
        const { texts, pages } = await render([row(null)])

        expect(pages).toBe(2)
        expect(texts).not.toContain("0,0 kW")
        expect(texts.some((text) => text.startsWith("Medida: "))).toBe(false)
        expect(texts.some((text) => text.startsWith("O pico"))).toBe(false)
        expect(texts.some((text) => text.startsWith("Sem medição"))).toBe(true)
    })

    it("com um posto sem medição e o outro dentro, os cartões não afirmam nada", async () => {
        const { texts } = await render([row(150, "Ponta", 160), row(null, "Fora de ponta", 180)])

        expect(texts).not.toContain("0,0 kW")
        expect(texts).not.toContain("0")
        expect(texts.filter((text) => text === "-").length).toBeGreaterThanOrEqual(3)
    })

    it("o CSV não muda", () => {
        const csv = generateReportCsv(buildDemandDocument(base, "Verde", [row(183.3)])).toString()

        expect(csv).toContain("Modalidade;Verde")
        expect(csv).toContain("Ultrapassou")
    })
})
