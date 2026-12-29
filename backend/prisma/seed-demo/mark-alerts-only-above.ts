import "dotenv/config"
import { prisma } from "@/shared/database/prisma.js"
import { markDemoAlertsOnlyAbove } from "./alertsOnlyAbove.js"

// Uso: tsx prisma/seed-demo/mark-alerts-only-above.ts
// O backend em execução guarda os alertas em memória: reinicie-o depois.
async function main() {
    try {
        const count = await markDemoAlertsOnlyAbove(prisma)
        console.log(`${count} alerta(s) de demonstração passaram para "só acima".`)
    } finally {
        await prisma.$disconnect()
    }
}

main().catch((error) => {
    console.error("Atualização dos alertas falhou:", error)
    process.exit(1)
})
