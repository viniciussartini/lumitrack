import { describe, it, expect } from "vitest"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { prismaTest } from "@/shared/test/prisma-test.js"

describe("conexões dos bancos de teste", () => {
    // Com o commit síncrono, um disco ocupado segura cada gravação até o WAL
    // chegar ao disco, e os testes estouram o tempo limite sem defeito algum.
    it.each([
        ["unidade", prismaTest],
        ["HTTP", prismaHttpTest],
    ])("no banco de %s, o commit não espera o disco", async (_name, client) => {
        const [row] =
            await client.$queryRawUnsafe<{ synchronous_commit: string }[]>(
                "SHOW synchronous_commit",
            )

        expect(row!.synchronous_commit).toBe("off")
    })
})
