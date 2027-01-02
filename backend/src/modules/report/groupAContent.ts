import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"
import type { DistributorResponse } from "@/modules/distributor/distributor.repository.js"
import type { MeterDemandRollupResponse } from "@/modules/meter/meter-demand-rollup.repository.js"
import type { PropertyResponse } from "@/modules/property/property.repository.js"
import type { PropertyComparisonService } from "@/modules/consumption/comparison/property-comparison.service.js"
import type {
    DemandRow,
    GroupAMonthly,
    MarketMonth,
    ReportBase,
} from "@/modules/report/report.types.js"
import { formatNumber } from "@/modules/report/generators/format.js"
import { NotFoundError, ValidationError } from "@/shared/errors/AppError.js"
import {
    resolveContractedDemands,
    resolveMonthMax,
    type ContractedDemand,
} from "@/shared/tariff/contractedDemand.js"

const POST_LABELS = {
    PEAK: "Ponta",
    OFF_PEAK: "Fora de ponta",
    INTERMEDIATE: "Intermediário",
} as const

const MODALITY_LABELS = {
    GREEN: "Horária Verde",
    BLUE: "Horária Azul",
    CONVENTIONAL_BINOMIAL: "Convencional binômia",
} as const

const HEADINGS = {
    kicker: "CLIENTES DO GRUPO A",
    title: "Relatório mensal de energia",
    header: "Relatório mensal de energia · Grupo A",
}

/**
 * Uma linha por demanda contratada, com o pico medido no mês.
 *
 * @param contracted - Demandas contratadas.
 * @param rollups - Máximas de 15 minutos do mês, por posto.
 * @returns As linhas, na ordem das contratadas.
 */
export function buildDemandRows(
    contracted: ContractedDemand[],
    rollups: MeterDemandRollupResponse[],
): DemandRow[] {
    return contracted.map((demand) => {
        // Verde tem uma demanda só, comparada com o maior valor entre os postos.
        const candidates =
            demand.post === null ? rollups : rollups.filter((row) => row.post === demand.post)
        const peak = resolveMonthMax(candidates)
        return {
            postLabel: demand.post === null ? "Único" : POST_LABELS[demand.post],
            contractedKw: demand.contractedDemandKw,
            measuredKw: peak.kw,
            peakAt: peak.windowEnd,
        }
    })
}

/**
 * Mercado livre contra cativo, de janeiro ao mês do relatório, pelo mesmo
 * cálculo da tela de comparação. Fora do mercado livre, sem contrato no
 * período ou sem como calcular, não há o que comparar.
 *
 * @param comparison - Comparação de ambientes de contratação.
 * @param userId - Dono da propriedade.
 * @param property - Propriedade do Grupo A.
 * @param month - Mês do relatório, em "AAAA-MM".
 * @returns Os meses com contrato, em ordem.
 */
export async function fetchMarketMonths(
    comparison: Pick<PropertyComparisonService, "compareAclToAcr">,
    userId: string,
    property: PropertyResponse,
    month: string,
): Promise<MarketMonth[]> {
    if (property.contractingEnvironment !== "ACL") return []
    const [year] = month.split("-") as [string]
    try {
        const result = await comparison.compareAclToAcr(userId, {
            propertyId: property.id,
            from: `${year}-01-01`,
            to: `${month}-01`,
        })
        return result.months.map(({ monthStart, acrBrl, aclBrl }) => ({
            monthStart,
            acrBrl,
            aclBrl,
        }))
    } catch (error) {
        if (error instanceof ValidationError || error instanceof NotFoundError) return []
        throw error
    }
}

// Modalidade sem cálculo ou cadastro sem demanda: o relatório sai sem a seção.
function contractedDemands(property: PropertyResponse): ContractedDemand[] {
    const modality = property.tariffModality
    if (modality !== "GREEN" && modality !== "BLUE") return []
    try {
        return resolveContractedDemands(property, modality)
    } catch (error) {
        if (error instanceof ValidationError) return []
        throw error
    }
}

function contractedLabel(rows: DemandRow[]): string {
    return rows
        .map((row) => {
            const kw = `${formatNumber(row.contractedKw, 0)} kW`
            if (rows.length === 1) return kw
            return `${kw} ${row.postLabel === "Ponta" ? "na ponta" : "fora de ponta"}`
        })
        .join(" e ")
}

function coverDetails(property: PropertyResponse, demand: DemandRow[]) {
    const details: NonNullable<ReportBase["coverDetails"]> = [
        [
            "Modalidade tarifária",
            property.tariffModality ? MODALITY_LABELS[property.tariffModality] : "-",
        ],
        [
            "Ambiente de contratação",
            property.contractingEnvironment === "ACL"
                ? "Mercado livre (ACL)"
                : "Mercado cativo (ACR)",
        ],
    ]
    if (demand.length > 0) details.push(["Demanda contratada", contractedLabel(demand)])
    return details
}

/**
 * O que o relatório mensal de uma propriedade do Grupo A acrescenta ao comum:
 * os textos de capa, a demanda, o horário de ponta e a conta.
 *
 * @param property - Propriedade do Grupo A.
 * @param sources - Dados já lidos para o mês.
 * @param sources.distributor - Distribuidora, que dá a janela de ponta.
 * @param sources.rollups - Máximas de 15 minutos do mês.
 * @param sources.bill - Conta do mês, calculada pelo módulo de consumo.
 * @param sources.bill.costBrl - Total, quando calculado.
 * @param sources.bill.breakdown - Decomposição, presente com o custo.
 * @param sources.market - Meses comparáveis entre mercado livre e cativo.
 * @returns Os campos a juntar ao conteúdo do relatório.
 */
export function buildGroupAContent(
    property: PropertyResponse,
    sources: {
        distributor: DistributorResponse | null
        rollups: MeterDemandRollupResponse[]
        bill: { costBrl: number | null; breakdown?: GroupABreakdown }
        market: MarketMonth[]
    },
): Pick<ReportBase, "headings" | "coverDetails"> & { groupA: GroupAMonthly } {
    const demand = buildDemandRows(contractedDemands(property), sources.rollups)
    const startHour = sources.distributor?.peakWindowStartHour ?? null
    const endHour = sources.distributor?.peakWindowEndHour ?? null
    const { costBrl, breakdown } = sources.bill
    const bill = costBrl === null || !breakdown ? null : { totalBrl: costBrl, breakdown }

    return {
        headings: HEADINGS,
        coverDetails: coverDetails(property, demand),
        groupA: {
            demand,
            peakWindow: startHour === null || endHour === null ? null : { startHour, endHour },
            bill,
            market: bill ? sources.market : [],
        },
    }
}
