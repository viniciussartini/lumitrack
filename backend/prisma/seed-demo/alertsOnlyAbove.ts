import type { PrismaClient } from "@/generated/prisma/client.js"
import { DEMO_ACCOUNT_EMAILS } from "@/shared/config/demoAccounts.js"

/**
 * Passa para "só acima" os alertas de potência que já existem nas contas de
 * demonstração. Os episódios gravados ficam como estão, e rodar de novo não
 * muda nada.
 *
 * @param prisma - Cliente Prisma do banco a corrigir.
 * @returns Quantidade de alertas alterados.
 */
export async function markDemoAlertsOnlyAbove(prisma: PrismaClient): Promise<number> {
    const { count } = await prisma.alert.updateMany({
        where: { onlyAbove: false, user: { email: { in: [...DEMO_ACCOUNT_EMAILS] } } },
        data: { onlyAbove: true },
    })
    return count
}
