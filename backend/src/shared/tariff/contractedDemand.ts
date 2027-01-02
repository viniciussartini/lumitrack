import type { PropertyWithoutAddress } from "@/modules/property/property.repository.js"
import type { MeterDemandRollupResponse } from "@/modules/meter/meter-demand-rollup.repository.js"
import { ValidationError } from "@/shared/errors/AppError.js"
import type { TariffPost } from "@/generated/prisma/client.js"

export type ContractedDemand = { post: TariffPost | null; contractedDemandKw: number }

/**
 * Demanda(s) contratada(s) do Grupo A a partir da Property, por modalidade:
 * Verde/Convencional Binômia têm 1 demanda só (post null); Azul tem 2 (ponta
 * e fora de ponta). Compartilhado entre o cálculo de custo (`ConsumptionService`)
 * e a avaliação do alerta de ultrapassagem (`DemandAlertScheduler`) — os dois
 * precisam comparar a mesma demanda medida contra a mesma demanda contratada,
 * então extraído para não arriscar os dois divergirem.
 *
 * @param property - Propriedade do Grupo A.
 * @param modality - Modalidade tarifária.
 * @returns Uma entrada na Verde, duas na Azul.
 * @throws {ValidationError} Quando falta demanda contratada no cadastro.
 */
export function resolveContractedDemands(
    property: PropertyWithoutAddress,
    modality: "GREEN" | "BLUE",
): ContractedDemand[] {
    if (modality === "GREEN") {
        if (property.contractedDemandKw === null) {
            throw new ValidationError("Propriedade do Grupo A sem demanda contratada cadastrada")
        }
        return [{ post: null, contractedDemandKw: property.contractedDemandKw }]
    }

    if (property.contractedDemandPeakKw === null || property.contractedDemandOffPeakKw === null) {
        throw new ValidationError(
            "Propriedade do Grupo A Azul sem as duas demandas contratadas cadastradas",
        )
    }
    return [
        { post: "PEAK", contractedDemandKw: property.contractedDemandPeakKw },
        { post: "OFF_PEAK", contractedDemandKw: property.contractedDemandOffPeakKw },
    ]
}

// Maior potência média (W) entre os postos do mês, convertida para kW; `null`
// quando o mês não tem nenhuma janela completa observada.
function measuredDemandKwForMonthOrNull(rows: MeterDemandRollupResponse[]): number | null {
    if (rows.length === 0) return null
    return Math.max(...rows.map((r) => r.maxAvgPowerW)) / 1000
}

/**
 * Demanda medida (kW) para uma entrada de `resolveContractedDemands`, ou
 * `null` quando não há janela medida: `null` (Verde) usa o maior valor entre
 * os postos do mês; um posto concreto (Azul) usa só o rollup daquele posto —
 * cada demanda contratada da Azul só é comparada com a medição do mesmo posto,
 * nunca com a do outro. É a semântica de ausência (nunca 0 kW) que a meta de
 * demanda, o relatório de demanda e o Painel compartilham.
 *
 * @param post - Posto da demanda contratada, ou `null` para o mês inteiro.
 * @param rows - Máximas apuradas no mês.
 * @returns A demanda medida em kW, ou `null`.
 */
export function measuredDemandKwOrNull(
    post: TariffPost | null,
    rows: MeterDemandRollupResponse[],
): number | null {
    if (post === null) {
        return measuredDemandKwForMonthOrNull(rows)
    }
    const row = rows.find((r) => r.post === post)
    return row ? row.maxAvgPowerW / 1000 : null
}

/**
 * Mesma demanda de {@link measuredDemandKwOrNull}, com 0 kW no lugar da
 * ausência — de propósito, para o cálculo de custo e o alerta de
 * ultrapassagem: mês sem nenhuma janela completa observada nunca gera
 * ultrapassagem por ausência de dado (mesma cautela contra janela incompleta
 * aplicada ao apurar a demanda medida).
 *
 * @param post - Posto da demanda contratada, ou `null` para o mês inteiro.
 * @param rows - Máximas apuradas no mês.
 * @returns A demanda medida em kW.
 */
export function measuredDemandKwFor(
    post: TariffPost | null,
    rows: MeterDemandRollupResponse[],
): number {
    return measuredDemandKwOrNull(post, rows) ?? 0
}

export type MonthMax = {
    /** Maior demanda do mês entre os postos; `null` sem nenhuma janela medida. */
    kw: number | null
    /** Fim da janela vencedora; `null` sem janela medida. */
    windowEnd: Date | null
    /**
     * Posto da janela vencedora; `null` sem janela medida. A tela precisa dele na
     * Azul: a maior demanda pode ser a do posto folgado, e só a contratada do
     * próprio posto diz se esse valor passou.
     */
    post: TariffPost | null
}

/**
 * Máxima do mês: a maior potência média de 15 minutos entre os postos, em kW,
 * e quando a janela vencedora terminou. Mês sem janela medida é ausência, nunca 0 kW.
 *
 * @param rows - Máximas apuradas no mês.
 * @returns Potência, fim da janela e posto, todos nulos quando não há medição.
 */
export function resolveMonthMax(rows: MeterDemandRollupResponse[]): MonthMax {
    const winner = rows.reduce<MeterDemandRollupResponse | null>(
        (best, row) => (best === null || row.maxAvgPowerW > best.maxAvgPowerW ? row : best),
        null,
    )
    return winner
        ? { kw: winner.maxAvgPowerW / 1000, windowEnd: winner.windowEndAt, post: winner.post }
        : { kw: null, windowEnd: null, post: null }
}
