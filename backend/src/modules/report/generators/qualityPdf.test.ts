import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import type { PowerQualityStats } from "@/modules/meter/meter-quality.js"
import { buildPowerQualityDocument } from "@/modules/report/documents/powerQualityDocument.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import type { ReportBase } from "@/modules/report/report.types.js"

const base: ReportBase = {
    type: "POWER_QUALITY",
    generatedAt: new Date("2026-12-27T23:04:22.000Z"),
    target: { kind: "Propriedade", name: "Casa" },
    property: { name: "Casa", distributorName: "Celesc", tariffLabel: "Grupo B · B1" },
    period: {
        from: new Date("2026-11-01T03:00:00.000Z"),
        to: new Date("2026-11-04T03:00:00.000Z"),
    },
}

const stat = (min: number, avg: number, max: number) => ({ min, avg, max })

const stats: PowerQualityStats = {
    period: {
        avgVoltagePhaseA: stat(218.2, 220.2, 222.2),
        avgVoltagePhaseB: stat(219.5, 221.5, 223.5),
        avgThdVoltagePhaseB: stat(2.1, 2.3, 2.9),
    },
    daily: [1, 2, 3].map((day) => ({
        day: new Date(Date.UTC(2026, 10, day)),
        averages: { voltage: 220 + day / 10, thdVoltage: 2.3 },
    })),
}

async function render(quality: PowerQualityStats) {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(buildPowerQualityDocument(base, quality))
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

afterEach(() => vi.restoreAllMocks())

describe("relatório de qualidade de energia em PDF", () => {
    it("traz indicadores, tensão contra a faixa, gráficos e tabelas", async () => {
        const { texts, pages } = await render(stats)

        expect(pages).toBe(3)
        expect(texts).toEqual(
            expect.arrayContaining([
                "Dias com leituras",
                "220,9 V",
                "De 218,2 a 223,5 V no período",
                "Máximo de 2,90%, na fase B",
                "As duas fases ficaram dentro da faixa adequada, de 202 a 231 V.",
                "Faixa adequada para 220 V",
                "A média diária variou de 220,1 a 220,3 V.",
                "A distorção da tensão se manteve estável.",
                "Resumo do período por fase",
                "Média diária",
            ]),
        )
    })

    it("grandeza que o medidor não fornece aparece como '-', nunca como zero", async () => {
        const { texts } = await render(stats)

        expect(texts).not.toContain("0,00 Hz")
        expect(texts).not.toContain("0,000")
        expect(texts).toContain("Frequência média")
        expect(texts).toContain("-")
    })

    it("sem tensão nem distorção, omite as seções delas", async () => {
        const { texts } = await render({
            period: { avgFrequencyHz: stat(59.9, 60, 60.1) },
            daily: [{ day: new Date("2026-11-01T00:00:00Z"), averages: { frequency: 60 } }],
        })

        expect(texts).toContain("60,00 Hz")
        expect(texts).not.toContain("Tensão por fase")
        expect(texts).not.toContain("Distorção harmônica por dia (%)")
    })

    it("sem leituras, sai só a capa e o aviso", async () => {
        const { texts, pages } = await render({ period: {}, daily: [] })

        expect(pages).toBe(2)
        expect(texts).toContain("Sem leituras no período.")
    })
})
