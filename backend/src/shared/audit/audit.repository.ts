import { PrismaClient, Prisma } from "@/generated/prisma/client.js"
import type { AuditAction, AuditEntryInput, AuditOutcome } from "@/shared/audit/audit.types.js"
import { withPurgeTimeout } from "@/shared/database/withPurgeTimeout.js"

type PrismaAuditLog = NonNullable<Awaited<ReturnType<PrismaClient["auditLog"]["findUnique"]>>>

export type AuditLogResponse = PrismaAuditLog

// Filtros do endpoint administrativo de consulta do audit log (A09/
// Art. 48). Todos opcionais — nenhum filtro aplicado retorna tudo (paginado).
export type AuditLogFilters = {
    userId?: string
    action?: AuditAction
    outcome?: AuditOutcome
    resourceType?: string
    resourceId?: string
    from?: Date
    to?: Date
}

export type PaginatedAuditLogs = {
    items: AuditLogResponse[]
    total: number
    page: number
    pageSize: number
}

/**
 * Persistência da trilha de auditoria: gravação, consulta do titular, consulta
 * administrativa e expurgo.
 */
export class AuditRepository {
    /**
     * @param prisma - Client do banco.
     */
    constructor(private readonly prisma: PrismaClient) {}

    /**
     * Grava um evento da trilha. Campo ausente vira nulo.
     *
     * @param entry - Evento a registrar.
     */
    async create(entry: AuditEntryInput): Promise<void> {
        await this.prisma.auditLog.create({
            data: {
                userId: entry.userId ?? null,
                action: entry.action,
                outcome: entry.outcome,
                resourceType: entry.resourceType ?? null,
                resourceId: entry.resourceId ?? null,
                ipAddress: entry.ipAddress ?? null,
                userAgent: entry.userAgent ?? null,
                ...(entry.metadata ? { metadata: entry.metadata as Prisma.InputJsonValue } : {}),
            },
        })
    }

    /**
     * Usado pela exportação de dados do titular (Art. 18 LGPD): o próprio audit log é
     * dado pessoal do titular, sobre ele. Janela e teto evitam carregar o histórico
     * inteiro de uma conta com muito uso.
     *
     * @param userId - Id do titular.
     * @param options - Início da janela e número máximo de registros.
     * @param options.since - Registro mais antigo a trazer.
     * @param options.limit - Teto de registros.
     * @returns Os registros mais recentes primeiro.
     */
    async findByUserId(
        userId: string,
        options: { since: Date; limit: number },
    ): Promise<AuditLogResponse[]> {
        return this.prisma.auditLog.findMany({
            where: { userId, createdAt: { gte: options.since } },
            orderBy: { createdAt: "desc" },
            take: options.limit,
        })
    }

    /**
     * Retenção e expurgo (Art. 15/16 LGPD): mantém os registros por
     * DATA_RETENTION_AUDIT_LOG_DAYS (default ~2 anos) — equilíbrio entre o Art. 48
     * (capacidade de reconstruir incidentes) e o princípio de minimização do Art. 15/16
     * (não guardar dados além do necessário). Remoção completa (não anonimização) —
     * decisão registrada com o usuário.
     *
     * @param threshold - Registros criados antes deste instante são apagados.
     * @returns Quantidade apagada.
     */
    async deleteOlderThan(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.auditLog.deleteMany({
                where: { createdAt: { lt: threshold } },
            })
            return result.count
        })
    }

    /**
     * Endpoint administrativo de consulta do audit log (A09/Art. 48). Único ponto do
     * repository com filtros arbitrários + paginação — os demais métodos são consultas
     * fixas (findByUserId) ou de manutenção (deleteOlderThan).
     *
     * @param filters - Critérios opcionais, combinados com E.
     * @param page - Página, a partir de 1.
     * @param pageSize - Itens por página.
     * @returns A página pedida e o total que casa com os filtros.
     */
    async findMany(
        filters: AuditLogFilters,
        page: number,
        pageSize: number,
    ): Promise<PaginatedAuditLogs> {
        const where: Prisma.AuditLogWhereInput = {
            ...(filters.userId && { userId: filters.userId }),
            ...(filters.action && { action: filters.action }),
            ...(filters.outcome && { outcome: filters.outcome }),
            ...(filters.resourceType && { resourceType: filters.resourceType }),
            ...(filters.resourceId && { resourceId: filters.resourceId }),
            ...((filters.from || filters.to) && {
                createdAt: {
                    ...(filters.from && { gte: filters.from }),
                    ...(filters.to && { lte: filters.to }),
                },
            }),
        }

        const [items, total] = await Promise.all([
            this.prisma.auditLog.findMany({
                where,
                // `id` desempata registros com o mesmo createdAt (rajadas no mesmo
                // milissegundo): sem ele o PostgreSQL não garante a mesma ordem entre
                // duas consultas e skip/take repetem ou omitem linhas entre páginas.
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            this.prisma.auditLog.count({ where }),
        ])

        return { items, total, page, pageSize }
    }
}
