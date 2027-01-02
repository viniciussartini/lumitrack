import { describe, it, expect, beforeEach, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Routes, Route } from "react-router"
import { render, screen, waitFor } from "@testing-library/react"
import { PropertyDetailsPage } from "@/pages/property/PropertyDetailsPage"
import { propertyService } from "@/services/property.service"
import { distributorService } from "@/services/distributor.service"
import { areaService } from "@/services/area.service"
import { meterService } from "@/services/meter.service"
import { meterReadingService } from "@/services/meterReading.service"
import { useRealtimeReadings } from "@/contexts/RealtimeContext"
import type { Property } from "@/types/property.types"
import type { Distributor } from "@/types/distributor.types"
import type { Area } from "@/types/area.types"
import type { Meter } from "@/types/meter.types"
import type { Paginated } from "@/types/pagination.types"
import type { ReadingPayload } from "@/lib/sse/appStream"
import { consumptionService } from "@/services/consumption.service"

vi.mock("@/services/consumption.service", () => ({
    consumptionService: {
        list: vi.fn(),
        summary: vi.fn(),
    },
}))

vi.mock("@/services/meter.service", () => ({
    meterService: {
        list: vi.fn(),
        byTarget: vi.fn(),
        getById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    },
}))

vi.mock("@/services/meterReading.service", () => ({
    meterReadingService: { list: vi.fn(), series: vi.fn() },
}))

vi.mock("@/contexts/RealtimeContext", () => ({
    useReadingDetail: vi.fn(),
    useRealtimeReadings: vi.fn(() => ({ readingsByMeterId: {} })),
}))

vi.mock("@/services/area.service", () => ({
    areaService: {
        list: vi.fn(),
        getById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    },
}))

vi.mock("@/services/property.service", () => ({
    propertyService: {
        list: vi.fn(),
        getById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    },
}))

vi.mock("@/services/distributor.service", () => ({
    distributorService: {
        list: vi.fn(),
        getById: vi.fn(),
    },
}))

// PropertyFormDialog busca o contrato ACL corrente em qualquer edição (ver
// usePropertyFormSubmit) — sem mock explícito, a chamada cairia no `api`
// vazio abaixo e resolveria em erro (funciona, mas silencioso e frágil).
vi.mock("@/services/acl-contract.service", () => ({
    aclContractService: {
        listByProperty: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 31 }),
        create: vi.fn(),
        update: vi.fn(),
    },
}))

vi.mock("@/services/api", () => ({
    api: {},
    extractErrorMessage: (error: unknown) => (error instanceof Error ? error.message : "Erro"),
    ensureFreshSession: vi.fn(),
}))

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}))

const paginated = <T,>(items: T[]): Paginated<T> => ({
    items,
    total: items.length,
    page: 1,
    pageSize: 10,
})

const mockDistributor: Distributor = {
    id: "dist-1",
    name: "CEMIG Distribuição S.A.",
    cnpj: "06.981.180/0001-16",
    state: "MG",
    tusdPerKwh: 0.35,
    tePerKwh: 0.4,
    icmsRate: 0.18,
    pisRate: 0.0165,
    cofinsRate: 0.076,
    peakWindowStartHour: null,
    peakWindowEndHour: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
}

const mockProperty: Property = {
    id: "prop-1",
    userId: "user-1",
    distributorId: "dist-1",
    name: "Casa Principal",
    address: "Rua das Flores, 100",
    city: "Belo Horizonte",
    state: "MG",
    zipCode: "30000-000",
    electricalSystem: "TRIPHASIC",
    billingClass: "B1",
    groupBModality: "CONVENTIONAL",
    receivesBillingDiscount: false,
    tariffGroup: "GROUP_B",
    contractingEnvironment: "ACR",
    tariffSubgroup: null,
    tariffModality: null,
    contractedDemandKw: null,
    contractedDemandPeakKw: null,
    contractedDemandOffPeakKw: null,
    publicLightingFeeBrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
}

const mockMeter: Meter = {
    id: "meter-1",
    name: "Medidor da entrada",
    targetType: "PROPERTY",
    propertyId: "prop-1",
    areaId: null,
    deviceId: null,
    protocol: "MQTT",
    host: "broker.local",
    port: 1883,
    topic: "lumitrack/meter-1",
    address: null,
    extra: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
}

const mockReading = (powerW: number): ReadingPayload => ({
    meterId: "meter-1",
    voltage: 220,
    current: 10,
    powerW,
    powerFactor: 0.98,
    receivedAt: new Date().toISOString(),
})

const mockArea: Area = {
    id: "area-1",
    propertyId: "prop-1",
    name: "Sala",
    description: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
}

const renderPage = () => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false, gcTime: 0 },
            mutations: { retry: false },
        },
    })
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={["/propriedades/prop-1"]}>
                <Routes>
                    <Route path="/propriedades/:id" element={<PropertyDetailsPage />} />
                    <Route path="/propriedades" element={<div>Análise</div>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>,
    )
}

beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(meterService.byTarget).mockResolvedValue(null)
    vi.mocked(meterReadingService.list).mockResolvedValue({ items: [], granularity: "minute" })
    vi.mocked(useRealtimeReadings).mockReturnValue({ readingsByMeterId: {} })
    // Catálogo completo de distribuidoras — usado pelo modal de edição
    // (PropertyFormDialog), carregado incondicionalmente pela página.
    vi.mocked(distributorService.list).mockResolvedValue(paginated([mockDistributor]))
})

// ─────────────────────────────────────────────────────────────────────────────
// Loading
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — loading", () => {
    it("exibe skeleton enquanto a propriedade carrega", () => {
        // Promise nunca resolvida — fica em loading
        vi.mocked(propertyService.getById).mockReturnValue(new Promise(() => {}))
        vi.mocked(distributorService.getById).mockReturnValue(new Promise(() => {}))

        renderPage()

        expect(screen.getByLabelText(/carregando dados da propriedade/i)).toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Erro
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — erro", () => {
    it("exibe ErrorState quando getById falha", async () => {
        vi.mocked(propertyService.getById).mockRejectedValue(
            new Error("Propriedade não encontrada"),
        )

        renderPage()

        expect(await screen.findByRole("alert")).toBeInTheDocument()
        expect(screen.getByText(/propriedade não encontrada/i)).toBeInTheDocument()
    })

    it("oferece link de volta no estado de erro", async () => {
        vi.mocked(propertyService.getById).mockRejectedValue(new Error("Forbidden"))

        renderPage()

        await screen.findByRole("alert")

        expect(screen.getByRole("link", { name: /voltar para a análise/i })).toHaveAttribute(
            "href",
            "/propriedades",
        )
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Header — dados da propriedade
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — header", () => {
    beforeEach(() => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("renderiza nome da propriedade como heading do detalhe", async () => {
        renderPage()

        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: /casa principal/i,
            }),
        ).toBeInTheDocument()
    })

    it("renderiza endereço completo formatado", async () => {
        renderPage()

        expect(
            await screen.findByText("Rua das Flores, 100, Belo Horizonte/MG"),
        ).toBeInTheDocument()
    })

    it("abre o modal de edição ao clicar em 'Editar' (header)", async () => {
        const user = userEvent.setup()
        renderPage()

        const editButton = await screen.findByRole("button", {
            name: /^editar$/i,
        })
        await user.click(editButton)

        expect(
            await screen.findByRole("dialog", { name: /editar propriedade/i }),
        ).toBeInTheDocument()
    })

    it("não oferece excluir — criar e excluir vivem em Configurações → Cadastro", async () => {
        renderPage()

        await screen.findByRole("heading", { level: 2, name: /casa principal/i })

        expect(screen.queryByRole("button", { name: /opções de/i })).not.toBeInTheDocument()
        expect(screen.queryByRole("button", { name: /excluir/i })).not.toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Chips com dados da distribuidora e faturamento
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — chips de distribuidora e faturamento", () => {
    beforeEach(() => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("renderiza nome da distribuidora vinculada", async () => {
        renderPage()

        expect(await screen.findByText(/CEMIG Distribuição S\.A\./i)).toBeInTheDocument()
    })

    it("renderiza a tarifa TUSD formatada em BRL", async () => {
        renderPage()

        expect(await screen.findByText(/TUSD/i)).toBeInTheDocument()
    })

    it("renderiza o sistema elétrico da PROPRIEDADE traduzido para português", async () => {
        renderPage()

        // TRIPHASIC → Trifásico (agora é campo da propriedade, não da distribuidora)
        expect(await screen.findByText(/trifásico/i)).toBeInTheDocument()
    })

    it("mostra fallback quando distribuidora não está disponível", async () => {
        vi.mocked(distributorService.getById).mockRejectedValue(new Error("Distribuidora removida"))

        renderPage()

        // O nome da propriedade aparece (página renderiza)
        await screen.findByRole("heading", { name: /casa principal/i })

        // Mas onde estariam os chips, vemos o fallback
        await waitFor(() => {
            expect(screen.getByText(/distribuidora não disponível/i)).toBeInTheDocument()
        })
    })

    it("propriedade Grupo A mostra subgrupo, modalidade e demanda contratada — não a classe de faturamento", async () => {
        vi.mocked(propertyService.getById).mockResolvedValue({
            ...mockProperty,
            tariffGroup: "GROUP_A",
            billingClass: null,
            groupBModality: null,
            receivesBillingDiscount: null,
            tariffSubgroup: "A4",
            tariffModality: "GREEN",
            contractedDemandKw: 200,
        })

        renderPage()

        expect(await screen.findByText(/A4 · 2,3 a 25 kV/i)).toBeInTheDocument()
        expect(screen.getByText(/Horária Verde/i)).toBeInTheDocument()
        expect(screen.getByText(/Demanda contratada: 200 kW/i)).toBeInTheDocument()
        expect(screen.queryByText(/B1 · Residencial/i)).not.toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Mercado Livre (ACL) — entry point da comparação ACR × ACL
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — Mercado Livre (ACL)", () => {
    beforeEach(() => {
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("mostra o botão 'Comparar ACR × ACL' e a tag quando a propriedade está em ACL", async () => {
        vi.mocked(propertyService.getById).mockResolvedValue({
            ...mockProperty,
            tariffGroup: "GROUP_A",
            billingClass: null,
            groupBModality: null,
            receivesBillingDiscount: null,
            tariffSubgroup: "A4",
            tariffModality: "GREEN",
            contractedDemandKw: 200,
            contractingEnvironment: "ACL",
        })

        renderPage()

        const compareLink = await screen.findByRole("link", { name: /comparar acr × acl/i })
        expect(compareLink).toHaveAttribute("href", "/propriedades/prop-1/comparacao-acl")
        expect(screen.getByText(/mercado livre \(acl\)/i)).toBeInTheDocument()
    })

    it("não mostra o botão nem a tag para uma propriedade cativa (ACR)", async () => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)

        renderPage()

        await screen.findByRole("heading", { name: /casa principal/i })
        expect(screen.queryByRole("link", { name: /comparar acr × acl/i })).not.toBeInTheDocument()
        expect(screen.queryByText(/mercado livre \(acl\)/i)).not.toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Tarifa Branca (Grupo B)
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — Tarifa Branca", () => {
    beforeEach(() => {
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("mostra o botão 'Comparar Convencional × Branca' e a tag quando a propriedade está na Branca", async () => {
        vi.mocked(propertyService.getById).mockResolvedValue({
            ...mockProperty,
            groupBModality: "WHITE",
        })

        renderPage()

        const compareLink = await screen.findByRole("link", {
            name: /comparar convencional × branca/i,
        })
        expect(compareLink).toHaveAttribute("href", "/propriedades/prop-1/comparacao-branca")
        expect(screen.getByText("Tarifa Branca")).toBeInTheDocument()
    })

    it("não mostra o botão nem a tag para uma propriedade Convencional", async () => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)

        renderPage()

        await screen.findByRole("heading", { name: /casa principal/i })
        expect(
            screen.queryByRole("link", { name: /comparar convencional × branca/i }),
        ).not.toBeInTheDocument()
        expect(screen.queryByText("Tarifa Branca")).not.toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Comparação de áreas — no lugar da grade de áreas e do "Adicionar área"
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — comparação de áreas", () => {
    beforeEach(() => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
    })

    it("sem áreas, orienta a cadastrá-las", async () => {
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))

        renderPage()

        expect(
            await screen.findByText("Cadastre áreas para comparar o consumo entre elas."),
        ).toBeInTheDocument()
    })

    it("compara as áreas com medidor e deixa de fora a que não tem", async () => {
        vi.mocked(areaService.list).mockResolvedValue(
            paginated([mockArea, { ...mockArea, id: "area-2", name: "Cozinha" }]),
        )
        vi.mocked(consumptionService.summary).mockResolvedValue({
            items: [
                {
                    id: "area-1",
                    targetType: "AREA",
                    bucketStart: "2026-09-01T00:00:00.000Z",
                    kwhConsumed: 42,
                    costBrl: 33.6,
                    avgPowerW: 300,
                },
            ],
        })

        renderPage()

        expect(await screen.findByTestId("area-comparison")).toBeInTheDocument()
        expect(screen.getByText("Sala")).toBeInTheDocument()
        expect(screen.queryByText("Cozinha")).not.toBeInTheDocument()
        expect(consumptionService.summary).toHaveBeenCalledWith(
            expect.objectContaining({ targetType: "AREA", ids: ["area-1", "area-2"] }),
        )
    })

    it("não traz mais a grade de áreas nem o botão de adicionar área", async () => {
        vi.mocked(areaService.list).mockResolvedValue(paginated([mockArea]))
        vi.mocked(consumptionService.summary).mockResolvedValue({ items: [] })

        renderPage()

        await screen.findByText("Nenhuma área desta propriedade tem medidor.")
        expect(screen.queryByTestId("areas-grid")).not.toBeInTheDocument()
        expect(screen.queryByRole("button", { name: /adicionar área/i })).not.toBeInTheDocument()
    })

    it("mantém o detalhe quando o fetch das áreas falha", async () => {
        vi.mocked(areaService.list).mockRejectedValue(new Error("Falha ao listar áreas"))

        renderPage()

        await screen.findByRole("heading", { level: 2, name: /casa principal/i })
        expect(
            await screen.findByText("Não foi possível carregar a comparação de áreas."),
        ).toBeInTheDocument()
    })
})

// ─────────────────────────────────────────────────────────────────────────────
// Seção de Medidor / Consumo — integração
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyDetailsPage — seção de medidor/consumo (integração)", () => {
    beforeEach(() => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("renderiza a seção 'Medidor'", async () => {
        renderPage()

        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: /^medidor$/i,
            }),
        ).toBeInTheDocument()
    })

    it("renderiza a seção 'Consumo'", async () => {
        renderPage()

        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: /^histórico de consumo$/i,
            }),
        ).toBeInTheDocument()
    })

    it("consulta o medidor do alvo PROPERTY", async () => {
        renderPage()

        await waitFor(() => {
            expect(meterService.byTarget).toHaveBeenCalledWith("PROPERTY", "prop-1")
        })
    })

    it("sem medidor vinculado, não chama /api/consumption", async () => {
        renderPage()

        await screen.findByRole("heading", { level: 2, name: /^histórico de consumo$/i })

        expect(consumptionService.list).not.toHaveBeenCalled()
    })

    it("mostra o KPI 'Potência agora' quando o medidor tem leitura", async () => {
        vi.mocked(meterService.byTarget).mockResolvedValue(mockMeter)
        vi.mocked(useRealtimeReadings).mockReturnValue({
            readingsByMeterId: { "meter-1": mockReading(1500) },
        })

        renderPage()

        expect(await screen.findByText("Potência agora")).toBeInTheDocument()
        // MeterSection também mostra a potência atual — o mesmo valor
        // aparece nos dois cards.
        expect(screen.getAllByText("1,50kW").length).toBeGreaterThan(0)
    })
})

describe("PropertyDetailsPage — aba Grandezas Elétricas", () => {
    beforeEach(() => {
        vi.mocked(propertyService.getById).mockResolvedValue(mockProperty)
        vi.mocked(distributorService.getById).mockResolvedValue(mockDistributor)
        vi.mocked(areaService.list).mockResolvedValue(paginated([]))
    })

    it("começa na aba Consumo e Custos, escondendo a grade de grandezas", async () => {
        renderPage()

        await screen.findByRole("heading", { level: 2, name: mockProperty.name })
        expect(screen.getByRole("tab", { name: /Consumo e Custos/i })).toHaveAttribute(
            "aria-selected",
            "true",
        )
        expect(screen.queryByTestId("electrical-quantities-empty")).not.toBeInTheDocument()
    })

    it("clicar em Grandezas Elétricas troca o conteúdo da página, sem medidor mostra o estado vazio correspondente", async () => {
        vi.mocked(meterService.byTarget).mockResolvedValue(null)
        const user = userEvent.setup()
        renderPage()

        await screen.findByRole("heading", { level: 2, name: mockProperty.name })
        await user.click(screen.getByRole("tab", { name: /Grandezas Elétricas/i }))

        expect(screen.getByRole("tab", { name: /Grandezas Elétricas/i })).toHaveAttribute(
            "aria-selected",
            "true",
        )
        expect(screen.getByText("Nenhum medidor vinculado")).toBeInTheDocument()
        expect(
            screen.queryByRole("heading", { level: 2, name: mockProperty.name }),
        ).not.toBeInTheDocument()
    })

    it("com medidor e leitura SSE, a aba Grandezas Elétricas mostra os cards", async () => {
        vi.mocked(meterService.byTarget).mockResolvedValue(mockMeter)
        vi.mocked(useRealtimeReadings).mockReturnValue({
            readingsByMeterId: {
                "meter-1": {
                    ...mockReading(1500),
                    voltagePhaseA: 219,
                    voltagePhaseB: 221,
                    voltagePhaseC: 220,
                },
            },
        })
        const user = userEvent.setup()
        renderPage()

        await screen.findByRole("heading", { level: 2, name: mockProperty.name })
        await user.click(screen.getByRole("tab", { name: /Grandezas Elétricas/i }))

        expect(await screen.findByTestId("electrical-quantity-card-voltage")).toBeInTheDocument()
    })

    it("com medidor, mostra a área 'Análise das grandezas'; sem medidor, ela não aparece", async () => {
        vi.mocked(meterService.byTarget).mockResolvedValue(mockMeter)
        const user = userEvent.setup()
        renderPage()

        await screen.findByRole("heading", { level: 2, name: mockProperty.name })
        await user.click(screen.getByRole("tab", { name: /Grandezas Elétricas/i }))

        expect(await screen.findByText("Análise das grandezas")).toBeInTheDocument()
        expect(screen.getByTestId("series-analysis-idle")).toBeInTheDocument()
    })

    it("sem medidor, a área 'Análise das grandezas' não aparece (não há o que consultar)", async () => {
        vi.mocked(meterService.byTarget).mockResolvedValue(null)
        const user = userEvent.setup()
        renderPage()

        await screen.findByRole("heading", { level: 2, name: mockProperty.name })
        await user.click(screen.getByRole("tab", { name: /Grandezas Elétricas/i }))

        await screen.findByText("Nenhum medidor vinculado")
        expect(screen.queryByText("Análise das grandezas")).not.toBeInTheDocument()
    })
})
