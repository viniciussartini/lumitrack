import { describe, it, expect, vi, afterEach } from "vitest"
import { getCsrfToken, getRefreshCsrfToken } from "@/lib/csrf"

// O jsdom em http recusa gravar cookie com prefixo, então a leitura é simulada.
const withCookies = (value: string) => vi.spyOn(document, "cookie", "get").mockReturnValue(value)

afterEach(() => {
    vi.restoreAllMocks()
})

describe("leitura dos cookies CSRF", () => {
    it.each([
        ["sessão", getCsrfToken, "lumitrack_csrf"],
        ["renovação", getRefreshCsrfToken, "lumitrack_refresh_csrf"],
    ])("%s: lê o nome sem prefixo, usado fora de produção", (_label, read, name) => {
        withCookies(`outro=1; ${name}=simples`)

        expect(read()).toBe("simples")
    })

    it.each([
        ["sessão", getCsrfToken, "lumitrack_csrf"],
        ["renovação", getRefreshCsrfToken, "lumitrack_refresh_csrf"],
    ])("%s: prefere o nome com __Host-", (_label, read, name) => {
        withCookies(`${name}=plantado; __Host-${name}=legitimo`)

        expect(read()).toBe("legitimo")
    })

    it("devolve null sem cookie", () => {
        withCookies("outro=1")

        expect(getCsrfToken()).toBeNull()
    })
})
