import type { ConsumptionRepository } from "@/modules/consumption/consumption.repository.js"
import type { ConsumptionService } from "@/modules/consumption/consumption.service.js"
import type { GoalRepository } from "@/modules/goal/goal.repository.js"
import type { MeterRepository } from "@/modules/meter/meter.repository.js"
import type {
    PropertyRepository,
    PropertyResponse,
} from "@/modules/property/property.repository.js"
import type { AreaRepository } from "@/modules/area/area.repository.js"
import type { DeviceRepository } from "@/modules/device/device.repository.js"
import type { DistributorRepository } from "@/modules/distributor/distributor.repository.js"
import type { AlertTriggerEventRepository } from "@/modules/alert/alert-trigger-event.repository.js"
import type { MeterDemandRollupRepository } from "@/modules/meter/meter-demand-rollup.repository.js"
import type { MeterQualityRepository } from "@/modules/meter/meter-quality.repository.js"
import type {
    CreateReportInput as NewReportRecord,
    ReportRepository,
    ReportResponse,
} from "@/modules/report/report.repository.js"
import {
    createReportSchema,
    monthToPeriod,
    reportIdParamsSchema,
    resolveReportPeriod,
    type CreateReportInput,
} from "@/modules/report/report.schema.js"
import type {
    ReportBase,
    ReportChildRow,
    ReportContent,
    DemandRow,
    ReportData,
    ReportKpis,
    ReportMonthlyExtras,
} from "@/modules/report/report.types.js"
import { UnsupportedReportTargetError } from "@/modules/report/report.errors.js"
import { buildAlertsDocument } from "@/modules/report/documents/alertsDocument.js"
import { buildDemandDocument } from "@/modules/report/documents/demandDocument.js"
import { buildPowerQualityDocument } from "@/modules/report/documents/powerQualityDocument.js"
import {
    buildDemandRows,
    buildGroupAContent,
    fetchMarketMonths,
} from "@/modules/report/groupAContent.js"
import type { PropertyComparisonService } from "@/modules/consumption/comparison/property-comparison.service.js"
import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"
import { resolveContractedDemands } from "@/shared/tariff/contractedDemand.js"
import { generateReportCsv } from "@/modules/report/generators/reportCsv.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import { buildReportFileName } from "@/modules/report/generators/format.js"
import { resolveOwnedRootProperty } from "@/shared/targetResolution.js"
import { NotFoundError, ValidationError } from "@/shared/errors/AppError.js"
import { paginationQuerySchema, type Paginated } from "@/shared/pagination.js"
import { parseOrThrow } from "@/shared/validation/parseOrThrow.js"
import { DAY_MS } from "@/shared/time/durations.js"
import { fromSaoPauloLocal } from "@/shared/time/localTime.js"

// Teto do arquivo gerado — o conteúdo mora no banco (ADR-0023), então um
// relatório fora do esperado precisa falhar em vez de inflar a tabela.
export const MAX_REPORT_BYTES = 5 * 1024 * 1024

// Teto de relatórios manuais guardados por usuário: sem ele, um usuário (ou uma
// conta de demonstração compartilhada) encheria o banco com arquivos de até
// 5 MB até a retenção expurgá-los.
export const MAX_MANUAL_REPORTS_PER_USER = 100

// A conta de demonstração é compartilhada e não exclui relatório, então a
// emissão descarta os manuais mais antigos em vez de recusar no teto.
export const MAX_DEMO_MANUAL_REPORTS = 10

// O maior período emitido (o anual agendado, 366 dias) tem no máximo 367
// baldes diários, contando o parcial de uma janela que não começa à meia-noite local.
export const MAX_DAILY_BUCKETS = 370

// Teto de episódios de um relatório de alertas: acima disso o arquivo ficaria
// ilegível, e o usuário é orientado a reduzir o período.
const MAX_ALERT_EPISODES = 1000

type ConsumptionLikeInput = Extract<CreateReportInput, { type: "MONTHLY" | "CONSUMPTION" }>

const CONTENT_TYPES = { PDF: "application/pdf", CSV: "text/csv; charset=utf-8" } as const

type TargetKind = ReportData["target"]["kind"]

const TARGET_KIND_BY_TYPE: Record<CreateReportInput["targetType"], TargetKind> = {
    PROPERTY: "Propriedade",
    AREA: "Área",
    DEVICE: "Dispositivo",
}

function round(value: number, fractionDigits: number): number {
    const factor = 10 ** fractionDigits
    return Math.round(value * factor) / factor
}

function describeTariff(property: PropertyResponse): string {
    if (property.tariffGroup === "GROUP_A") {
        return property.tariffSubgroup ? `Grupo A · ${property.tariffSubgroup}` : "Grupo A"
    }
    return property.billingClass ? `Grupo B · ${property.billingClass}` : "Grupo B"
}

/**
 * Mês anterior a um mês no formato "AAAA-MM".
 *
 * @param month - Mês de referência, já validado pelo schema.
 * @returns O mês anterior, também em "AAAA-MM".
 */
function previousMonth(month: string): string {
    const [year, monthNumber] = month.split("-").map(Number) as [number, number]
    const date = new Date(Date.UTC(year, monthNumber - 2, 1))
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

/** Arquivo pronto para download. */
export interface ReportDownload {
    fileName: string
    contentType: string
    content: Buffer
}

/** Arquivo gerado e ainda não gravado. */
export interface RenderedReport extends ReportDownload {
    period: { from: Date; to: Date }
}

/**
 * Emissão de relatórios sob demanda: resolve o alvo (com checagem de posse),
 * agrega os dados, gera o arquivo e o grava como imutável.
 */
export class ReportService {
    /**
     * @param reportRepository - Persistência dos relatórios emitidos.
     * @param consumptionRepository - Leituras agregadas por dia e totais por medidor.
     * @param consumptionService - Fonte do custo mensal, que já resolve grupo tarifário e ACL.
     * @param meterRepository - Resolve o medidor vinculado a um alvo.
     * @param propertyRepository - Usado por {@link resolveRootProperty} para resolver a posse.
     * @param areaRepository - Usado por {@link resolveRootProperty} e para listar as áreas de uma propriedade.
     * @param deviceRepository - Usado por {@link resolveRootProperty} e para listar os dispositivos de uma área.
     * @param distributorRepository - Nome da distribuidora da propriedade.
     * @param alertTriggerEventRepository - Episódios de disparo, para o relatório de alertas.
     * @param meterQualityRepository - Estatísticas elétricas por fase, para o relatório de qualidade de energia.
     * @param meterDemandRollupRepository - Demanda medida do mês, para o relatório de demanda.
     * @param goalRepository - Meta de consumo do ano, para o relatório mensal.
     * @param comparisonService - Mercado livre contra cativo, para o mensal do Grupo A.
     * @param now - Relógio injetável, para os testes fixarem "hoje".
     */
    constructor(
        private readonly reportRepository: ReportRepository,
        private readonly consumptionRepository: ConsumptionRepository,
        private readonly consumptionService: Pick<ConsumptionService, "list">,
        private readonly meterRepository: MeterRepository,
        private readonly propertyRepository: PropertyRepository,
        private readonly areaRepository: AreaRepository,
        private readonly deviceRepository: DeviceRepository,
        private readonly distributorRepository: DistributorRepository,
        private readonly alertTriggerEventRepository: AlertTriggerEventRepository,
        private readonly meterQualityRepository: MeterQualityRepository,
        private readonly meterDemandRollupRepository: MeterDemandRollupRepository,
        private readonly goalRepository: Pick<GoalRepository, "findAllByProperty">,
        private readonly comparisonService: Pick<PropertyComparisonService, "compareAclToAcr">,
        private readonly now: () => Date = () => new Date(),
    ) {}

    /**
     * Emite um relatório sob demanda e o grava.
     *
     * @param userId - Id do usuário autenticado (dono do alvo).
     * @param body - Corpo bruto do pedido, validado aqui.
     * @param isDemo - Conta de demonstração: guarda só os manuais mais recentes.
     * @returns Os metadados do relatório emitido; o arquivo sai por {@link getFile}.
     */
    async generate(userId: string, body: unknown, isDemo = false): Promise<ReportResponse> {
        const input = parseOrThrow(createReportSchema, body)
        const rendered = await this.render(userId, input)
        const manualReport: NewReportRecord = {
            userId,
            targetType: input.targetType,
            targetId: input.targetId,
            type: input.type,
            format: input.format,
            origin: "MANUAL",
            periodStart: rendered.period.from,
            periodEnd: rendered.period.to,
            fileName: rendered.fileName,
            content: rendered.content,
        }
        if (isDemo) {
            return this.reportRepository.createManualKeepingNewest(
                manualReport,
                MAX_DEMO_MANUAL_REPORTS,
            )
        }
        const report = await this.reportRepository.createManualIfBelowLimit(
            manualReport,
            MAX_MANUAL_REPORTS_PER_USER,
        )
        if (!report) {
            throw new ValidationError(
                `Limite de ${MAX_MANUAL_REPORTS_PER_USER} relatórios guardados atingido; exclua algum para gerar outro`,
            )
        }
        return report
    }

    /**
     * Gera o arquivo de um pedido já validado, sem gravá-lo. A checagem de
     * posse e de medidor acontece aqui, então serve tanto à emissão manual
     * quanto à agendada.
     *
     * @param userId - Dono do alvo.
     * @param input - Pedido validado (o teto de período é do chamador).
     * @returns O arquivo e o período que ele cobre.
     * @throws {NotFoundError} Alvo inexistente ou de outro usuário, ou alvo sem medidor.
     * @throws {ValidationError} Arquivo maior que o teto.
     */
    async render(userId: string, input: CreateReportInput): Promise<RenderedReport> {
        const period = resolveReportPeriod(input)
        const { property, meterId } = await this.resolveOwnedTarget(userId, input)

        const data = await this.buildContent(userId, input, period, property, meterId)
        const content =
            input.format === "PDF" ? await generateReportPdf(data) : generateReportCsv(data)
        if (content.length > MAX_REPORT_BYTES) {
            throw new ValidationError("O relatório gerado excede o tamanho máximo permitido")
        }

        return {
            period,
            content,
            contentType: CONTENT_TYPES[input.format],
            fileName: buildReportFileName(
                input.type,
                period,
                input.format === "PDF" ? "pdf" : "csv",
            ),
        }
    }

    /**
     * Histórico de relatórios do usuário, paginado.
     *
     * @param userId - Id do usuário autenticado.
     * @param query - Query string bruta (`page`, `pageSize`), validada aqui.
     * @returns Página de metadados, mais recentes primeiro.
     */
    async list(userId: string, query: unknown): Promise<Paginated<ReportResponse>> {
        const pagination = parseOrThrow(paginationQuerySchema, query)
        return this.reportRepository.findAllByUserPaginated(userId, pagination)
    }

    /**
     * Exclui um relatório do usuário, junto com o arquivo.
     *
     * @param userId - Id do usuário autenticado.
     * @param params - Parâmetros de rota brutos (`id`), validados aqui.
     * @throws {NotFoundError} Relatório inexistente ou de outro usuário — os dois casos são indistinguíveis de propósito.
     */
    async remove(userId: string, params: unknown): Promise<void> {
        const { id } = parseOrThrow(reportIdParamsSchema, params)
        const deleted = await this.reportRepository.deleteByIdAndUser(id, userId)
        if (!deleted) throw new NotFoundError("Relatório não encontrado")
    }

    /**
     * Arquivo de um relatório do usuário.
     *
     * @param userId - Id do usuário autenticado.
     * @param params - Parâmetros de rota brutos (`id`), validados aqui.
     * @returns O nome, o tipo de conteúdo e os bytes do arquivo.
     * @throws {NotFoundError} Relatório inexistente ou de outro usuário — os dois casos são indistinguíveis de propósito.
     */
    async getFile(userId: string, params: unknown): Promise<ReportDownload> {
        const { id } = parseOrThrow(reportIdParamsSchema, params)
        const file = await this.reportRepository.findFileByIdAndUser(id, userId)
        if (!file) throw new NotFoundError("Relatório não encontrado")
        return {
            fileName: file.fileName,
            contentType: CONTENT_TYPES[file.format],
            content: file.content,
        }
    }

    // Posse e medidor do alvo — toda falha aqui é fechada: alvo alheio responde
    // como inexistente, e alvo próprio sem medidor também é 404.
    private async resolveOwnedTarget(
        userId: string,
        input: CreateReportInput,
    ): Promise<{ property: PropertyResponse; meterId: string }> {
        const property = await resolveOwnedRootProperty(input.targetType, input.targetId, userId, {
            propertyRepository: this.propertyRepository,
            areaRepository: this.areaRepository,
            deviceRepository: this.deviceRepository,
        })

        if (
            input.type === "DEMAND" &&
            !(input.targetType === "PROPERTY" && property.tariffGroup === "GROUP_A")
        ) {
            throw new UnsupportedReportTargetError(
                "O relatório de demanda só se aplica a uma propriedade do Grupo A",
            )
        }

        const meter = await this.meterRepository.findByTarget(input.targetType, input.targetId)
        if (!meter) {
            throw new NotFoundError("Este alvo não possui medidor vinculado")
        }
        return { property, meterId: meter.id }
    }

    private async buildContent(
        userId: string,
        input: CreateReportInput,
        period: { from: Date; to: Date },
        property: PropertyResponse,
        meterId: string,
    ): Promise<ReportContent> {
        const base = await this.buildBase(input, period, property)

        switch (input.type) {
            case "ALERTS":
                return this.buildAlerts(base, meterId)
            case "POWER_QUALITY":
                return buildPowerQualityDocument(
                    base,
                    await this.meterQualityRepository.findStats(meterId, period.from, period.to),
                )
            case "DEMAND":
                return this.buildDemand(base, property, meterId)
            default:
                return this.buildConsumption(userId, base, input, property, meterId)
        }
    }

    private async buildBase(
        input: CreateReportInput,
        period: { from: Date; to: Date },
        property: PropertyResponse,
    ): Promise<ReportBase> {
        const [distributor, targetName] = await Promise.all([
            this.distributorRepository.findById(property.distributorId),
            this.resolveTargetName(input, property),
        ])
        return {
            type: input.type,
            generatedAt: this.now(),
            target: { kind: TARGET_KIND_BY_TYPE[input.targetType], name: targetName },
            property: {
                name: property.name,
                distributorName: distributor?.name ?? null,
                tariffLabel: describeTariff(property),
            },
            period,
        }
    }

    private async buildConsumption(
        userId: string,
        base: ReportBase,
        input: ConsumptionLikeInput,
        property: PropertyResponse,
        meterId: string,
    ): Promise<ReportData> {
        const { period } = base
        const daily = await this.consumptionRepository.findAggregated({
            meterId,
            granularity: "day",
            from: period.from,
            to: period.to,
            order: "asc",
            skip: 0,
            take: MAX_DAILY_BUCKETS,
        })
        const kpis = this.buildKpis(daily.items, period, base.generatedAt)
        const monthly =
            input.type === "MONTHLY"
                ? await this.buildMonthly(userId, input, meterId, kpis.totalKwh)
                : null

        const isGroupAMonthlyPdf =
            input.format === "PDF" &&
            input.targetType === "PROPERTY" &&
            property.tariffGroup === "GROUP_A"

        return {
            ...base,
            kpis,
            daily: daily.items.map((row) => ({
                day: row.bucketStart,
                kwhConsumed: round(row.kwhConsumed, 3),
                avgPowerW: round(row.avgPowerW, 1),
            })),
            children: await this.buildChildren(input, period, kpis.totalKwh),
            monthly: monthly?.extras ?? null,
            ...(monthly &&
                isGroupAMonthlyPdf &&
                (await this.buildGroupA(userId, property, meterId, monthly))),
        }
    }

    private async buildMonthly(
        userId: string,
        input: Extract<CreateReportInput, { type: "MONTHLY" }>,
        meterId: string,
        totalKwh: number,
    ) {
        const bill = await this.resolveMonthCost(userId, input)
        const previous = await this.buildMonthComparison(input.month, meterId, totalKwh)
        // A meta só aparece no PDF.
        const goal = input.format === "PDF" ? await this.buildGoal(userId, input, meterId) : null
        const extras: ReportMonthlyExtras = { costBrl: bill.costBrl, ...previous, goal }
        return { extras, bill, month: input.month }
    }

    private async buildGroupA(
        userId: string,
        property: PropertyResponse,
        meterId: string,
        {
            bill,
            month,
        }: { bill: { costBrl: number | null; breakdown?: GroupABreakdown }; month: string },
    ) {
        return buildGroupAContent(property, {
            distributor: await this.distributorRepository.findById(property.distributorId),
            rollups: await this.meterDemandRollupRepository.findByMeterAndPeriod(
                meterId,
                monthToPeriod(month).from,
            ),
            bill,
            market: await fetchMarketMonths(this.comparisonService, userId, property, month),
        })
    }

    private async buildAlerts(base: ReportBase, meterId: string): Promise<ReportContent> {
        const events = await this.alertTriggerEventRepository.findByMeterAndPeriod(
            meterId,
            base.period.from,
            base.period.to,
            MAX_ALERT_EPISODES + 1,
        )
        if (events.length > MAX_ALERT_EPISODES) {
            throw new ValidationError(
                `Há mais de ${MAX_ALERT_EPISODES} episódios no período; escolha um período menor`,
            )
        }
        return buildAlertsDocument(
            base,
            events.map((event) => ({
                alertName: event.alert.name,
                referencePowerKw: event.alert.referencePowerKw,
                tolerancePercent: event.alert.tolerancePercent,
                onlyAbove: event.alert.onlyAbove,
                startedAt: event.startedAt,
                endedAt: event.endedAt,
                durationSeconds: event.durationSeconds,
                minPowerW: event.minPowerW,
                avgPowerW: event.avgPowerW,
                maxPowerW: event.maxPowerW,
            })),
        )
    }

    // Demanda contratada só existe na propriedade do Grupo A (Verde ou Azul);
    // a medida do mês vem do rollup, sempre de uma janela completa de 15 min.
    private async buildDemand(
        base: ReportBase,
        property: PropertyResponse,
        meterId: string,
    ): Promise<ReportContent> {
        const modality = property.tariffModality
        if (modality !== "GREEN" && modality !== "BLUE") {
            throw new UnsupportedReportTargetError(
                "O relatório de demanda exige uma propriedade do Grupo A com modalidade Verde ou Azul",
            )
        }
        const contracted = resolveContractedDemands(property, modality)
        const rollups = await this.meterDemandRollupRepository.findByMeterAndPeriod(
            meterId,
            base.period.from,
        )

        const rows: DemandRow[] = buildDemandRows(contracted, rollups)
        return buildDemandDocument(base, modality === "GREEN" ? "Verde" : "Azul", rows)
    }

    /**
     * Nome do alvo pedido — o da propriedade já vem resolvido; área e
     * dispositivo precisam de uma leitura própria.
     *
     * @param input - Pedido validado.
     * @param property - Propriedade raiz do alvo.
     * @returns O nome a exibir no arquivo.
     */
    private async resolveTargetName(
        input: CreateReportInput,
        property: PropertyResponse,
    ): Promise<string> {
        if (input.targetType === "PROPERTY") return property.name
        const target =
            input.targetType === "AREA"
                ? await this.areaRepository.findById(input.targetId)
                : await this.deviceRepository.findById(input.targetId)
        if (!target) throw new NotFoundError("Alvo não encontrado")
        return target.name
    }

    // Média sobre os dias já transcorridos: num mês em curso, dividir pelo mês
    // inteiro subestimaria a média diária.
    private buildKpis(
        daily: { bucketStart: Date; kwhConsumed: number }[],
        period: { from: Date; to: Date },
        now: Date,
    ): ReportKpis {
        const totalKwh = daily.reduce((sum, row) => sum + row.kwhConsumed, 0)
        const elapsedMs = Math.min(period.to.getTime(), now.getTime()) - period.from.getTime()
        const elapsedDays = Math.max(0, Math.ceil(elapsedMs / DAY_MS))

        const peak = daily.reduce<{ bucketStart: Date; kwhConsumed: number } | null>(
            (best, row) => (best === null || row.kwhConsumed > best.kwhConsumed ? row : best),
            null,
        )

        return {
            totalKwh: round(totalKwh, 3),
            averageDailyKwh: elapsedDays > 0 ? round(totalKwh / elapsedDays, 3) : 0,
            peakDay: peak
                ? { day: peak.bucketStart, kwhConsumed: round(peak.kwhConsumed, 3) }
                : null,
        }
    }

    // Filhos do alvo: áreas de uma propriedade, dispositivos de uma área.
    // Dispositivo é folha — não tem quebra.
    private async buildChildren(
        input: ConsumptionLikeInput,
        period: { from: Date; to: Date },
        parentTotalKwh: number,
    ): Promise<ReportData["children"]> {
        if (input.targetType === "DEVICE") return null

        const isProperty = input.targetType === "PROPERTY"
        const children = isProperty
            ? await this.areaRepository.findAllByProperty(input.targetId)
            : await this.deviceRepository.findAllByArea(input.targetId)
        const childTarget = isProperty ? "AREA" : "DEVICE"

        const meters = await Promise.all(
            children.map((child) => this.meterRepository.findByTarget(childTarget, child.id)),
        )
        const meterIds = meters.flatMap((meter) => (meter ? [meter.id] : []))
        const totals = await this.consumptionRepository.findKwhTotalsByMeter(
            meterIds,
            period.from,
            period.to,
        )

        const rows: ReportChildRow[] = children.map((child, i) => {
            const meterId = meters[i]?.id
            const kwh = meterId === undefined ? undefined : totals.get(meterId)
            return {
                name: child.name,
                kwhConsumed: kwh === undefined ? null : round(kwh, 3),
                sharePercent:
                    kwh === undefined || parentTotalKwh <= 0
                        ? null
                        : round((kwh / parentTotalKwh) * 100, 1),
            }
        })
        rows.sort((a, b) => (b.kwhConsumed ?? -1) - (a.kwhConsumed ?? -1))

        return { kind: isProperty ? "Ambientes" : "Dispositivos", rows }
    }

    private async buildMonthComparison(month: string, meterId: string, totalKwh: number) {
        const previous = monthToPeriod(previousMonth(month))
        const previousTotals = await this.consumptionRepository.findKwhTotalsByMeter(
            [meterId],
            previous.from,
            previous.to,
        )
        const previousMonthKwh = previousTotals.get(meterId) ?? 0

        return {
            previousMonthKwh: round(previousMonthKwh, 3),
            variationPercent:
                previousMonthKwh > 0
                    ? round(((totalKwh - previousMonthKwh) / previousMonthKwh) * 100, 1)
                    : null,
        }
    }

    // Meta é da propriedade: área e dispositivo não têm. Vai de janeiro até o mês do relatório.
    private async buildGoal(
        userId: string,
        input: Extract<CreateReportInput, { type: "MONTHLY" }>,
        meterId: string,
    ): Promise<ReportMonthlyExtras["goal"]> {
        if (input.targetType !== "PROPERTY") return null

        const [year, month] = input.month.split("-").map(Number) as [number, number]
        const goals = await this.goalRepository.findAllByProperty(userId, input.targetId)
        const goal = goals.find((item) => item.year === year && item.unit === "KWH")
        if (!goal) return null

        const { items } = await this.consumptionRepository.findAggregated({
            meterId,
            granularity: "month",
            from: fromSaoPauloLocal(new Date(Date.UTC(year, 0, 1))),
            to: monthToPeriod(input.month).to,
            order: "asc",
            skip: 0,
            take: month,
        })
        // `bucketStart` é a hora de parede de São Paulo lida nos getters UTC.
        const kwhByMonth = new Map(
            items.map((item) => [item.bucketStart.getUTCMonth() + 1, item.kwhConsumed]),
        )

        return {
            year,
            months: goal.monthlyTargets.slice(0, month).map((targetKwh, i) => ({
                month: i + 1,
                kwh: kwhByMonth.get(i + 1) ?? null,
                targetKwh,
            })),
        }
    }

    // O custo mensal reaproveita o cálculo do módulo de consumo. Sub-níveis do
    // Grupo A e da Tarifa Branca não têm custo calculável (a conta é da
    // propriedade inteira): o consumo volta sem `costBrl` e aqui isso vira "sem
    // custo", não relatório quebrado. O `catch` de ValidationError cobre o que
    // sobra, como a modalidade do Grupo A ainda sem cálculo. O `NotFoundError`
    // é o catálogo tarifário não cadastrado: o alvo já passou pela posse.
    private async resolveMonthCost(
        userId: string,
        input: Extract<CreateReportInput, { type: "MONTHLY" }>,
    ): Promise<{ costBrl: number | null; breakdown?: GroupABreakdown }> {
        const { from, to } = monthToPeriod(input.month)
        try {
            const result = await this.consumptionService.list(userId, {
                targetType: input.targetType,
                targetId: input.targetId,
                granularity: "month",
                from,
                to,
                order: "asc",
                page: 1,
                pageSize: 1,
            })
            const item = result.items[0]
            const cost = item?.costBrl
            return {
                costBrl: cost === undefined ? null : round(cost, 2),
                ...(item?.groupA && { breakdown: item.groupA }),
            }
        } catch (error) {
            if (error instanceof ValidationError || error instanceof NotFoundError) {
                return { costBrl: null }
            }
            throw error
        }
    }
}
