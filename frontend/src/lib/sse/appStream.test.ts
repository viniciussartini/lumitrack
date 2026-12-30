import { describe, it, expect, beforeEach, vi } from "vitest"
import { fetchEventSource, type FetchEventSourceInit } from "@microsoft/fetch-event-source"
import type { createAppStream as CreateAppStream } from "@/lib/sse/appStream"

/**
 * O cliente usa `fetchEventSource` (fetch + ReadableStream), não o
 * `EventSource` nativo — mockar a lib é o ponto de isolamento real.
 */
vi.mock("@microsoft/fetch-event-source", () => ({
    fetchEventSource: vi.fn(),
    EventStreamContentType: "text/event-stream",
}))

const mockedFetchEventSource = vi.mocked(fetchEventSource)

let createAppStream: typeof CreateAppStream

beforeEach(async () => {
    vi.clearAllMocks()
    vi.resetModules()
    ;({ createAppStream } = await import("@/lib/sse/appStream"))
    mockedFetchEventSource.mockReturnValue(new Promise(() => {}))
})

const openedWith = (): FetchEventSourceInit =>
    mockedFetchEventSource.mock.calls[0]![1] as FetchEventSourceInit

const reading = {
    meterId: "meter-1",
    voltage: 220,
    current: 5,
    powerW: 1100,
    powerFactor: 0.98,
    receivedAt: "2026-01-01T00:00:00.000Z",
}

describe("createAppStream — conexão", () => {
    it("abre o stream na mesma origem, com o cookie de sessão e mesmo em segundo plano", () => {
        createAppStream({})

        expect(mockedFetchEventSource).toHaveBeenCalledTimes(1)
        expect(mockedFetchEventSource.mock.calls[0]![0]).toBe("/api/iot/stream")
        expect(openedWith().credentials).toBe("include")
        expect(openedWith().openWhenHidden).toBe(true)
    })

    it("a função de cleanup aborta a conexão", () => {
        const cleanup = createAppStream({})

        cleanup()

        expect(openedWith().signal!.aborted).toBe(true)
    })

    it("falha definitiva da biblioteca chega ao onError, menos depois do cleanup", async () => {
        const failure = new Error("desistiu")
        mockedFetchEventSource.mockRejectedValue(failure)
        const onError = vi.fn()
        const onErrorAfterCleanup = vi.fn()

        createAppStream({ onError })
        createAppStream({ onError: onErrorAfterCleanup })()

        await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(failure))
        expect(onErrorAfterCleanup).not.toHaveBeenCalled()
    })
})

describe("createAppStream — eventos", () => {
    it("despacha 'reading' pro onReading correspondente", () => {
        const onReading = vi.fn()

        createAppStream({ onReading })
        openedWith().onmessage!({ id: "1", event: "reading", data: JSON.stringify(reading) })

        expect(onReading).toHaveBeenCalledWith(reading)
    })

    it("evento sem handler correspondente (ex.: keep-alive) não lança nem chama nenhum callback", () => {
        const onReading = vi.fn()
        const onConnected = vi.fn()

        createAppStream({ onReading, onConnected })

        expect(() => openedWith().onmessage!({ id: "", event: "", data: "" })).not.toThrow()
        expect(onReading).not.toHaveBeenCalled()
        expect(onConnected).not.toHaveBeenCalled()
    })

    it("JSON inválido dispara onError sem lançar nem chamar o handler do evento", () => {
        const onReading = vi.fn()
        const onError = vi.fn()

        createAppStream({ onReading, onError })

        expect(() =>
            openedWith().onmessage!({ id: "1", event: "reading", data: "{ isso não é JSON" }),
        ).not.toThrow()
        expect(onReading).not.toHaveBeenCalled()
        expect(onError).toHaveBeenCalledTimes(1)
        expect(onError.mock.calls[0]![0]).toBeInstanceOf(SyntaxError)
    })
})

describe("createAppStream — abertura e reconexão", () => {
    const rejectedOpen = async (response: Partial<Response>): Promise<unknown> =>
        openedWith().onopen!(response as Response).catch((error: unknown) => error)

    it("resposta inicial sem content-type de event-stream é fatal: não há nova tentativa", async () => {
        createAppStream({})

        const error = await rejectedOpen({
            ok: true,
            headers: new Headers({ "content-type": "text/html" }),
        })

        expect(error).toEqual(expect.objectContaining({ name: "FatalStreamError" }))
        expect(() => openedWith().onerror!(error)).toThrow(/SSE failed to open/)
    })

    it("queda de conexão deixa a biblioteca reconectar no intervalo padrão", () => {
        const onError = vi.fn()
        createAppStream({ onError })
        const failure = new Error("conexão caiu")

        expect(openedWith().onerror!(failure)).toBeUndefined()
        expect(onError).toHaveBeenCalledWith(failure)
    })

    it("limite de streams (429) não desiste: pede nova tentativa em 30 s", async () => {
        createAppStream({})

        const error = await rejectedOpen({ ok: false, status: 429, headers: new Headers() })

        expect(openedWith().onerror!(error)).toBe(30_000)
    })
})
