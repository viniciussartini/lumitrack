import dnsModule, { promises as dns } from "node:dns"
import { connect } from "node:net"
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

    it("a resolução por callback também é recusada", async () => {
        const error = await new Promise((resolve) => dnsModule.lookup("simulador.test", resolve))

        expect(error).toMatchObject({
            message: "ENOTFOUND simulador.test (fora do DNS dos testes)",
        })
    })

    it("uma conexão de rede a um nome fictício falha sem consultar o DNS", async () => {
        const error = await new Promise((resolve) => {
            connect({ host: "broker.local", port: 1883 }).on("error", resolve)
        })

        expect(error).toMatchObject({ message: "ENOTFOUND broker.local (fora do DNS dos testes)" })
    })
})
