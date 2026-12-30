import { z } from "zod"
import { AUDIT_ACTIONS } from "@/shared/audit/audit.types.js"

const auditOutcomeValues = ["SUCCESS", "FAILURE"] as const

// Mesmo padrão de data de consumption.schema.ts — aceita datetime com offset
// ou apenas a data (YYYY-MM-DD), sempre coagido para Date.
const isoDate = z.iso.datetime({ offset: true }).or(z.iso.date()).pipe(z.coerce.date())

// Query params do endpoint administrativo de consulta do audit log
// (A09/Art. 48). Todos os filtros são opcionais — sem nenhum, retorna
// tudo, paginado.
export const auditLogQuerySchema = z.object({
    userId: z.uuid({ message: "userId inválido" }).optional(),
    action: z.enum(AUDIT_ACTIONS).optional(),
    outcome: z.enum(auditOutcomeValues).optional(),
    resourceType: z.string().min(1).optional(),
    resourceId: z.string().min(1).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    // Teto de 200 — evita que uma página excessivamente grande vire uma
    // forma de exfiltração/abuso do endpoint administrativo.
    pageSize: z.coerce.number().int().min(1).max(200).optional().default(50),
})

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>
