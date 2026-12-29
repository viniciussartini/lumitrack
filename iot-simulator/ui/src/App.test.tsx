import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import App from "./App"
import { FakeEventSource } from "@/tests/fakeEventSource"

const TOKEN = "token-certo"
// 22h10 em São Paulo.
const EXPIRES_AT = Date.parse("2026-01-02T01:10:00Z")

const server = { loggedIn: false, locked: false, down: false }

function json(status: number, body: unknown = {}): Response {
    return new Response(status === 204 ? null : JSON.stringify(body), { status })
}

function session(init?: RequestInit): Response {
    if (init?.method === "DELETE") {
        server.loggedIn = false
        return json(204)
    }
    if (init?.method === "POST") {
        if (server.locked) return json(429)
        const { token } = JSON.parse(init.body as string) as { token: string }
        if (token !== TOKEN) return json(401)
        server.loggedIn = true
        return json(201, { expiresAt: EXPIRES_AT })
    }
    return server.loggedIn ? json(200, { expiresAt: EXPIRES_AT }) : json(401)
}

const fakeFetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (server.down) throw new TypeError("fora do ar")
    if (url === "/api/session") return session(init)
    if (!server.loggedIn) return json(401)
    return json(200, { host: "localhost", port: 1883 })
})

function renderApp() {
    const user = userEvent.setup()
    const view = render(
        <QueryClientProvider client={new QueryClient()}>
            <App />
        </QueryClientProvider>,
    )
    return { user, ...view }
}

const tokenField = () => screen.findByLabelText("Token do simulador")

async function logIn(user: ReturnType<typeof userEvent.setup>, token = TOKEN) {
    await user.type(await tokenField(), `${token}{Enter}`)
}

beforeEach(() => {
    Object.assign(server, { loggedIn: false, locked: false, down: false })
    fakeFetch.mockClear()
    localStorage.clear()
    FakeEventSource.instances = []
    vi.stubGlobal("fetch", fakeFetch)
    vi.stubGlobal("EventSource", FakeEventSource)
})

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("acesso ao painel", () => {
    it("sem sessão, pede o token sem avisar de nada", async () => {
        const { container } = renderApp()

        expect(await tokenField()).toHaveAttribute("type", "password")
        expect(screen.getByText("A sessão dura 12 horas neste navegador.")).toBeInTheDocument()
        expect(screen.queryByText(/Sua sessão terminou/)).toBeNull()
        const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } })
        expect(result.violations.map(({ id }) => id)).toEqual([])
    })

    it("mostra e oculta o token", async () => {
        const { user } = renderApp()
        const field = await tokenField()

        await user.click(screen.getByRole("button", { name: "Mostrar token" }))
        expect(field).toHaveAttribute("type", "text")
        await user.click(screen.getByRole("button", { name: "Ocultar token" }))
        expect(field).toHaveAttribute("type", "password")
    })

    it("não envia o campo vazio", async () => {
        const { user } = renderApp()
        await tokenField()

        await user.click(screen.getByRole("button", { name: "Entrar" }))

        expect(screen.getByRole("alert")).toHaveTextContent("Informe o token.")
        expect(fakeFetch).toHaveBeenCalledTimes(1)
    })

    it("aponta o token errado e devolve o foco ao campo", async () => {
        const { user } = renderApp()

        await logIn(user, "errado")

        expect(await screen.findByRole("alert")).toHaveTextContent("Token incorreto.")
        expect(await tokenField()).toHaveAttribute("aria-invalid", "true")
        expect(await tokenField()).toHaveFocus()
    })

    it("trava o formulário depois do excesso de tentativas", async () => {
        server.locked = true
        const { user } = renderApp()

        await logIn(user)

        expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas.")
        expect(await tokenField()).toBeDisabled()
        expect(screen.getByRole("button", { name: "Entrar" })).toBeDisabled()
    })

    it("com o token certo, abre o painel e diz até quando a sessão vale", async () => {
        const { user } = renderApp()

        await logIn(user)

        expect(
            await screen.findByText("Sessão aberta neste navegador até 22h10."),
        ).toBeInTheDocument()
    })

    it("encerrar a sessão volta ao acesso sem aviso", async () => {
        const { user } = renderApp()
        await logIn(user)

        await user.click(await screen.findByRole("button", { name: "Encerrar sessão" }))

        expect(await tokenField()).toHaveValue("")
        expect(screen.queryByText(/Sua sessão terminou/)).toBeNull()
        await waitFor(() => expect(FakeEventSource.instances[0]?.closed).toBe(true))
    })

    it("sessão vencida volta ao acesso e diz que o simulador continuou", async () => {
        const { user } = renderApp()
        await logIn(user)
        await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1))
        await act(async () => FakeEventSource.instances[0]!.emit("snapshot", []))

        server.loggedIn = false
        await user.click(screen.getAllByRole("button", { name: "Criar rede" })[0]!)
        await user.type(screen.getByLabelText("Nome da rede"), "Casa{Enter}")

        expect(
            await screen.findByText("Sua sessão terminou. O simulador continuou funcionando."),
        ).toBeInTheDocument()
    })

    it("avisa quando não alcança o simulador", async () => {
        server.down = true

        renderApp()

        expect(await screen.findByRole("status")).toHaveTextContent("Sem conexão com o simulador")
    })
})
