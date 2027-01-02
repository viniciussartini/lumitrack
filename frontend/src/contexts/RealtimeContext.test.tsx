import { describe, it, expect, beforeEach, vi } from "vitest"
import { useEffect } from "react"
import { act, render, waitFor } from "@testing-library/react"
import { MemoryRouter, useNavigate } from "react-router"
import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query"
import {
    RealtimeProvider,
    useReadingDetail,
    useRealtimeConnection,
    useRealtimeReadings,
} from "@/contexts/RealtimeContext"
import { createAppStream, type AppStreamOptions } from "@/lib/sse/appStream"
import { queryKeys } from "@/lib/queryClient"
import type { User } from "@/types/auth.types"
import type { Notification } from "@/types/notification.types"

/**
 * Prova o contrato por trás de `RealtimeConnectionContext`/
 * `RealtimeReadingsContext` serem dois contextos, não um: um componente que
 * só lê `isConnected` não deve re-renderizar quando uma leitura chega — só
 * quando a conexão muda. Com um único contexto combinando os dois estados,
 * qualquer leitura de qualquer medidor recria o `value` inteiro e
 * re-renderiza todo mundo, inclusive quem só olha pra `isConnected`
 * (`Header`, na prática).
 *
 * Usa sondas mínimas em vez do `Header` real de propósito: `Header` também
 * renderiza `WarningBadge`/`NotificationDropdown`, que buscam dados via
 * TanStack Query e re-renderizam sozinhos quando essas queries resolvem —
 * ruído incidental que tornaria a contagem de commits menos direta sobre o
 * que este teste quer provar (a assinatura do contexto).
 */

const mockUser: User = {
    id: "user-123",
    email: "joao@example.com",
    userType: "INDIVIDUAL",
    mfaEnabled: false,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
}

vi.mock("@/contexts/AuthContext", () => ({
    useAuth: () => ({ user: mockUser, isAuthenticated: true }),
}))

// Captura os handlers passados a `createAppStream` pra poder simular eventos
// SSE manualmente (`onReading`/`onOpen`), sem depender de rede real.
vi.mock("@/lib/sse/appStream", () => ({
    createAppStream: vi.fn(),
}))

const mockedCreateAppStream = vi.mocked(createAppStream)

let renderCounts: { connection: number; readings: number }

// Contador incrementado num efeito (commit já concluído), não no corpo do
// render — mutar uma variável externa durante o render é impureza que o
// React Compiler barra (`react-hooks/immutability`), mesmo em teste.
const ConnectionProbe = () => {
    useRealtimeConnection()
    useEffect(() => {
        renderCounts.connection++
    })
    return null
}

const ReadingsProbe = () => {
    useRealtimeReadings()
    useEffect(() => {
        renderCounts.readings++
    })
    return null
}

const renderApp = () => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    })
    const utils = render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>
                <RealtimeProvider>
                    <ConnectionProbe />
                    <ReadingsProbe />
                </RealtimeProvider>
            </MemoryRouter>
        </QueryClientProvider>,
    )
    return { ...utils, queryClient }
}

beforeEach(() => {
    vi.clearAllMocks()
    renderCounts = { connection: 0, readings: 0 }
    mockedCreateAppStream.mockImplementation(() => () => {})
})

describe("RealtimeContext — isolamento entre conexão e leituras", () => {
    it("consumidor de isConnected não re-renderiza quando uma leitura chega, só quando a conexão muda", async () => {
        renderApp()
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())

        const capturedOptions = mockedCreateAppStream.mock.calls[0]?.[0] as AppStreamOptions
        const rendersAfterMount = { ...renderCounts }

        act(() => {
            capturedOptions.onReading?.({
                meterId: "meter-1",
                voltage: 220,
                current: 5,
                powerW: 1000,
                powerFactor: 0.95,
                receivedAt: new Date().toISOString(),
            })
        })

        // O consumidor de leituras precisa ter re-renderizado — prova que o
        // evento simulado realmente propagou pelo contexto, e que a ausência
        // de render do outro lado não é só "nada aconteceu".
        expect(renderCounts.readings).toBeGreaterThan(rendersAfterMount.readings)
        expect(renderCounts.connection).toBe(rendersAfterMount.connection)

        act(() => {
            capturedOptions.onOpen?.()
        })

        expect(renderCounts.connection).toBeGreaterThan(rendersAfterMount.connection)
    })
})

describe("RealtimeContext — vida da conexão", () => {
    it("trocar de página não derruba nem reabre o stream", async () => {
        let goTo: (path: string) => void = () => {}
        const NavigationProbe = () => {
            const navigate = useNavigate()
            useEffect(() => {
                goTo = (path) => void navigate(path)
            }, [navigate])
            return null
        }
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <RealtimeProvider>
                        <NavigationProbe />
                    </RealtimeProvider>
                </MemoryRouter>
            </QueryClientProvider>,
        )
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalledTimes(1))

        act(() => goTo("/propriedades"))

        expect(mockedCreateAppStream).toHaveBeenCalledTimes(1)
    })
})

describe("RealtimeContext — detalhe de um medidor", () => {
    let state: { isConnected: boolean; meterIds: string[] }

    const StateProbe = () => {
        const { isConnected } = useRealtimeConnection()
        const { readingsByMeterId } = useRealtimeReadings()
        useEffect(() => {
            state = { isConnected, meterIds: Object.keys(readingsByMeterId) }
        })
        return null
    }

    const DetailProbe = () => {
        useReadingDetail("meter-1")
        return null
    }

    const tree = (queryClient: QueryClient, showDetail: boolean) => (
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>
                <RealtimeProvider>
                    <StateProbe />
                    {showDetail && <DetailProbe />}
                </RealtimeProvider>
            </MemoryRouter>
        </QueryClientProvider>
    )

    const lastOptions = () => mockedCreateAppStream.mock.lastCall![0]

    it("reabre o stream pedindo o detalhe e volta ao compacto ao sair", async () => {
        const close = vi.fn()
        mockedCreateAppStream.mockImplementation(() => close)
        const queryClient = new QueryClient()
        const { rerender } = render(tree(queryClient, false))
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        expect(lastOptions().detailMeterId).toBeUndefined()

        rerender(tree(queryClient, true))
        expect(lastOptions().detailMeterId).toBe("meter-1")

        rerender(tree(queryClient, false))
        expect(lastOptions().detailMeterId).toBeUndefined()
        expect(close).toHaveBeenCalledTimes(2)
    })

    it("mantém as leituras e a conexão na troca, e busca o que perdeu ao reabrir", async () => {
        const queryClient = new QueryClient()
        const { rerender } = render(tree(queryClient, false))
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        act(() => {
            lastOptions().onOpen?.()
            lastOptions().onReading?.({
                meterId: "meter-2",
                voltage: 220,
                current: 1,
                powerW: 220,
                receivedAt: new Date().toISOString(),
            })
        })
        const invalidate = vi.spyOn(queryClient, "invalidateQueries")

        rerender(tree(queryClient, true))
        expect(state).toEqual({ isConnected: true, meterIds: ["meter-2"] })

        act(() => {
            lastOptions().onOpen?.()
        })
        expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.alerts.all })
    })
})

describe("RealtimeContext — reabertura do stream", () => {
    it("refaz notificações e disparos só quando a conexão volta", async () => {
        const { queryClient } = renderApp()
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        const capturedOptions = mockedCreateAppStream.mock.calls[0]?.[0] as AppStreamOptions
        const invalidate = vi.spyOn(queryClient, "invalidateQueries")

        act(() => {
            capturedOptions.onOpen?.()
        })
        expect(invalidate).not.toHaveBeenCalled()

        act(() => {
            capturedOptions.onOpen?.()
        })

        expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.notifications.list() })
        expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.alerts.all })
    })
})

describe("RealtimeContext — notificação durante a hidratação da lista", () => {
    const notification: Notification = {
        id: "notif-1",
        sourceId: "alert-1",
        sourceType: "ALERT",
        alertName: "Geladeira fora da faixa",
        meterId: "meter-1",
        targetType: "PROPERTY",
        targetPath: "/propriedades/prop-1",
        message: "Alerta Geladeira fora da faixa foi disparado.",
        createdAt: "2026-07-17T12:00:00.000Z",
    }

    // Sem observador montado, `gcTime: 0` descartaria a query antes da
    // asserção, e o teste leria `undefined` em vez do cache.
    const keepNotificationsCached = (queryClient: QueryClient) =>
        queryClient.setQueryDefaults(queryKeys.notifications.list(), { gcTime: Infinity })

    it("a resposta antiga da busca em andamento não apaga a notificação que o SSE acabou de escrever", async () => {
        const { queryClient } = renderApp()
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        const capturedOptions = mockedCreateAppStream.mock.calls[0]?.[0] as AppStreamOptions

        keepNotificationsCached(queryClient)

        let resolveList: (list: Notification[]) => void = () => {}
        const hydration = queryClient
            .fetchQuery({
                queryKey: queryKeys.notifications.list(),
                queryFn: () =>
                    new Promise<Notification[]>((resolve) => {
                        resolveList = resolve
                    }),
            })
            .catch(() => undefined)

        act(() => {
            capturedOptions.onNotification?.(notification)
        })
        // A busca começou antes do evento: sua resposta traz a lista sem ele.
        resolveList([])
        await hydration

        await waitFor(() =>
            expect(queryClient.getQueryData(queryKeys.notifications.list())).toEqual([
                notification,
            ]),
        )
    })

    it("a busca em andamento cancelada é refeita e a lista final traz a nova e as antigas", async () => {
        const { queryClient } = renderApp()
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        const capturedOptions = mockedCreateAppStream.mock.calls[0]?.[0] as AppStreamOptions
        const older = { ...notification, id: "notif-0" }

        // O servidor guarda a notificação antes de emitir o evento: a busca
        // iniciada depois dele já a devolve; a que estava em andamento, não.
        let resolveStale: (list: Notification[]) => void = () => {}
        const queryFn = vi
            .fn<() => Promise<Notification[]>>()
            .mockImplementationOnce(
                () =>
                    new Promise<Notification[]>((resolve) => {
                        resolveStale = resolve
                    }),
            )
            .mockResolvedValue([notification, older])
        const observer = new QueryObserver(queryClient, {
            queryKey: queryKeys.notifications.list(),
            queryFn,
        })
        const unsubscribe = observer.subscribe(() => {})

        act(() => {
            capturedOptions.onNotification?.(notification)
        })
        resolveStale([older])

        await waitFor(() =>
            expect(queryClient.getQueryData(queryKeys.notifications.list())).toEqual([
                notification,
                older,
            ]),
        )
        unsubscribe()
    })

    it("sem busca em andamento, a notificação entra na frente das já existentes", async () => {
        const { queryClient } = renderApp()
        await waitFor(() => expect(mockedCreateAppStream).toHaveBeenCalled())
        const capturedOptions = mockedCreateAppStream.mock.calls[0]?.[0] as AppStreamOptions
        const existing = { ...notification, id: "notif-0" }
        keepNotificationsCached(queryClient)
        queryClient.setQueryData(queryKeys.notifications.list(), [existing])

        act(() => {
            capturedOptions.onNotification?.(notification)
        })

        await waitFor(() =>
            expect(queryClient.getQueryData(queryKeys.notifications.list())).toEqual([
                notification,
                existing,
            ]),
        )
    })
})
