import type { Prisma, PrismaClient } from "@/generated/prisma/client.js"

/**
 * Bloqueia a linha do usuário até o fim da transação, para que revogar não
 * corra junto com o que cria acesso: emitir a sessão de um login, renová-la ou
 * gravar um pedido de recuperação ou de troca de e-mail. Sem o bloqueio, a
 * revogação não enxerga o que uma operação em andamento ainda não gravou.
 * Precisa ser a primeira operação da transação; uma que já começa alterando o
 * usuário tem o mesmo efeito.
 *
 * @param client - Cliente da transação, ou o cliente Prisma numa transação em lista.
 * @param userId - Dono das sessões.
 * @returns A consulta, para entrar na transação.
 */
export function lockUserSessions(client: PrismaClient | Prisma.TransactionClient, userId: string) {
    return client.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`
}
