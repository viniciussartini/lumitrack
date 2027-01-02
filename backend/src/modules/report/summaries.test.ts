import { describe, expect, it } from "vitest"
import {
    childrenSummary,
    dailySummary,
    goalSummary,
    isCompleteDay,
    monthComparison,
    unmeasuredKwh,
} from "@/modules/report/summaries.js"

// Dia local: a data vai nos getters UTC.
const day = (dayOfMonth: number, kwhConsumed: number, complete = true) => ({
    day: new Date(Date.UTC(2026, 10, dayOfMonth)),
    kwhConsumed,
    complete,
})

const child = (name: string, kwhConsumed: number | null, sharePercent: number | null) => ({
    name,
    kwhConsumed,
    sharePercent,
})

describe("isCompleteDay", () => {
    const period = {
        from: new Date("2026-11-01T03:00:00.000Z"),
        to: new Date("2026-12-01T03:00:00.000Z"),
    }
    const now = new Date("2026-11-20T15:00:00.000Z")
    const local = (dayOfMonth: number) => new Date(Date.UTC(2026, 10, dayOfMonth))

    it("aceita o dia inteiro dentro do período e já encerrado", () => {
        expect(isCompleteDay(local(1), period, now)).toBe(true)
        expect(isCompleteDay(local(19), period, now)).toBe(true)
    })

    it("recusa o dia em curso", () => {
        expect(isCompleteDay(local(20), period, now)).toBe(false)
    })

    it("recusa o dia que o período corta no começo ou no fim", () => {
        const cut = {
            from: new Date("2026-11-01T15:00:00.000Z"),
            to: new Date("2026-11-10T15:00:00.000Z"),
        }

        expect(isCompleteDay(local(1), cut, now)).toBe(false)
        expect(isCompleteDay(local(10), cut, now)).toBe(false)
        expect(isCompleteDay(local(2), cut, now)).toBe(true)
    })
})

describe("dailySummary", () => {
    it("diz que variou pouco quando a faixa não passa de 20% da média", () => {
        expect(dailySummary([day(1, 41.8), day(2, 43), day(3, 44.4)], "mês")).toBe(
            "O consumo variou pouco no mês: ficou entre 41,8 e 44,4 kWh por dia.",
        )
    })

    it("no limite exato de 20% ainda é pouca variação", () => {
        expect(dailySummary([day(1, 90), day(2, 110)], "período")).toMatch(/variou pouco/)
    })

    it("acima de 20% dá a faixa e o dia do maior consumo", () => {
        expect(dailySummary([day(1, 10), day(5, 30), day(6, 20)], "mês")).toBe(
            "O consumo foi de 10,0 a 30,0 kWh por dia. O maior foi em 05/11.",
        )
    })

    it("deixa os dias incompletos fora da faixa e avisa", () => {
        expect(dailySummary([day(1, 8, false), day(2, 43), day(3, 44)], "período")).toBe(
            "O consumo variou pouco no período: ficou entre 43,0 e 44,0 kWh por dia, sem contar os dias incompletos.",
        )
        expect(dailySummary([day(1, 99, false), day(2, 10), day(3, 30)], "mês")).toBe(
            "O consumo foi de 10,0 a 30,0 kWh por dia, sem contar os dias incompletos. O maior foi em 03/11.",
        )
    })

    it("não tem frase com menos de dois dias completos", () => {
        expect(dailySummary([], "mês")).toBeNull()
        expect(dailySummary([day(1, 10), day(2, 20, false)], "mês")).toBeNull()
    })
})

describe("childrenSummary", () => {
    it("aponta a maior parcela entre os medidos", () => {
        const rows = [
            child("Cozinha", 20, 20),
            child("Chuveiro", 30.8, 30.8),
            child("Sala", null, null),
            child("Quarto", 5, 5),
        ]

        expect(childrenSummary("Ambientes", rows)).toBe(
            "Chuveiro respondeu por 30,8% do consumo, a maior parcela entre os ambientes medidos.",
        )
    })

    it("com um só medido, para na porcentagem", () => {
        const rows = [child("Forno", 12, 40), child("Freezer", null, null)]

        expect(childrenSummary("Dispositivos", rows)).toBe("Forno respondeu por 40,0% do consumo.")
    })

    it("diz que não há divisão quando nenhum tem leitura", () => {
        expect(childrenSummary("Dispositivos", [child("Forno", null, null)])).toBe(
            "Nenhum dispositivo tem leitura no período, então não há divisão do consumo.",
        )
    })

    it("não tem frase sem itens ou sem participação calculável", () => {
        expect(childrenSummary("Ambientes", [])).toBeNull()
        expect(childrenSummary("Ambientes", [child("Sala", 0, null)])).toBeNull()
    })
})

describe("childrenSummary no Grupo A", () => {
    it("chama as divisões de áreas, no feminino", () => {
        expect(childrenSummary("Áreas", [child("Galpão", 60, 60), child("Pátio", 40, 40)])).toBe(
            "Galpão respondeu por 60,0% do consumo, a maior parcela entre as áreas medidas.",
        )
        expect(childrenSummary("Áreas", [child("Galpão", null, null)])).toBe(
            "Nenhuma área tem leitura no período, então não há divisão do consumo.",
        )
    })
})

describe("unmeasuredKwh", () => {
    it("é o total menos os medidos", () => {
        expect(unmeasuredKwh(100, [child("Sala", 60, 60), child("Quarto", null, null)])).toBe(40)
    })

    it.each([100, 120, 99.96])("não existe quando os medidos somam %s de 100", (measured) => {
        expect(unmeasuredKwh(100, [child("Sala", measured, null)])).toBeNull()
    })
})

describe("goalSummary", () => {
    const month = (number: number, kwh: number | null, targetKwh = 100) => ({
        month: number,
        kwh,
        targetKwh,
    })

    it("todos abaixo, contando o igual à meta", () => {
        expect(goalSummary([month(1, 90), month(2, 100), month(3, 80)])).toBe(
            "Todos os meses de janeiro a março ficaram abaixo da meta.",
        )
    })

    it("todos acima", () => {
        expect(goalSummary([month(1, 101), month(2, 130)])).toBe(
            "Todos os meses de janeiro a fevereiro ficaram acima da meta.",
        )
    })

    it("no caso misto, conta e nomeia os que passaram", () => {
        expect(goalSummary([month(1, 90), month(2, 101), month(3, 102), month(4, 70)])).toBe(
            "2 dos 4 meses ficaram acima da meta: fevereiro e março.",
        )
        expect(goalSummary([month(1, 90), month(2, 101)])).toBe(
            "1 dos 2 meses ficou acima da meta: fevereiro.",
        )
        expect(goalSummary([month(1, 101), month(2, 101), month(3, 101), month(4, 1)])).toBe(
            "3 dos 4 meses ficaram acima da meta: janeiro, fevereiro e março.",
        )
    })

    it("deixa de fora o mês sem leitura", () => {
        expect(goalSummary([month(1, null), month(2, 90), month(3, null)])).toBe(
            "Fevereiro ficou abaixo da meta.",
        )
    })

    it("deixa o mês em curso fora, porque o parcial não se compara com a meta inteira", () => {
        expect(goalSummary([month(1, 120), month(2, 5)], true)).toBe("Janeiro ficou acima da meta.")
        expect(goalSummary([month(1, 5)], true)).toBeNull()
    })

    it("não cita intervalo de meses quando há um mês sem leitura no meio", () => {
        expect(goalSummary([month(1, 90), month(2, null), month(3, 80)])).toBe(
            "Os 2 meses com leitura ficaram abaixo da meta.",
        )
    })

    it("não tem frase sem nenhum mês com leitura", () => {
        expect(goalSummary([month(1, null)])).toBeNull()
    })
})

describe("monthComparison", () => {
    it.each([
        [-4, "4,0% menor que no mês anterior"],
        [12.35, "12,4% maior que no mês anterior"],
        [0, "O mesmo consumo do mês anterior"],
        [-0.04, "O mesmo consumo do mês anterior"],
    ])("variação %s", (variation, expected) => {
        expect(monthComparison(variation, false)).toBe(expected)
    })

    it("não compara sem mês anterior nem com o mês em curso", () => {
        expect(monthComparison(null, false)).toBeNull()
        expect(monthComparison(-4, true)).toBeNull()
    })
})
