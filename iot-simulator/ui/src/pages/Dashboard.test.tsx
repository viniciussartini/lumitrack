import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Dashboard } from "./Dashboard"
import { api } from "@/services/api"
import { useLiveStatus, type LiveStatus } from "@/hooks/useLiveStatus"
import { device } from "@/tests/fixtures"

vi.mock("@/services/api", () => ({
    api: {
        getBrokerInfo: vi.fn(async () => ({ host: "localhost", port: 1883 })),
        activateLoad: vi.fn(async () => ({})),
        deactivateLoad: vi.fn(async () => ({})),
        setSchedule: vi.fn(async () => ({})),
    },
}))
vi.mock("@/hooks/useLiveStatus", () => ({ useLiveStatus: vi.fn() }))

const NOW = Date.now()

function live(patch: Partial<LiveStatus> = {}, devices = [device()]) {
    vi.mocked(useLiveStatus).mockReturnValue({
        networks: [{ id: "n1", name: "Casa", devices }],
        connected: true,
        connecting: false,
        receivedAt: NOW,
        ...patch,
    })
}

function renderPanel() {
    const user = userEvent.setup()
    const view = render(
        <QueryClientProvider client={new QueryClient()}>
            <Dashboard sessionEndsAt={NOW + 3_600_000} onLogout={async () => {}} />
        </QueryClientProvider>,
    )
    return { user, ...view }
}

async function openDetails(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Detalhes de Cozinha" }))
}

// O contraste não se mede sem renderização real; é conferido em contrast.test.ts.
async function violations(container: Element) {
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } })
    return result.violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`)
}

beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    live()
})

describe("painel", () => {
    it("aciona a carga por um tempo definido e devolve o foco", async () => {
        const { user } = renderPanel()
        await openDetails(user)
        const trigger = screen.getByRole("button", { name: "Acionar carga" })

        await user.click(trigger)
        await user.clear(screen.getByLabelText("Por quantos minutos"))
        await user.type(screen.getByLabelText("Por quantos minutos"), "25{Enter}")

        await waitFor(() => expect(api.activateLoad).toHaveBeenCalledWith("d1", 25))
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
        expect(document.activeElement).toBe(trigger)
    })

    it("encerra o acionamento manual antes do prazo", async () => {
        live({}, [device({ manualUntil: NOW + 60_000 })])
        const { user } = renderPanel()
        await openDetails(user)

        await user.click(screen.getByRole("button", { name: "Desligar carga" }))

        await waitFor(() => expect(api.deactivateLoad).toHaveBeenCalledWith("d1"))
    })

    it("aponta o campo com erro e só salva a programação válida", async () => {
        const { user } = renderPanel()
        await openDetails(user)
        await user.click(screen.getByRole("button", { name: "Programar horários" }))
        const dialog = screen.getByRole("dialog")
        await user.click(within(dialog).getByRole("radio", { name: /Em horários definidos/ }))
        expect(within(dialog).getByText(/kWh/)).toBeInTheDocument()

        const count = within(dialog).getByLabelText("Vezes por dia")
        await user.clear(count)
        await user.type(count, "48")
        await user.click(within(dialog).getByRole("button", { name: "Salvar programação" }))

        const max = within(dialog).getByLabelText("Duração máxima (min)")
        expect(max).toHaveAttribute("aria-invalid", "true")
        expect(max).toHaveAccessibleDescription(/Não cabe na janela/)
        expect(api.setSchedule).not.toHaveBeenCalled()

        await user.clear(count)
        await user.type(count, "2{Enter}")
        await waitFor(() => expect(api.setSchedule).toHaveBeenCalledOnce())
    })

    it("sem conexão, avisa, mantém os dados e não deixa alterar", async () => {
        live({ connected: false })
        const { user } = renderPanel()

        expect(screen.getByRole("alert")).toHaveTextContent(/desatualizados/)
        await openDetails(user)
        for (const name of ["Criar rede", "Acionar carga", "Tirar do ar", "Remover"]) {
            expect(screen.getByRole("button", { name })).toBeDisabled()
        }
    })

    it("fecha a janela com Esc", async () => {
        const { user } = renderPanel()

        await user.click(screen.getByRole("button", { name: "Criar rede" }))
        await user.keyboard("{Escape}")

        expect(screen.queryByRole("dialog")).toBeNull()
    })

    it("segue o sistema até haver escolha, e guarda a escolha", async () => {
        const { user, container, unmount } = renderPanel()
        const theme = () => container.querySelector(".sim")?.getAttribute("data-tema")
        expect(theme()).toBe("sistema")

        await user.click(screen.getByRole("button", { name: /Tema atual/ }))
        expect(theme()).toBe("claro")
        unmount()

        expect(renderPanel().container.querySelector(".sim")).toHaveAttribute("data-tema", "claro")
    })
})

describe("acessibilidade", () => {
    it("o painel aberto passa na verificação automática", async () => {
        const { user, container } = renderPanel()
        await openDetails(user)

        expect(await violations(container)).toEqual([])
    })

    it.each(["Programar horários", "Acionar carga", "Editar medidor", "Remover"])(
        "a janela de %s passa na verificação automática",
        async (action) => {
            const { user, container } = renderPanel()
            await openDetails(user)
            await user.click(screen.getByRole("button", { name: action }))

            expect(await violations(container.querySelector(".veu")!)).toEqual([])
        },
    )
})

describe("estado do servidor", () => {
    it("mostra o carregamento antes da primeira leitura, sem aviso de queda", () => {
        live({ networks: [], connected: false, connecting: true, receivedAt: null })
        renderPanel()

        expect(screen.getByText("Carregando as redes…")).toBeDefined()
        expect(screen.queryByRole("alert")).toBeNull()
        expect(screen.queryByText("Nenhuma rede criada")).toBeNull()
    })

    it("fecha a janela e libera o painel quando o medidor dela é removido", async () => {
        const { user, rerender, container } = renderPanel()
        await openDetails(user)
        await user.click(screen.getByRole("button", { name: "Acionar carga" }))

        live({}, [])
        rerender(
            <QueryClientProvider client={new QueryClient()}>
                <Dashboard sessionEndsAt={NOW + 3_600_000} onLogout={async () => {}} />
            </QueryClientProvider>,
        )

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
        expect(container.querySelector("[inert]")).toBeNull()
    })
})
