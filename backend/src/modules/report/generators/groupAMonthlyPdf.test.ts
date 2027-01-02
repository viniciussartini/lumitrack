import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import { buildGroupAContent } from "@/modules/report/groupAContent.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import type { MarketMonth, ReportData } from "@/modules/report/report.types.js"
import type { PropertyResponse } from "@/modules/property/property.repository.js"
import type { DistributorResponse } from "@/modules/distributor/distributor.repository.js"
import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"
import type { MeterDemandRollupResponse } from "@/modules/meter/meter-demand-rollup.repository.js"

const property = {
    tariffGroup: "GROUP_A",
    tariffModality: "GREEN",
    contractingEnvironment: "ACL",
    contractedDemandKw: 180,
} as PropertyResponse

const distributor = { peakWindowStartHour: 18, peakWindowEndHour: 21 } as DistributorResponse

const breakdown: GroupABreakdown = {
    contractedDemandKw: 180,
    demandByPost: [],
    demandBrl: 3000,
    ultrapassagemBrl: 0,
    energyByPost: [
        { post: "PEAK", kwhConsumed: 100, brl: 100 },
        { post: "OFF_PEAK", kwhConsumed: 900, brl: 450 },
    ],
    ereByWindow: [],
    ereBrl: 0,
    flagBrl: 0,
    taxesBrl: 1000,
    publicLightingFeeBrl: 50,
}

const rollup = (kw: number) =>
    ({
        post: "OFF_PEAK",
        maxAvgPowerW: kw * 1000,
        windowEndAt: new Date("2026-11-25T22:54:13.000Z"),
    }) as MeterDemandRollupResponse

// De domingo (01/11) a quarta, com a queda no domingo.
const daily = [300, 1000, 1000, 1000].map((kwhConsumed, i) => ({
    day: new Date(Date.UTC(2026, 10, 1 + i)),
    kwhConsumed,
    avgPowerW: kwhConsumed * 40,
}))

interface Options {
    measuredKw?: number
    withoutBill?: boolean
    subject?: PropertyResponse
    market?: MarketMonth[]
}

const month = (index: number, acrBrl: number, aclBrl: number): MarketMonth => ({
    monthStart: new Date(Date.UTC(2026, index, 1)),
    acrBrl,
    aclBrl,
})

function content(options: Options) {
    const { measuredKw = 183.3, withoutBill = false, subject = property, market = [] } = options
    const bill = withoutBill ? { costBrl: null } : { costBrl: 4600, breakdown }
    const data: ReportData = {
        type: "MONTHLY",
        generatedAt: new Date("2026-12-27T23:04:22.000Z"),
        target: { kind: "Propriedade", name: "Galpão" },
        property: { name: "Galpão", distributorName: "Celesc", tariffLabel: "Grupo A · A4" },
        period: {
            from: new Date("2026-11-01T03:00:00.000Z"),
            to: new Date("2026-12-01T03:00:00.000Z"),
        },
        kpis: { totalKwh: 3300, averageDailyKwh: 110, peakDay: null },
        daily,
        children: null,
        monthly: {
            costBrl: bill.costBrl,
            previousMonthKwh: 0,
            variationPercent: null,
            goal: null,
        },
    }
    return {
        ...data,
        ...buildGroupAContent(subject, {
            distributor,
            rollups: [rollup(measuredKw)],
            bill,
            market,
        }),
    }
}

async function render(options: Options = {}) {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(content(options))
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

afterEach(() => vi.restoreAllMocks())

describe("relatório mensal do Grupo A em PDF", () => {
    it("traz a capa própria, o panorama, a demanda, a ponta e os postos", async () => {
        const { texts, pages } = await render()

        expect(pages).toBe(5)
        expect(texts).toEqual(
            expect.arrayContaining([
                "CLIENTES DO GRUPO A",
                "Relatório mensal de energia · Grupo A",
                "Horária Verde",
                "Mercado livre (ACL)",
                "180 kW",
                "Total da conta",
                "101,8% da contratada",
                "100,0 kWh, das 18h às 21h",
                "A demanda passou da contratada em 3,3 kW.",
                "Aos domingos, o consumo caiu para 300 kWh em média. Nos outros dias, a média foi de 1.000 kWh.",
                "Divisão da conta",
                "Horário de ponta",
                "O kWh na ponta custou 2,0 vezes o valor do kWh fora de ponta, antes dos tributos.",
                "Na modalidade Verde, há uma só demanda contratada para todos os horários.",
            ]),
        )
    })

    it("dentro da contratada, não abre aviso de demanda", async () => {
        const { texts } = await render({ measuredKw: 150 })

        expect(texts).not.toContain("A demanda ficou dentro da contratada.")
        expect(texts).toContain("Demanda contratada e medida")
    })

    it("sem a conta, diz que o custo fica de fora e omite os postos", async () => {
        const { texts } = await render({ withoutBill: true })

        expect(texts).toContain(
            "Não foi possível calcular a conta com o cadastro atual da propriedade, então custo, composição e comparação ficam de fora.",
        )
        expect(texts).not.toContain("Total da conta")
        expect(texts).not.toContain("Divisão da conta")
        expect(texts).not.toContain("Consumo e custo por posto")
    })

    it("sem demanda contratada no cadastro, omite a seção de demanda", async () => {
        const subject = { ...property, contractedDemandKw: null }
        const { texts } = await render({ subject, withoutBill: true })

        expect(texts).not.toContain("Demanda contratada")
        expect(texts).not.toContain("Demanda contratada e medida")
        expect(texts).toContain("Horário de ponta")
    })

    it("mostra a composição da conta da maior parcela para a menor", async () => {
        const { texts } = await render()

        expect(texts).toContain("Composição da conta")
        expect(texts).toContain("A demanda e os tributos somam 87% do valor da conta.")
        expect(texts.indexOf("Demanda")).toBeGreaterThan(-1)
        expect(texts.indexOf("Consumo fora de ponta")).toBeLessThan(
            texts.indexOf("Iluminação pública (CIP)"),
        )
        expect(texts).not.toContain("Mercado livre e mercado cativo")
        expect(texts).not.toContain("Economia no mercado livre")
    })

    it("no mercado livre, traz o cartão de economia e a comparação do ano", async () => {
        const { texts, pages } = await render({
            market: [month(9, 5000, 4500), month(10, 5000, 4600)],
        })

        expect(pages).toBe(5)
        expect(texts).toEqual(
            expect.arrayContaining([
                "Economia no mercado livre",
                "8,0% em relação ao cativo",
                "De outubro a novembro, o mercado livre custou R$\u00a0900,00 a menos que o cativo, uma economia de 9,0%.",
                "Mês de 2026",
                "Outubro",
                "9.100,00",
            ]),
        )
    })

    it("quando o livre saiu mais caro, o cartão diz isso", async () => {
        const { texts } = await render({ market: [month(10, 4000, 4600)] })

        expect(texts).toContain("Custo a mais no mercado livre")
        expect(texts).toContain("15,0% acima do cativo")
    })

    it("sem contrato no mês do relatório, compara os anteriores e não abre o cartão", async () => {
        const { texts } = await render({ market: [month(8, 5000, 4500)] })

        expect(texts).toContain("Mercado livre e mercado cativo")
        expect(texts).not.toContain("Economia no mercado livre")
    })
})
