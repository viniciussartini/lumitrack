import { describe, expect, it } from "vitest"
import {
    dailyVoltageSummary,
    distortionSummary,
    voltageBand,
    voltageSummary,
    type PhaseVoltage,
} from "@/modules/report/qualitySummaries.js"

const band = voltageBand([220])!

const phase = (name: PhaseVoltage["phase"], min = 218, max = 223): PhaseVoltage => ({
    phase: name,
    min,
    max,
})

describe("faixa adequada de tensão", () => {
    it("deduz a tensão nominal da média medida", () => {
        expect(voltageBand([126, 128, 127])).toEqual({ nominal: 127, min: 117, max: 133 })
        expect(voltageBand([219, 221])).toEqual({ nominal: 220, min: 202, max: 231 })
        expect(voltageBand([169.9])?.nominal).toBe(127)
        expect(voltageBand([170])?.nominal).toBe(220)
    })

    it("uma fase perdida não rebaixa a faixa das outras", () => {
        expect(voltageBand([220, 220, 0])?.nominal).toBe(220)
    })

    it("sem medição não há faixa", () => {
        expect(voltageBand([])).toBeNull()
    })
})

describe("resumo da tensão por fase", () => {
    it("diz que as fases ficaram dentro, inclusive nos limites", () => {
        expect(voltageSummary([phase("A", 202, 231), phase("B"), phase("C")], band)).toBe(
            "As três fases ficaram dentro da faixa adequada, de 202 a 231 V.",
        )
        expect(voltageSummary([phase("A"), phase("B")], band)).toBe(
            "As duas fases ficaram dentro da faixa adequada, de 202 a 231 V.",
        )
        expect(voltageSummary([phase("A")], band)).toBe(
            "A tensão ficou dentro da faixa adequada, de 202 a 231 V.",
        )
    })

    it("cita a fase que saiu, com os valores dela", () => {
        expect(voltageSummary([phase("A"), phase("B", 201.9, 223), phase("C")], band)).toBe(
            "A fase B saiu da faixa adequada, de 202 a 231 V: foi de 201,9 a 223,0 V.",
        )
    })

    it("com várias fora, junta os extremos delas", () => {
        expect(voltageSummary([phase("A", 199), phase("B"), phase("C", 220, 233)], band)).toBe(
            "As fases A e C saíram da faixa adequada, de 202 a 231 V: a tensão nelas foi de 199,0 a 233,0 V.",
        )
    })

    it("com uma fase só medida, não fala em fase", () => {
        expect(voltageSummary([phase("A", 199)], band)).toBe(
            "A tensão saiu da faixa adequada, de 202 a 231 V: foi de 199,0 a 223,0 V.",
        )
        expect(voltageSummary([], band)).toBeNull()
    })
})

describe("resumo da tensão média por dia", () => {
    it("informa de quanto a quanto foi", () => {
        expect(dailyVoltageSummary([220.8, 221.4, 221])).toBe(
            "A média diária variou de 220,8 a 221,4 V.",
        )
        expect(dailyVoltageSummary([221.01, 220.99])).toBe("A média diária ficou em 221,0 V.")
        expect(dailyVoltageSummary([221])).toBeNull()
    })
})

describe("resumo da distorção harmônica", () => {
    it("diz que ficou estável até 20% da média, inclusive", () => {
        expect(distortionSummary([2.3, 2.3], [9, 11])).toBe(
            "A distorção se manteve estável, tanto na tensão quanto na corrente.",
        )
        expect(distortionSummary([2.3, 2.4], [])).toBe("A distorção da tensão se manteve estável.")
    })

    it("quando uma varia mais, informa os extremos das duas", () => {
        expect(distortionSummary([2.3, 2.3], [5, 15])).toBe(
            "A média diária da distorção foi de 2,3% na tensão e de 5,0% a 15,0% na corrente.",
        )
    })

    it("com menos de dois dias, não afirma nada", () => {
        expect(distortionSummary([2.3], [9])).toBeNull()
    })
})
