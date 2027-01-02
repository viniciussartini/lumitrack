import type { AuditRepository } from "@/shared/audit/audit.repository.js"
import type { AuditEntryInput } from "@/shared/audit/audit.types.js"
import { logger } from "@/shared/logger/logger.js"

/** Registro de eventos de auditoria, isolado do sucesso da ação auditada. */
export class AuditService {
    /**
     * @param auditRepository - Onde a trilha é gravada.
     */
    constructor(private readonly auditRepository: AuditRepository) {}

    /**
     * Nunca deixa uma falha ao persistir o audit log derrubar a requisição que está
     * sendo auditada — a ação de negócio (login, CRUD, etc.) já aconteceu; perder o
     * registro de auditoria é grave, mas não tão grave quanto quebrar a funcionalidade
     * por causa dela. A falha em si vai pro logger estruturado para não passar
     * despercebida.
     *
     * O logger de aplicação recebe só um resumo não-identificante — nunca a entrada
     * inteira (A09 / LGPD Art. 6º III/VII): `metadata`, `ipAddress` e `userAgent` são
     * legítimos só na tabela `audit_logs` (Art. 48), não num agregador de log de
     * terceiro.
     *
     * @param entry - Evento ocorrido.
     */
    async record(entry: AuditEntryInput): Promise<void> {
        logger.info(
            {
                audit: {
                    action: entry.action,
                    outcome: entry.outcome,
                    resourceType: entry.resourceType ?? null,
                    userId: entry.userId ?? null,
                },
            },
            `audit:${entry.action}`,
        )

        try {
            await this.auditRepository.create(entry)
        } catch (error) {
            logger.error({ err: error, action: entry.action }, "Falha ao persistir audit log")
        }
    }
}
