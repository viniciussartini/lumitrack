import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import { axisStep } from "@/modules/report/generators/charts.js"
import type { ReportData, ReportMonthlyExtras } from "@/modules/report/report.types.js"

const days = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
        day: new Date(Date.UTC(2026, 10, i + 1)),
        kwhConsumed: 43,
        avgPowerW: 1790,
    }))

const monthlyExtras: ReportMonthlyExtras = {
    costBrl: 686.07,
    previousMonthKwh: 1350,
    variationPercent: -4,
    goal: {
        year: 2026,
        months: Array.from({ length: 11 }, (_, i) => ({
            month: i + 1,
            kwh: 1290,
            targetKwh: 1328,
        })),
    },
}

const report = (overrides: Partial<ReportData> = {}): ReportData => ({
    type: "MONTHLY",
    generatedAt: new Date("2026-12-27T23:04:22.000Z"),
    target: { kind: "Propriedade", name: "Casa das Acácias" },
    property: { name: "Casa das Acácias", distributorName: "Celesc", tariffLabel: "Grupo B · B1" },
    period: {
        from: new Date("2026-11-01T03:00:00.000Z"),
        to: new Date("2026-12-01T03:00:00.000Z"),
    },
    kpis: {
        totalKwh: 1290,
        averageDailyKwh: 43,
        peakDay: { day: new Date(Date.UTC(2026, 10, 5)), kwhConsumed: 43 },
    },
    daily: days(30),
    children: {
        kind: "Ambientes",
        rows: [
            { name: "Chuveiro", kwhConsumed: 390, sharePercent: 30.2 },
            { name: "Varanda", kwhConsumed: null, sharePercent: null },
        ],
    },
    monthly: monthlyExtras,
    ...overrides,
})

async function render(data: ReportData): Promise<{ texts: string[]; pages: number }> {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(data)
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

afterEach(() => vi.restoreAllMocks())

describe("relatório mensal", () => {
    it("traz indicadores, as três seções com a frase de cada uma e a tabela diária", async () => {
        const { texts, pages } = await render(report())

        expect(pages).toBe(3)
        expect(texts).toEqual(
            expect.arrayContaining([
                "4,0% menor que no mês anterior",
                "R$\u00a00,53 por kWh, em média",
                "Maior: 43,0 kWh, em 05/11/2026",
                "97,1% da meta",
                "1.290 de 1.328 kWh",
                "Consumo por dia",
                "O consumo variou pouco no mês: ficou entre 43,0 e 43,0 kWh por dia.",
                "Chuveiro respondeu por 30,2% do consumo.",
                "Demais consumos",
                "Consumo e meta em 2026",
                "Todos os meses de janeiro a novembro ficaram abaixo da meta.",
                "Consumo diário",
                "Total",
            ]),
        )
    })

    it("sem meta, sem custo e sem mês anterior, omite os blocos", async () => {
        const { texts } = await render(
            report({
                monthly: {
                    costBrl: null,
                    previousMonthKwh: 0,
                    variationPercent: null,
                    goal: null,
                },
            }),
        )

        expect(texts).not.toContain("Meta do mês")
        expect(texts).not.toContain("Custo do mês")
        expect(texts.some((text) => text.includes("mês anterior"))).toBe(false)
        expect(texts.some((text) => text.startsWith("Consumo e meta"))).toBe(false)
    })

    it("com o mês em curso, não compara com o anterior", async () => {
        const { texts } = await render(
            report({ generatedAt: new Date("2026-11-20T12:00:00.000Z") }),
        )

        expect(texts.some((text) => text.includes("mês anterior"))).toBe(false)
    })

    it("sem leituras, diz que não há e não inventa valor nem página", async () => {
        const { texts, pages } = await render(
            report({
                daily: [],
                kpis: { totalKwh: 0, averageDailyKwh: 0, peakDay: null },
                children: null,
                monthly: {
                    costBrl: 0,
                    previousMonthKwh: 10,
                    variationPercent: -100,
                    goal: null,
                },
            }),
        )

        expect(pages).toBe(2)
        expect(texts).toContain("Sem leituras no período.")
        expect(texts).toContain("-")
        expect(texts).not.toContain("0,0 kWh")
        expect(texts).not.toContain("Custo do mês")
        expect(texts).not.toContain("Consumo diário")
    })
})

describe("relatório de consumo", () => {
    it("traz o panorama e a tabela diária, sem os blocos do mês", async () => {
        const { texts } = await render(report({ type: "CONSUMPTION", monthly: null }))

        expect(texts).toContain("Maior consumo diário")
        expect(texts).toContain("Em 05/11/2026")
        expect(texts).toContain("Consumo diário")
        expect(texts).not.toContain("Meta do mês")
    })

    it("com muitos ambientes e um ano de dias, pagina sem perder linhas", async () => {
        const rows = Array.from({ length: 60 }, (_, i) => ({
            name: `Ambiente ${i}`,
            kwhConsumed: 10,
            sharePercent: 1,
        }))
        const { texts } = await render(
            report({
                type: "CONSUMPTION",
                monthly: null,
                period: {
                    from: new Date("2026-01-01T03:00:00.000Z"),
                    to: new Date("2027-01-01T03:00:00.000Z"),
                },
                children: { kind: "Ambientes", rows },
            }),
        )

        expect(texts).toContain("Ambiente 59")
        expect(texts).toContain("jan")
    })
})

describe("axisStep", () => {
    it.each([
        [44.4, 15],
        [1549, 400],
        [0.9, 0.25],
        [0, 1],
    ])("para o máximo %s usa passos de %s", (max, step) => {
        expect(axisStep(max)).toBeCloseTo(step)
    })
})
