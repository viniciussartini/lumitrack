import type { Prisma, PrismaClient } from "@/generated/prisma/client.js"

/**
 * Bloqueia a linha do usuário até o fim da transação, para que revogar e
 * renovar as sessões dele não corram ao mesmo tempo. Sem o bloqueio, uma
 * revogação não enxerga os tokens que uma renovação em andamento ainda não
 * gravou. Precisa ser a primeira operação da transação; uma que já começa
 * alterando o usuário (troca de senha ou de e-mail) tem o mesmo efeito.
 *
 * @param client - Cliente da transação, ou o cliente Prisma numa transação em lista.
 * @param userId - Dono das sessões.
 * @returns A consulta, para entrar na transação.
 */
export function lockUserSessions(client: PrismaClient | Prisma.TransactionClient, userId: string) {
    return client.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`
}
