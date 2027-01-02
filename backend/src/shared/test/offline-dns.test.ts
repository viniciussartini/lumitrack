import { promises as dns } from "node:dns"
import { describe, it, expect } from "vitest"

describe("DNS na suíte de testes", () => {
    it.each(["simulador.test", "broker.local", "medidor.exemplo.com", "novo-host"])(
        "%s é recusado sem consultar a rede",
        async (host) => {
            await expect(dns.lookup(host, { all: true })).rejects.toMatchObject({
                code: "ENOTFOUND",
                message: `ENOTFOUND ${host} (fora do DNS dos testes)`,
            })
        },
    )

    it("localhost continua resolvido pelo sistema", async () => {
        await expect(dns.lookup("localhost", { all: true })).resolves.not.toHaveLength(0)
    })
})
