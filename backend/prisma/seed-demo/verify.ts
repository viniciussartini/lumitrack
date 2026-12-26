import { prisma } from "@/shared/database/prisma.js"
import { DEMO_COMMERCIAL_EMAIL, DEMO_RESIDENTIAL_EMAIL } from "./constants.js"

export async function printSummary(
    residentialUserId: string,
    commercialUserId: string,
): Promise<void> {
    const meters = await prisma.meter.findMany({
        where: {
            OR: [
                { property: { userId: { in: [residentialUserId, commercialUserId] } } },
                { area: { property: { userId: { in: [residentialUserId, commercialUserId] } } } },
                {
                    device: {
                        area: {
                            property: { userId: { in: [residentialUserId, commercialUserId] } },
                        },
                    },
                },
            ],
        },
        select: { id: true, name: true, targetType: true, topic: true },
        orderBy: { name: "asc" },
    })

    const alertCount = await prisma.alert.count({
        where: { userId: { in: [residentialUserId, commercialUserId] } },
    })

    console.log("\n=== Seed de demonstração concluído ===")
    console.log(`Medidores criados: ${meters.length}`)
    for (const meter of meters) {
        console.log(`  - [${meter.targetType}] ${meter.name} (tópico: ${meter.topic})`)
    }

    console.log(`\nAlertas configurados: ${alertCount}`)
    console.log(
        "Nenhuma leitura foi gerada — o histórico nasce da ingestão IoT real, a partir do deploy.",
    )

    console.log("\nCredenciais de login:")
    console.log(`  Residencial: ${DEMO_RESIDENTIAL_EMAIL}`)
    console.log(`  Comercial:   ${DEMO_COMMERCIAL_EMAIL}`)
    // A senha nunca é impressa: a saída deste script vai para o log de deploy. Quem
    // precisa dela define DEMO_SEED_PASSWORD antes de rodar.
    console.log("  (senha: a definida em DEMO_SEED_PASSWORD; sem ela, uma aleatória é gerada)")
}
