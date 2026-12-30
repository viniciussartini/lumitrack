import { afterEach, describe, expect, it } from "vitest"
import { env } from "@/config/env.js"
import {
    mayUseSimulator,
    pointsToSimulator,
    reusingAddresses,
} from "@/shared/security/simulatorHost.js"

const DNS: Record<string, string[]> = {
    "simulador.test": ["172.20.0.5"],
    "apelido-do-container": ["172.20.0.5"],
    "outro.test": ["172.20.0.9"],
}

const resolve = async (host: string): Promise<string[]> => {
    if (/^[\d.:a-f]+$/i.test(host)) return [host]
    const addresses = DNS[host]
    if (!addresses) throw new Error("ENOTFOUND")
    return addresses
}

afterEach(() => {
    env.SIMULATOR_ALLOW_REGULAR_ACCOUNTS = false
})

describe("pointsToSimulator", () => {
    it.each([
        ["pelo nome", "simulador.test"],
        ["com maiúsculas e ponto final", "Simulador.TEST."],
        ["por outro nome do mesmo endereço", "apelido-do-container"],
        ["pelo endereço IP", "172.20.0.5"],
        ["pelo IPv4 mapeado em IPv6", "::ffff:172.20.0.5"],
    ])("reconhece o simulador %s", async (_caso, host) => {
        await expect(pointsToSimulator(host, resolve)).resolves.toBe(true)
    })

    it.each(["outro.test", "172.20.0.9", "nao-resolve.test"])(
        "não confunde %s com o simulador",
        async (host) => {
            await expect(pointsToSimulator(host, resolve)).resolves.toBe(false)
        },
    )
})

describe("mayUseSimulator", () => {
    it("libera a conta de demonstração", () => {
        expect(mayUseSimulator(true)).toBe(true)
    })

    it("libera a conta comum só com a variável de desenvolvimento", () => {
        expect(mayUseSimulator(false)).toBe(false)
        env.SIMULATOR_ALLOW_REGULAR_ACCOUNTS = true
        expect(mayUseSimulator(false)).toBe(true)
    })
})

describe("nome com muitos pontos", () => {
    it("é normalizado sem travar o processo", async () => {
        const host = `${".".repeat(100_000)}a`
        const start = performance.now()
        await pointsToSimulator(host, resolve)
        expect(performance.now() - start).toBeLessThan(500)
    })
})

describe("reusingAddresses", () => {
    it.each(["outro.test", "Outro.TEST."])(
        "devolve os endereços já validados para %s, sem resolver de novo",
        async (name) => {
            const reused = reusingAddresses("Outro.Test.", ["10.0.0.1"], resolve)
            await expect(reused(name)).resolves.toEqual(["10.0.0.1"])
        },
    )

    it("resolve os demais nomes", async () => {
        const reused = reusingAddresses("outro.test", ["10.0.0.1"], resolve)
        await expect(reused("simulador.test")).resolves.toEqual(["172.20.0.5"])
    })
})
