import type { PowerQualityStats } from "@/modules/meter/meter-quality.js"
import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"
import type { ReportType } from "@/modules/report/report.schema.js"

export interface ReportDailyRow {
    /** Dia local de São Paulo, lido pelos getters UTC (convenção dos baldes de consumo). */
    day: Date
    kwhConsumed: number
    avgPowerW: number
}

export interface ReportChildRow {
    name: string
    /** `null` quando o filho não tem medidor vinculado — ausência, não zero. */
    kwhConsumed: number | null
    /** Participação no total do alvo, em %; `null` quando não calculável. */
    sharePercent: number | null
}

export interface ReportKpis {
    totalKwh: number
    /** Total dividido pelos dias já transcorridos do período. */
    averageDailyKwh: number
    peakDay: { day: Date; kwhConsumed: number } | null
}

/** Só existe no relatório mensal. */
export interface ReportMonthlyExtras {
    /** `null` quando o custo não é calculável para o alvo (ex.: sub-nível do Grupo A). */
    costBrl: number | null
    previousMonthKwh: number
    /** Variação sobre o mês anterior, em %; `null` quando o mês anterior não tem consumo. */
    variationPercent: number | null
    /** Meta de consumo do ano; `null` quando o alvo não é uma propriedade com meta em kWh. */
    goal: { year: number; months: GoalMonth[] } | null
}

export interface GoalMonth {
    /** 1 a 12. */
    month: number
    /** `null` quando o mês não tem leitura. */
    kwh: number | null
    targetKwh: number
}

/** Demanda de um posto tarifário no mês: contratada contra medida. */
export interface DemandRow {
    postLabel: string
    contractedKw: number
    /** `null` quando o mês não tem nenhuma janela completa medida para o posto. */
    measuredKw: number | null
    /** Fim da janela de 15 minutos do pico. */
    peakAt: Date | null
}

/** Custo de um mês com contrato nos dois ambientes de contratação. */
export interface MarketMonth {
    monthStart: Date
    acrBrl: number
    aclBrl: number
}

/** O que o relatório mensal do Grupo A tem além do mensal comum. */
export interface GroupAMonthly {
    /** Vazio quando a modalidade ou o cadastro não têm demanda contratada. */
    demand: DemandRow[]
    peakWindow: { startHour: number; endHour: number } | null
    /** `null` quando a conta do mês não pôde ser calculada. */
    bill: { totalBrl: number; breakdown: GroupABreakdown } | null
    /** De janeiro ao mês do relatório; vazio fora do mercado livre ou sem conta. */
    market: MarketMonth[]
}

/** Cabeçalho comum a todos os relatórios: o que foi pedido, para quem e quando. */
export interface ReportBase {
    type: ReportType
    generatedAt: Date
    target: { kind: "Propriedade" | "Área" | "Dispositivo"; name: string }
    property: { name: string; distributorName: string | null; tariffLabel: string }
    period: { from: Date; to: Date }
    /** Dados a mais na capa, próprios do tipo de relatório. */
    coverDetails?: [label: string, value: string][]
    /** Textos de capa e de topo quando não são os do tipo de relatório. */
    headings?: { kicker: string; title: string; header: string }
}

/**
 * Tudo que um gerador precisa para desenhar o relatório de consumo ou o
 * mensal — já agregado e resolvido, para os geradores serem funções puras
 * (sem banco).
 */
export interface ReportData extends ReportBase {
    kpis: ReportKpis
    daily: ReportDailyRow[]
    children: { kind: "Ambientes" | "Dispositivos"; rows: ReportChildRow[] } | null
    monthly: ReportMonthlyExtras | null
    groupA?: GroupAMonthly
}

/** Coluna de uma tabela de {@link ReportDocument}. */
export interface ReportTableColumn {
    header: string
    align: "left" | "right"
}

/** Número com as casas decimais de exibição; o PDF formata, o CSV leva o valor cru. */
export interface ReportNumber {
    value: number | null
    digits: number
}

/** Célula: texto já formatado, número ou ausência (`null`, `-` tanto no PDF quanto no CSV). */
export type ReportCell = string | number | ReportNumber | null

export interface ReportTable {
    title: string
    columns: ReportTableColumn[]
    rows: ReportCell[][]
    /** Texto quando não há linhas. */
    emptyNote: string
}

/** Linha de resumo (rótulo e valor) de um {@link ReportDocument}. */
export interface ReportSummaryLine {
    label: string
    value: ReportCell
}

/**
 * Relatório genérico de resumo mais tabelas — o formato dos tipos alertas,
 * qualidade de energia e demanda, que não têm os indicadores de consumo.
 */
export interface ReportDocument extends ReportBase {
    summary: ReportSummaryLine[]
    tables: ReportTable[]
    /** Observações de leitura do relatório, ao final. */
    notes: string[]
}

/** Um episódio de disparo de alerta, já com os dados do alerta que o originou. */
export interface AlertEpisode {
    alertName: string
    referencePowerKw: number
    tolerancePercent: number
    onlyAbove: boolean
    startedAt: Date
    endedAt: Date
    durationSeconds: number
    minPowerW: number
    avgPowerW: number
    maxPowerW: number
}

/** O documento de alertas leva também os disparos crus, que o PDF desenha. */
export interface AlertsDocument extends ReportDocument {
    kind: "alerts"
    episodes: AlertEpisode[]
}

/** O documento de demanda leva também as linhas cruas, que o PDF desenha. */
export interface DemandDocument extends ReportDocument {
    kind: "demand"
    demand: DemandRow[]
}

/** O documento de qualidade leva também as estatísticas cruas, que o PDF desenha. */
export interface PowerQualityDocument extends ReportDocument {
    kind: "quality"
    quality: PowerQualityStats
}

/** Qualquer coisa que os geradores de PDF e CSV sabem desenhar. */
export type ReportContent = ReportData | AlertsDocument | DemandDocument | PowerQualityDocument

/**
 * Distingue o relatório feito de tabelas prontas dos demais conteúdos.
 *
 * @param content - Conteúdo a gerar.
 * @returns `true` quando traz tabelas.
 */
export function isReportDocument(
    content: ReportContent,
): content is Exclude<ReportContent, ReportData> {
    return "tables" in content
}
