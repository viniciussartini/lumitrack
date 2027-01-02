import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import { buildAlertsDocument } from "@/modules/report/documents/alertsDocument.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import { coverPeriodLabel } from "@/modules/report/generators/frame.js"
import type { ReportBase, ReportContent } from "@/modules/report/report.types.js"

const base: ReportBase = {
    type: "ALERTS",
    generatedAt: new Date("2026-12-27T23:04:22.000Z"),
    target: { kind: "Propriedade", name: "Casa das Acácias" },
    property: { name: "Casa das Acácias", distributorName: "Celesc", tariffLabel: "Grupo B · B1" },
    period: {
        from: new Date("2026-11-01T03:00:00.000Z"),
        to: new Date("2026-12-01T03:00:00.000Z"),
    },
}

const consumption: ReportContent = {
    ...base,
    type: "MONTHLY",
    kpis: { totalKwh: 10, averageDailyKwh: 1, peakDay: null },
    daily: [],
    children: null,
    monthly: null,
}

// O relatório de alertas serve de documento com uma tabela do tamanho que se quiser.
const tables = (rows: number): ReportContent =>
    buildAlertsDocument(
        base,
        Array.from({ length: rows }, (_, i) => ({
            alertName: `linha ${i}`,
            referencePowerKw: 5,
            tolerancePercent: 10,
            onlyAbove: false,
            startedAt: base.period.from,
            endedAt: base.period.from,
            durationSeconds: 60,
            minPowerW: 1,
            avgPowerW: 1,
            maxPowerW: 1,
        })),
    )

// O texto sai em código de glifo no arquivo; o que se confere é o que foi pedido ao documento.
async function render(content: ReportContent): Promise<{ texts: string[]; pages: number }> {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(content)
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

afterEach(() => vi.restoreAllMocks())

describe("moldura do relatório", () => {
    it.each([
        ["consumo e mensal", consumption],
        ["tabelas", tables(3)],
    ])("%s: capa, cabeçalho e rodapé numerado, sem página em branco", async (_, content) => {
        const { texts, pages } = await render(content)

        expect(pages).toBe(2)
        expect(texts).toContain("MONITORAMENTO DE ENERGIA")
        expect(texts).toContain("Enquadramento tarifário")
        expect(texts).toContain("Casa das Acácias, 01/11/2026 a 30/11/2026")
        expect(texts).toContain("Emitido em 27/12/2026 às 20:04:22")
        expect(texts).toContain("Página 2 de 2")
        expect(texts).not.toContain("Página 1 de 2")
    })

    it("numera todas as páginas de uma tabela longa", async () => {
        const { texts, pages } = await render(tables(100))

        const numbered = texts.filter((text) => text.startsWith("Página "))
        expect(pages).toBeGreaterThan(3)
        expect(numbered).toEqual(
            Array.from({ length: pages - 1 }, (_, i) => `Página ${i + 2} de ${pages}`),
        )
    })

    it("identifica na capa a área ou o dispositivo do relatório", async () => {
        const { texts } = await render({
            ...tables(1),
            target: { kind: "Área", name: "Cozinha" },
        })

        expect(texts).toContain("Ambiente")
        expect(texts).toContain("Cozinha")
    })
})

describe("coverPeriodLabel", () => {
    it("escreve o mês por extenso no mensal e o intervalo nos demais", () => {
        expect(coverPeriodLabel({ ...base, type: "MONTHLY" })).toBe("Novembro de 2026")
        expect(coverPeriodLabel(base)).toBe("01/11/2026 a 30/11/2026")
    })
})
