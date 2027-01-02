import { formatLocalDay, formatNumber } from "@/modules/report/generators/format.js"
import type { GoalMonth, ReportChildRow } from "@/modules/report/report.types.js"
import { DAY_MS } from "@/shared/time/durations.js"
import { fromSaoPauloLocal } from "@/shared/time/localTime.js"

// As frases que resumem cada seção do relatório. Quando não há o que afirmar,
// a resposta é `null` e o documento omite a frase.

/** Faixa entre o maior e o menor dia, sobre a média, até onde o consumo "variou pouco". */
const STEADY_RANGE = 0.2

/** Abaixo disto o resto não medido sairia impresso como 0,0. */
const MIN_PRINTED_KWH = 0.05

export const MONTH_NAMES = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
]

export interface SummaryDay {
    /** Dia local, lido pelos getters UTC. */
    day: Date
    kwhConsumed: number
    complete: boolean
}

/**
 * Um dia é completo quando cabe inteiro no período e já terminou.
 *
 * @param day - Dia local, lido pelos getters UTC.
 * @param period - Período do relatório, em instantes reais.
 * @param period.from - Início, inclusivo.
 * @param period.to - Fim, exclusivo.
 * @param now - Instante da emissão.
 * @returns `true` quando o consumo do dia é comparável com o dos outros.
 */
export function isCompleteDay(day: Date, period: { from: Date; to: Date }, now: Date): boolean {
    const start = fromSaoPauloLocal(day).getTime()
    const end = start + DAY_MS
    return start >= period.from.getTime() && end <= Math.min(period.to.getTime(), now.getTime())
}

/**
 * @param data - Período e instante da emissão do relatório.
 * @param data.period - Período do relatório.
 * @param data.period.to - Fim, exclusivo.
 * @param data.generatedAt - Instante da emissão.
 * @returns `true` quando o período ainda não terminou na emissão.
 */
export function isInProgress(data: { period: { to: Date }; generatedAt: Date }): boolean {
    return data.period.to > data.generatedAt
}

/**
 * Resumo do consumo por dia.
 *
 * @param days - Dias com leitura.
 * @param scope - Como o texto chama o intervalo.
 * @returns A frase, ou `null` com menos de dois dias completos.
 */
export function dailySummary(days: SummaryDay[], scope: "mês" | "período"): string | null {
    const complete = days.filter((day) => day.complete)
    if (complete.length < 2) return null

    const values = complete.map((day) => day.kwhConsumed)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const average = values.reduce((sum, value) => sum + value, 0) / values.length
    const caveat = complete.length < days.length ? ", sem contar os dias incompletos" : ""

    // A folga cobre o erro de ponto flutuante no limite exato.
    if (max - min <= average * STEADY_RANGE + Number.EPSILON * average) {
        return `O consumo variou pouco no ${scope}: ficou entre ${formatNumber(min)} e ${formatNumber(max)} kWh por dia${caveat}.`
    }
    const peak = complete.find((day) => day.kwhConsumed === max)!
    return `O consumo foi de ${formatNumber(min)} a ${formatNumber(max)} kWh por dia${caveat}. O maior foi em ${formatLocalDay(peak.day).slice(0, 5)}.`
}

/**
 * Resumo do consumo por ambiente ou dispositivo.
 *
 * @param kind - O que são os itens.
 * @param rows - Os filhos do alvo, medidos ou não.
 * @returns A frase, ou `null` sem itens ou sem participação calculável.
 */
export function childrenSummary(
    kind: "Ambientes" | "Áreas" | "Dispositivos",
    rows: ReportChildRow[],
): string | null {
    if (rows.length === 0) return null

    const noun = kind.toLowerCase()
    const measured = rows.filter((row) => row.kwhConsumed !== null)
    if (measured.length === 0) {
        const none = kind === "Áreas" ? "Nenhuma" : "Nenhum"
        return `${none} ${noun.slice(0, -1)} tem leitura no período, então não há divisão do consumo.`
    }

    const top = measured.reduce((best, row) =>
        (row.kwhConsumed ?? 0) > (best.kwhConsumed ?? 0) ? row : best,
    )
    if (top.sharePercent === null) return null

    const lead = `${top.name} respondeu por ${formatNumber(top.sharePercent)}% do consumo`
    const among = kind === "Áreas" ? `as ${noun} medidas` : `os ${noun} medidos`
    return measured.length === 1 ? `${lead}.` : `${lead}, a maior parcela entre ${among}.`
}

/**
 * Consumo do alvo que nenhum filho medido explica ("Demais consumos").
 *
 * @param totalKwh - Consumo do alvo.
 * @param rows - Os filhos do alvo.
 * @returns O resto em kWh, ou `null` quando não há resto a mostrar.
 */
export function unmeasuredKwh(totalKwh: number, rows: ReportChildRow[]): number | null {
    const rest = totalKwh - rows.reduce((sum, row) => sum + (row.kwhConsumed ?? 0), 0)
    return rest >= MIN_PRINTED_KWH ? rest : null
}

const listNames = (names: string[]): string =>
    names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} e ${names.at(-1)!}`

/**
 * Resumo do consumo contra a meta, mês a mês. Igual à meta conta como abaixo.
 *
 * @param months - Meses do ano até o do relatório, em ordem.
 * @param lastInProgress - Com o último mês em curso, o parcial dele fica fora da frase.
 * @returns A frase, ou `null` quando nenhum mês encerrado tem leitura.
 */
export function goalSummary(months: GoalMonth[], lastInProgress = false): string | null {
    const closed = lastInProgress ? months.slice(0, -1) : months
    const read = closed.filter((month) => month.kwh !== null)
    const first = read[0]
    const last = read.at(-1)
    if (!first || !last) return null

    const name = (month: GoalMonth) => MONTH_NAMES[month.month - 1]!
    const above = read.filter((month) => (month.kwh ?? 0) > month.targetKwh)
    const side = above.length === 0 ? "abaixo" : "acima"

    if (read.length === 1) {
        const only = name(first)
        return `${only[0]!.toUpperCase()}${only.slice(1)} ficou ${side} da meta.`
    }
    if (above.length === 0 || above.length === read.length) {
        // "De X a Y" incluiria o mês sem leitura que houver no meio.
        const unbroken = last.month - first.month === read.length - 1
        return unbroken
            ? `Todos os meses de ${name(first)} a ${name(last)} ficaram ${side} da meta.`
            : `Os ${read.length} meses com leitura ficaram ${side} da meta.`
    }
    const verb = above.length === 1 ? "ficou" : "ficaram"
    return `${above.length} dos ${read.length} meses ${verb} acima da meta: ${listNames(above.map(name))}.`
}

/**
 * Comparação do consumo do mês com o do anterior.
 *
 * @param variationPercent - Variação, ou `null` sem base de comparação.
 * @param monthInProgress - Com o mês em curso, o parcial não se compara com um mês inteiro.
 * @returns O texto, ou `null` quando não há comparação a fazer.
 */
export function monthComparison(
    variationPercent: number | null,
    monthInProgress: boolean,
): string | null {
    if (variationPercent === null || monthInProgress) return null
    if (Math.abs(variationPercent) < 0.05) return "O mesmo consumo do mês anterior"
    const direction = variationPercent > 0 ? "maior" : "menor"
    return `${formatNumber(Math.abs(variationPercent))}% ${direction} que no mês anterior`
}
