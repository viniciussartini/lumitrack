import type { DemandRow } from "@/modules/report/report.types.js"
import { capitalize, formatBrl, formatNumber } from "@/modules/report/generators/format.js"
import { MONTH_NAMES, dailySummary, type SummaryDay } from "@/modules/report/summaries.js"
import { DEMAND_OVERAGE_TOLERANCE } from "@/shared/tariff/tariff.service.js"

// As frases dos relatórios do Grupo A. Como nas demais, `null` omite a frase.

/** Fração abaixo dos outros dias a partir da qual a queda de domingo é destacada. */
const SUNDAY_DROP = 0.2

const TOLERANCE_PERCENT = formatNumber((DEMAND_OVERAGE_TOLERANCE - 1) * 100, 0)

const POST_PHRASES: Record<string, string> = {
    Ponta: " na ponta",
    "Fora de ponta": " fora de ponta",
}

export interface DemandSummary {
    situation: "WITHIN_CONTRACT" | "WITHIN_TOLERANCE" | "CHARGED" | "UNMEASURED"
    headline: string
    detail: string | null
}

const plain = (situation: DemandSummary["situation"], headline: string): DemandSummary => ({
    situation,
    headline,
    detail: null,
})

const measuredRows = (rows: DemandRow[]) =>
    rows.flatMap((row) =>
        row.measuredKw === null || row.contractedKw <= 0
            ? []
            : [{ ...row, measuredKw: row.measuredKw }],
    )

/**
 * @param rows - Demanda por posto.
 * @returns O posto que mais usou da própria contratada, ou `null` sem medição.
 */
export function worstDemand(rows: DemandRow[]): (DemandRow & { measuredKw: number }) | null {
    const measured = measuredRows(rows)
    if (measured.length === 0) return null
    return measured.reduce((top, row) =>
        row.measuredKw / row.contractedKw > top.measuredKw / top.contractedKw ? row : top,
    )
}

// Com o mês em curso o pico ainda pode subir, e a frase vale só até a emissão.
const upToNow = (headline: string, monthInProgress: boolean): string =>
    monthInProgress ? `Até a emissão, a${headline.slice(1)}` : headline

/**
 * Situação da demanda no mês. Na Azul vale o posto com o maior excesso sobre a
 * própria contratada, porque um posto folgado não compensa o que passou.
 *
 * @param rows - Uma linha por demanda contratada.
 * @param monthInProgress - Se o mês do relatório ainda não terminou.
 * @returns A situação e o texto que a descreve.
 */
export function demandSummary(rows: DemandRow[], monthInProgress = false): DemandSummary {
    const measured = measuredRows(rows)
    const worst = worstDemand(rows)
    if (!worst) {
        return plain(
            "UNMEASURED",
            "Sem medição de 15 minutos completa no mês, não há como comparar a demanda com a contratada.",
        )
    }

    if (worst.measuredKw <= worst.contractedKw) {
        return measured.length < rows.length
            ? plain(
                  "UNMEASURED",
                  "Falta medição completa em um dos postos, então não há como dizer se a demanda ficou dentro da contratada.",
              )
            : plain(
                  "WITHIN_CONTRACT",
                  upToNow("A demanda ficou dentro da contratada.", monthInProgress),
              )
    }

    // Mesma comparação do cálculo da conta, para o texto e a cobrança não divergirem.
    const charged = worst.measuredKw > DEMAND_OVERAGE_TOLERANCE * worst.contractedKw
    const excessKw = worst.measuredKw - worst.contractedKw
    const outcome = charged
        ? `passou da tolerância de ${TOLERANCE_PERCENT}%, e há cobrança de ultrapassagem`
        : `ficou dentro da tolerância de ${TOLERANCE_PERCENT}%, sem cobrança de ultrapassagem`

    return {
        situation: charged ? "CHARGED" : "WITHIN_TOLERANCE",
        headline: upToNow(
            `A demanda${POST_PHRASES[worst.postLabel] ?? ""} passou da contratada em ${formatNumber(excessKw)} kW.`,
            monthInProgress,
        ),
        detail: `O excesso foi de ${formatNumber((excessKw / worst.contractedKw) * 100)}% e ${outcome}.`,
    }
}

const average = (days: SummaryDay[]): number =>
    days.reduce((sum, day) => sum + day.kwhConsumed, 0) / days.length

/**
 * Resumo do consumo por dia no Grupo A: destaca a queda de domingo quando ela
 * passa de 20%, e segue a regra geral nos outros casos.
 *
 * @param days - Dias com leitura.
 * @returns A frase, ou `null` quando não há o que afirmar.
 */
export function groupADailySummary(days: SummaryDay[]): string | null {
    const complete = days.filter((day) => day.complete)
    const sundays = complete.filter((day) => day.day.getUTCDay() === 0)
    const others = complete.filter((day) => day.day.getUTCDay() !== 0)
    if (sundays.length > 0 && others.length > 0) {
        const sunday = average(sundays)
        const other = average(others)
        if (sunday < other * (1 - SUNDAY_DROP)) {
            return `Aos domingos, o consumo caiu para ${formatNumber(sunday, 0)} kWh em média. Nos outros dias, a média foi de ${formatNumber(other, 0)} kWh.`
        }
    }
    return dailySummary(days, "mês")
}

/**
 * Resumo da composição da conta: as duas maiores parcelas.
 *
 * @param parts - Parcelas da conta, cada uma com o nome como entra na frase.
 * @param totalBrl - Total da conta.
 * @returns A frase, ou `null` com menos de duas parcelas positivas.
 */
export function billSummary(
    parts: { subject: string; brl: number }[],
    totalBrl: number,
): string | null {
    const [first, second] = parts.filter((part) => part.brl > 0).sort((a, b) => b.brl - a.brl)
    if (!first || !second || totalBrl <= 0) return null

    const share = formatNumber(((first.brl + second.brl) / totalBrl) * 100, 0)
    return `${capitalize(first.subject)} e ${second.subject} somam ${share}% do valor da conta.`
}

/**
 * Quantas vezes o kWh da ponta custou o de fora de ponta.
 *
 * @param peak - Consumo e custo na ponta.
 * @param peak.kwh - Consumo.
 * @param peak.brl - Custo sem tributos.
 * @param offPeak - Consumo e custo fora de ponta.
 * @param offPeak.kwh - Consumo.
 * @param offPeak.brl - Custo sem tributos.
 * @returns A frase, ou `null` sem consumo nos dois postos.
 */
export function peakPriceSummary(
    peak: { kwh: number; brl: number },
    offPeak: { kwh: number; brl: number },
): string | null {
    if (peak.kwh <= 0 || offPeak.kwh <= 0 || peak.brl <= 0 || offPeak.brl <= 0) return null

    const times = peak.brl / peak.kwh / (offPeak.brl / offPeak.kwh)
    return `O kWh na ponta custou ${formatNumber(times)} vezes o valor do kWh fora de ponta, antes dos tributos.`
}

/**
 * Resumo do mercado livre contra o cativo nos meses comparáveis.
 *
 * @param months - Meses com contrato, em ordem.
 * @returns A frase, ou `null` sem nenhum mês.
 */
export function marketSummary(
    months: { monthStart: Date; acrBrl: number; aclBrl: number }[],
): string | null {
    const first = months[0]
    const last = months.at(-1)
    if (!first || !last) return null

    const name = (month: { monthStart: Date }) => MONTH_NAMES[month.monthStart.getUTCMonth()]!
    const lead = months.length === 1 ? `Em ${name(first)}` : `De ${name(first)} a ${name(last)}`
    const acr = months.reduce((sum, month) => sum + month.acrBrl, 0)
    const saved = acr - months.reduce((sum, month) => sum + month.aclBrl, 0)

    // Menos de meio centavo não aparece no valor impresso.
    if (Math.abs(saved) < 0.005) return `${lead}, o mercado livre custou o mesmo que o cativo.`

    const amount = formatBrl(Math.abs(saved))
    const percent = formatNumber(acr > 0 ? (Math.abs(saved) / acr) * 100 : 0)
    return saved > 0
        ? `${lead}, o mercado livre custou ${amount} a menos que o cativo, uma economia de ${percent}%.`
        : `${lead}, o mercado livre custou ${amount} a mais que o cativo, um custo ${percent}% maior.`
}
