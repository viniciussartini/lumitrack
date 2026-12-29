import { describe, it, expect, vi, beforeEach } from "vitest"
import { api, onSessionLost } from "@/services/api"

describe("api", () => {
    beforeEach(() => {
        vi.stubGlobal("fetch", vi.fn())
    })

    it("faz GET com o prefixo /api e retorna o JSON parseado", async () => {
        const mockResponse = { host: "localhost", port: 1883 }
        vi.mocked(fetch).mockResolvedValue(
            new Response(JSON.stringify(mockResponse), { status: 200 }),
        )

        const result = await api.getBrokerInfo()

        expect(fetch).toHaveBeenCalledWith(
            "/api/broker/info",
            expect.objectContaining({
                headers: expect.objectContaining({ "Content-Type": "application/json" }),
            }),
        )
        expect(result).toEqual(mockResponse)
    })

    it("faz POST com method e body corretos", async () => {
        vi.mocked(fetch).mockResolvedValue(
            new Response(JSON.stringify({ id: "1", name: "Casa Teste", devices: [] }), {
                status: 201,
            }),
        )

        await api.createNetwork("Casa Teste")

        expect(fetch).toHaveBeenCalledWith(
            "/api/networks",
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({ name: "Casa Teste" }),
            }),
        )
    })

    it("retorna undefined em respostas 204 sem tentar parsear JSON", async () => {
        vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }))

        const result = await api.deleteNetwork("id-1")

        expect(result).toBeUndefined()
    })

    it("lança Error com a mensagem do corpo quando a resposta não é ok", async () => {
        vi.mocked(fetch).mockResolvedValue(
            new Response(JSON.stringify({ status: "error", message: "Rede não encontrada" }), {
                status: 404,
            }),
        )

        await expect(api.deleteNetwork("id-inexistente")).rejects.toThrow("Rede não encontrada")
    })

    it("lança Error genérico se a resposta de erro não tiver corpo JSON válido", async () => {
        vi.mocked(fetch).mockResolvedValue(new Response("not json", { status: 500 }))

        await expect(api.deleteNetwork("id-1")).rejects.toThrow("Falha na requisição (500)")
    })

    it("não envia credencial própria: quem autentica é o cookie", async () => {
        vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 200 }))

        await api.getBrokerInfo()

        const headers = vi.mocked(fetch).mock.calls[0]?.[1]?.headers as Record<string, string>
        expect(headers["Authorization"]).toBeUndefined()
    })

    it("avisa que a sessão terminou quando uma chamada volta 401", async () => {
        const lost = vi.fn()
        const stop = onSessionLost(lost)
        vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 401 }))

        await expect(api.listNetworks()).rejects.toThrow()

        expect(lost).toHaveBeenCalledTimes(1)
        stop()
    })

    it("token recusado no login não é sessão terminada", async () => {
        const lost = vi.fn()
        const stop = onSessionLost(lost)
        vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 401 }))

        await expect(api.login("errado")).rejects.toMatchObject({ status: 401 })

        expect(lost).not.toHaveBeenCalled()
        stop()
    })

    it("sem sessão, getSession devolve null", async () => {
        vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 401 }))

        await expect(api.getSession()).resolves.toBeNull()
    })
})
