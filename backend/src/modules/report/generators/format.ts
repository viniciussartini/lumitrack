import type { ReportType } from "@/modules/report/report.schema.js"
import { APP_TIMEZONE } from "@/shared/time/appTimezone.js"

const REPORT_TITLES: Record<ReportType, string> = {
    MONTHLY: "Relatório mensal de consumo de energia",
    CONSUMPTION: "Relatório de consumo de energia",
    ALERTS: "Relatório de alertas",
    POWER_QUALITY: "Relatório de qualidade de energia",
    DEMAND: "Relatório de demanda",
}

/**
 * @param type - Tipo de relatório.
 * @returns O título impresso no documento.
 */
export function reportTitle(type: ReportType): string {
    return REPORT_TITLES[type]
}

/**
 * "dd/mm/aaaa" de um dia local (getters UTC — ver `ReportDailyRow.day`).
 *
 * @param day - Dia já convertido para o fuso local.
 * @returns A data formatada.
 */
export function formatLocalDay(day: Date): string {
    const dd = String(day.getUTCDate()).padStart(2, "0")
    const mm = String(day.getUTCMonth() + 1).padStart(2, "0")
    return `${dd}/${mm}/${day.getUTCFullYear()}`
}

/**
 * "dd/mm/aaaa" de um instante real, na hora de São Paulo.
 *
 * @param instant - Instante em UTC.
 * @returns A data formatada.
 */
export function formatInstantDay(instant: Date): string {
    return instant.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE })
}

/**
 * Data e hora de um instante real, na hora de São Paulo.
 *
 * @param instant - Instante em UTC.
 * @returns O texto formatado.
 */
export function formatInstantDateTime(instant: Date): string {
    return instant.toLocaleString("pt-BR", { timeZone: APP_TIMEZONE })
}

/**
 * Rótulo do período; `to` é exclusivo, então o último dia é o instante anterior.
 *
 * @param from - Início, inclusivo.
 * @param to - Fim, exclusivo.
 * @returns O rótulo.
 */
export function formatPeriodLabel(from: Date, to: Date): string {
    const lastDay = new Date(to.getTime() - 1)
    return `${formatInstantDay(from)} a ${formatInstantDay(lastDay)}`
}

/**
 * @param text - Texto em minúsculas.
 * @returns O mesmo texto com a primeira letra maiúscula.
 */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * O período como o leitor o chama: o mensal e o de demanda pelo nome do mês, os
 * demais pelo intervalo de dias.
 *
 * @param type - Tipo do relatório.
 * @param period - Período coberto.
 * @param period.from - Início, inclusivo.
 * @param period.to - Fim, exclusivo.
 * @returns O texto, com o mês em minúsculas.
 */
export function reportPeriodLabel(
    type: ReportType,
    { from, to }: { from: Date; to: Date },
): string {
    if (type !== "MONTHLY" && type !== "DEMAND") return formatPeriodLabel(from, to)
    return from.toLocaleDateString("pt-BR", {
        timeZone: APP_TIMEZONE,
        month: "long",
        year: "numeric",
    })
}

/**
 * Número no padrão brasileiro, com casas decimais fixas.
 *
 * @param value - Número.
 * @param fractionDigits - Casas decimais.
 * @returns O texto formatado.
 */
export function formatNumber(value: number, fractionDigits = 1): string {
    return value.toLocaleString("pt-BR", {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    })
}

/**
 * Grandeza ausente é "-", nunca zero.
 *
 * @param value - Número, ou `null` quando não há medição.
 * @param fractionDigits - Casas decimais.
 * @returns O texto formatado.
 */
export function formatOptionalNumber(value: number | null, fractionDigits = 1): string {
    return value === null ? "-" : formatNumber(value, fractionDigits)
}

/**
 * Valor em reais. Custo não apurado é "-", nunca zero.
 *
 * @param value - Valor, ou `null`.
 * @returns O texto formatado.
 */
export function formatBrl(value: number | null): string {
    return value === null
        ? "-"
        : value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

/**
 * Variação com sinal explícito, ex.: "+8,4%" / "-3,0%".
 *
 * @param percent - Variação, ou `null` quando não há base de comparação.
 * @returns O texto formatado.
 */
export function formatVariation(percent: number | null): string {
    if (percent === null) return "-"
    const sign = percent > 0 ? "+" : ""
    return `${sign}${formatNumber(percent, 1)}%`
}

/**
 * Nome de arquivo gerado no servidor — nunca embute texto digitado pelo usuário.
 *
 * @param type - Tipo de relatório.
 * @param period - Período do relatório.
 * @param period.from - Início, que dá o mês do nome.
 * @param extension - Formato do arquivo.
 * @returns O nome do arquivo.
 */
export function buildReportFileName(
    type: ReportType,
    period: { from: Date },
    extension: "pdf" | "csv",
): string {
    const yyyy = period.from.toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE }).slice(0, 7)
    return `lumitrack-relatorio-${type.toLowerCase()}-${yyyy}.${extension}`
}

/**
 * Duração legível, ex.: "45 s", "12 min", "1 h 20 min".
 *
 * @param totalSeconds - Duração em segundos.
 * @returns O texto formatado.
 */
export function formatDuration(totalSeconds: number): string {
    if (totalSeconds < 60) return `${Math.round(totalSeconds)} s`
    const minutes = Math.round(totalSeconds / 60)
    if (minutes < 60) return `${minutes} min`
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}
