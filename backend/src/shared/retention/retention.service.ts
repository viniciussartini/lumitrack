import type { AuthRepository } from "@/modules/auth/auth.repository.js"
import type { AuditRepository } from "@/shared/audit/audit.repository.js"
import type { MeterReadingRepository } from "@/modules/meter/meter-reading.repository.js"
import type { AlertTriggerEventRepository } from "@/modules/alert/alert-trigger-event.repository.js"
import type { ReportRepository } from "@/modules/report/report.repository.js"
import type { TariffFlagHistoryRepository } from "@/modules/tariff-flag/tariff-flag-history.repository.js"
import { logger } from "@/shared/logger/logger.js"
import { DAY_MS } from "@/shared/time/durations.js"

const log = logger.child({ module: "RetentionService" })

// Retenção e expurgo de dados. As 5 primeiras chaves são o número de dias
// de retenção após o evento que torna o dado "inativo" (token
// expirado/revogado, reset ou troca de e-mail usados/expirados, log antigo) —
// depois disso, o dado é removido. As demais (ADR-0014) já não são Art. 15/16 — sem
// titular real, é armazenamento/performance, não prazo LGPD. Vem de env.ts
// (DATA_RETENTION_*), nunca hardcoded aqui, para que o período possa ser
// ajustado sem deploy de código.
export type RetentionDays = {
    authToken: number
    passwordReset: number
    emailChange: number
    auditLog: number
    refreshToken: number
    meterReading: number
    alertTriggerEvent: number
    mfaBackupCode: number
    tariffFlagHistory: number
    report: number
}

/** Linhas apagadas por etapa; `null` quando a etapa falhou. */
export type PurgeSummary = {
    authTokensDeleted: number | null
    resetRequestsDeleted: number | null
    emailChangesDeleted: number | null
    auditLogsDeleted: number | null
    refreshTokensDeleted: number | null
    meterReadingsDeleted: number | null
    alertTriggerEventsDeleted: number | null
    mfaBackupCodesDeleted: number | null
    tariffFlagHistoryDeleted: number | null
    reportsDeleted: number | null
}

function daysAgo(days: number): Date {
    return new Date(Date.now() - days * DAY_MS)
}

/** Apaga o que passou do prazo de retenção, categoria por categoria. */
export class RetentionService {
    /**
     * @param authRepository - Tokens, redefinições de senha e trocas de e-mail.
     * @param auditRepository - Trilha de auditoria.
     * @param meterReadingRepository - Leituras dos medidores.
     * @param alertTriggerEventRepository - Histórico de disparos de alerta.
     * @param tariffFlagHistoryRepository - Histórico de bandeiras.
     * @param reportRepository - Relatórios emitidos.
     * @param retentionDays - Prazo de cada categoria, em dias.
     */
    constructor(
        private readonly authRepository: AuthRepository,
        private readonly auditRepository: AuditRepository,
        private readonly meterReadingRepository: MeterReadingRepository,
        private readonly alertTriggerEventRepository: AlertTriggerEventRepository,
        private readonly tariffFlagHistoryRepository: TariffFlagHistoryRepository,
        private readonly reportRepository: ReportRepository,
        private readonly retentionDays: RetentionDays,
    ) {}

    // Cada etapa falha sozinha: um erro numa delas não pode deixar as
    // seguintes sem expurgo até o próximo ciclo.
    private async runStep(step: string, purge: () => Promise<number>): Promise<number | null> {
        try {
            return await purge()
        } catch (err) {
            log.error({ step, err }, "Falha numa etapa do expurgo de retenção")
            return null
        }
    }

    /**
     * Ponto de entrada único, chamado pelo RetentionPurgeScheduler (1x no boot + a cada
     * 24h) — também exposto diretamente para testes, sem precisar esperar o scheduler.
     *
     * @returns Quantos registros cada categoria perdeu, `null` na etapa que falhou.
     */
    async purgeExpiredData(): Promise<PurgeSummary> {
        const authTokensDeleted = await this.runStep("authTokens", () =>
            this.authRepository.deleteExpiredOrRevokedTokens(daysAgo(this.retentionDays.authToken)),
        )
        const resetRequestsDeleted = await this.runStep("resetRequests", () =>
            this.authRepository.deleteExpiredPasswordResets(
                daysAgo(this.retentionDays.passwordReset),
            ),
        )
        const emailChangesDeleted = await this.runStep("emailChanges", () =>
            this.authRepository.deleteExpiredEmailChanges(daysAgo(this.retentionDays.emailChange)),
        )
        const auditLogsDeleted = await this.runStep("auditLogs", () =>
            this.auditRepository.deleteOlderThan(daysAgo(this.retentionDays.auditLog)),
        )
        const refreshTokensDeleted = await this.runStep("refreshTokens", () =>
            this.authRepository.deleteExpiredOrRevokedRefreshTokens(
                daysAgo(this.retentionDays.refreshToken),
            ),
        )
        const meterReadingsDeleted = await this.runStep("meterReadings", () =>
            this.meterReadingRepository.deleteOlderThan(daysAgo(this.retentionDays.meterReading)),
        )
        const alertTriggerEventsDeleted = await this.runStep("alertTriggerEvents", () =>
            this.alertTriggerEventRepository.deleteOlderThan(
                daysAgo(this.retentionDays.alertTriggerEvent),
            ),
        )
        const mfaBackupCodesDeleted = await this.runStep("mfaBackupCodes", () =>
            this.authRepository.deleteUsedMfaBackupCodes(daysAgo(this.retentionDays.mfaBackupCode)),
        )
        const tariffFlagHistoryDeleted = await this.runStep("tariffFlagHistory", () =>
            this.tariffFlagHistoryRepository.deleteOlderThan(
                daysAgo(this.retentionDays.tariffFlagHistory),
            ),
        )
        const reportsDeleted = await this.runStep("reports", () =>
            this.reportRepository.deleteOlderThan(daysAgo(this.retentionDays.report)),
        )

        const summary: PurgeSummary = {
            authTokensDeleted,
            resetRequestsDeleted,
            emailChangesDeleted,
            auditLogsDeleted,
            refreshTokensDeleted,
            meterReadingsDeleted,
            alertTriggerEventsDeleted,
            mfaBackupCodesDeleted,
            tariffFlagHistoryDeleted,
            reportsDeleted,
        }
        log.info(summary, "Expurgo de retenção concluído")
        return summary
    }
}
