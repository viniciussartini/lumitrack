import { describe, it, expect } from "vitest"
import { formatListenAddress } from "@/shared/listenAddress.js"

describe("formatListenAddress", () => {
    it("junta endereço e porta de um servidor IPv4", () => {
        expect(formatListenAddress({ address: "127.0.0.1", family: "IPv4", port: 4100 })).toBe(
            "127.0.0.1:4100",
        )
    })

    it("põe o endereço IPv6 entre colchetes, para a porta não se confundir com ele", () => {
        expect(formatListenAddress({ address: "::1", family: "IPv6", port: 1883 })).toBe(
            "[::1]:1883",
        )
    })

    it.each([null, "/tmp/simulador.sock"])("aceita servidor sem porta (%s)", (address) => {
        expect(formatListenAddress(address)).toBe("endereço desconhecido")
    })
})
