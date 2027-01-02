import { formatNumber } from "@/modules/report/generators/format.js"

// As frases do relatório de qualidade de energia. Como nas demais, `null` omite a frase.

/** Abaixo desta média de tensão medida, a instalação é de 127 V. */
const LOW_VOLTAGE_LIMIT = 170

/** Faixa adequada de tensão em regime permanente, por tensão nominal (PRODIST, Módulo 8). */
const ADEQUATE_BANDS = {
    127: { min: 117, max: 133 },
    220: { min: 202, max: 231 },
} as const

/** Diferença entre o maior e o menor dia, sobre a média, até onde a distorção é estável. */
const STEADY_RANGE = 0.2

export interface VoltageBand {
    nominal: 127 | 220
    min: number
    max: number
}

/** Extremos de tensão de uma fase medida no período. */
export interface PhaseVoltage {
    phase: "A" | "B" | "C"
    min: number
    max: number
}

/**
 * A faixa adequada que vale para a instalação. O cadastro não guarda a tensão
 * nominal, então ela é deduzida da maior média entre as fases: uma fase perdida, em 0 V,
 * não pode rebaixar a faixa das outras.
 *
 * @param averages - Média de cada fase medida.
 * @returns A faixa, ou `null` sem nenhuma medição.
 */
export function voltageBand(averages: number[]): VoltageBand | null {
    if (averages.length === 0) return null
    const nominal = Math.max(...averages) < LOW_VOLTAGE_LIMIT ? 127 : 220
    return { nominal, ...ADEQUATE_BANDS[nominal] }
}

const listPhases = (phases: PhaseVoltage[]): string => {
    const names = phases.map((item) => item.phase)
    return names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`
}

/**
 * Diz se a tensão ficou na faixa adequada e, quando não, quais fases saíram.
 *
 * @param phases - Fases medidas.
 * @param band - Faixa que vale para a instalação.
 * @returns A frase, ou `null` sem nenhuma fase.
 */
export function voltageSummary(phases: PhaseVoltage[], band: VoltageBand): string | null {
    if (phases.length === 0) return null
    const range = `da faixa adequada, de ${band.min} a ${band.max} V`
    const outside = phases.filter((item) => item.min < band.min || item.max > band.max)

    if (outside.length === 0) {
        const inside = `dentro ${range}.`
        if (phases.length === 1) return `A tensão ficou ${inside}`
        return `As ${phases.length === 2 ? "duas" : "três"} fases ficaram ${inside}`
    }

    const min = formatNumber(Math.min(...outside.map((item) => item.min)))
    const max = formatNumber(Math.max(...outside.map((item) => item.max)))
    const values = `de ${min} a ${max} V`
    if (phases.length === 1) return `A tensão saiu ${range}: foi ${values}.`
    return outside.length === 1
        ? `A fase ${listPhases(outside)} saiu ${range}: foi ${values}.`
        : `As fases ${listPhases(outside)} saíram ${range}: a tensão nelas foi ${values}.`
}

const extremes = (values: number[]) => ({
    min: formatNumber(Math.min(...values)),
    max: formatNumber(Math.max(...values)),
})

/**
 * @param values - Tensão média de cada dia com leitura.
 * @returns De quanto a quanto foi a média diária, ou `null` com menos de dois dias.
 */
export function dailyVoltageSummary(values: number[]): string | null {
    if (values.length < 2) return null
    const { min, max } = extremes(values)
    return min === max
        ? `A média diária ficou em ${min} V.`
        : `A média diária variou de ${min} a ${max} V.`
}

function isSteady(values: number[]): boolean {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    // A folga cobre o erro de ponto flutuante no limite exato.
    const slack = Number.EPSILON * mean
    return Math.max(...values) - Math.min(...values) <= mean * STEADY_RANGE + slack
}

const rangeText = (values: number[], subject: string): string => {
    const { min, max } = extremes(values)
    return min === max ? `de ${min}% na ${subject}` : `de ${min}% a ${max}% na ${subject}`
}

/**
 * Resumo da distorção harmônica total ao longo dos dias.
 *
 * @param voltage - Média diária da distorção de tensão, nos dias com leitura.
 * @param current - Média diária da distorção de corrente, nos dias com leitura.
 * @returns A frase, ou `null` quando nenhuma das duas tem pelo menos dois dias.
 */
export function distortionSummary(voltage: number[], current: number[]): string | null {
    const series = [
        { subject: "tensão", values: voltage },
        { subject: "corrente", values: current },
    ].filter((item) => item.values.length >= 2)
    if (series.length === 0) return null

    if (series.every((item) => isSteady(item.values))) {
        return series.length === 2
            ? "A distorção se manteve estável, tanto na tensão quanto na corrente."
            : `A distorção da ${series[0]!.subject} se manteve estável.`
    }
    const ranges = series.map((item) => rangeText(item.values, item.subject)).join(" e ")
    return `A média diária da distorção foi ${ranges}.`
}
