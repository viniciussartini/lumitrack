import { describe, expect, it } from "vitest"
import {
    billSummary,
    demandSummary,
    groupADailySummary,
    marketSummary,
    peakPriceSummary,
} from "@/modules/report/groupASummaries.js"

const demand = (measuredKw: number | null, postLabel = "Único", contractedKw = 180) => ({
    postLabel,
    contractedKw,
    measuredKw,
    peakAt: null,
})

describe("demandSummary", () => {
    it("excesso dentro da tolerância não tem cobrança", () => {
        expect(demandSummary([demand(183.3)])).toEqual({
            situation: "WITHIN_TOLERANCE",
            headline: "A demanda passou da contratada em 3,3 kW.",
            detail: "O excesso foi de 1,8% e ficou dentro da tolerância de 5%, sem cobrança de ultrapassagem.",
        })
    })

    it("exatamente 5% acima ainda está dentro", () => {
        expect(demandSummary([demand(189)]).situation).toBe("WITHIN_TOLERANCE")
    })

    it("acima de 5% há cobrança", () => {
        expect(demandSummary([demand(198)])).toEqual({
            situation: "CHARGED",
            headline: "A demanda passou da contratada em 18,0 kW.",
            detail: "O excesso foi de 10,0% e passou da tolerância de 5%, e há cobrança de ultrapassagem.",
        })
    })

    it("na Azul vale o posto com o maior excesso, que é nomeado", () => {
        const rows = [demand(210, "Ponta", 200), demand(120, "Fora de ponta", 100)]

        expect(demandSummary(rows).headline).toBe(
            "A demanda fora de ponta passou da contratada em 20,0 kW.",
        )
        expect(demandSummary([demand(210, "Ponta", 200)]).headline).toBe(
            "A demanda na ponta passou da contratada em 10,0 kW.",
        )
    })

    it("sem excesso diz que ficou dentro", () => {
        expect(demandSummary([demand(180)])).toEqual({
            situation: "WITHIN_CONTRACT",
            headline: "A demanda ficou dentro da contratada.",
            detail: null,
        })
    })

    it("com o mês em curso, avisa que a frase vale até a emissão", () => {
        expect(demandSummary([demand(180)], true).headline).toBe(
            "Até a emissão, a demanda ficou dentro da contratada.",
        )
        expect(demandSummary([demand(198)], true).headline).toBe(
            "Até a emissão, a demanda passou da contratada em 18,0 kW.",
        )
    })

    it("sem medição não compara", () => {
        expect(demandSummary([demand(null)]).headline).toBe(
            "Sem medição de 15 minutos completa no mês, não há como comparar a demanda com a contratada.",
        )
    })

    it("com um posto sem medição não afirma que ficou dentro", () => {
        const rows = [demand(100, "Ponta"), demand(null, "Fora de ponta")]

        expect(demandSummary(rows)).toMatchObject({
            situation: "UNMEASURED",
            headline:
                "Falta medição completa em um dos postos, então não há como dizer se a demanda ficou dentro da contratada.",
        })
    })
})

describe("groupADailySummary", () => {
    // 1º de novembro de 2026 é um domingo.
    const week = (sunday: number, others: number) =>
        Array.from({ length: 7 }, (_, i) => ({
            day: new Date(Date.UTC(2026, 10, i + 1)),
            kwhConsumed: i === 0 ? sunday : others,
            complete: true,
        }))

    it("destaca os domingos quando ficam mais de 20% abaixo dos outros dias", () => {
        expect(groupADailySummary(week(755, 1693))).toBe(
            "Aos domingos, o consumo caiu para 755 kWh em média. Nos outros dias, a média foi de 1.693 kWh.",
        )
    })

    it.each([800, 1000, 1300])("com o domingo em %s de 1000, segue a regra geral", (sunday) => {
        expect(groupADailySummary(week(sunday, 1000))).not.toMatch(/domingos/)
        expect(groupADailySummary(week(sunday, 1000))).toMatch(/^O consumo/)
    })

    it("ignora o domingo incompleto", () => {
        const days = week(100, 1000).map((day, i) => ({ ...day, complete: i !== 0 }))

        expect(groupADailySummary(days)).not.toMatch(/domingos/)
    })
})

describe("billSummary", () => {
    it("cita as duas maiores parcelas", () => {
        const parts = [
            { subject: "a demanda", brl: 11 },
            { subject: "o consumo fora de ponta", brl: 57 },
            { subject: "os tributos", brl: 26 },
        ]

        expect(billSummary(parts, 100)).toBe(
            "O consumo fora de ponta e os tributos somam 83% do valor da conta.",
        )
    })

    it("não tem frase com menos de duas parcelas positivas", () => {
        expect(billSummary([{ subject: "a demanda", brl: 10 }], 10)).toBeNull()
        expect(billSummary([], 0)).toBeNull()
    })
})

describe("peakPriceSummary", () => {
    it("compara o preço do kWh nos dois postos", () => {
        expect(peakPriceSummary({ kwh: 100, brl: 99.5 }, { kwh: 1000, brl: 365 })).toBe(
            "O kWh na ponta custou 2,7 vezes o valor do kWh fora de ponta, antes dos tributos.",
        )
    })

    it("não tem frase sem consumo num dos postos", () => {
        expect(peakPriceSummary({ kwh: 0, brl: 0 }, { kwh: 1000, brl: 365 })).toBeNull()
    })
})

describe("marketSummary", () => {
    const month = (number: number, acrBrl: number, aclBrl: number) => ({
        monthStart: new Date(Date.UTC(2026, number - 1, 1)),
        acrBrl,
        aclBrl,
    })

    it("soma o período e diz quanto o livre custou a menos", () => {
        expect(marketSummary([month(7, 100, 90), month(8, 100, 92)])).toBe(
            "De julho a agosto, o mercado livre custou R$\u00a018,00 a menos que o cativo, uma economia de 9,0%.",
        )
    })

    it("diz quando custou a mais", () => {
        expect(marketSummary([month(11, 100, 110)])).toBe(
            "Em novembro, o mercado livre custou R$\u00a010,00 a mais que o cativo, um custo 10,0% maior.",
        )
    })

    it("diz quando custou o mesmo, e não tem frase sem meses", () => {
        expect(marketSummary([month(11, 100, 100)])).toBe(
            "Em novembro, o mercado livre custou o mesmo que o cativo.",
        )
        expect(marketSummary([])).toBeNull()
    })
})
