import { describe, it, expect, beforeEach, vi } from "vitest"
import { AxiosError, type AxiosResponse } from "axios"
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

const ensureFreshSession = vi.hoisted(() => vi.fn<() => Promise<void>>())
vi.mock("@/services/api", () => ({ ensureFreshSession }))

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

    it("pede o detalhe do medidor na URL", () => {
        createAppStream({ detailMeterId: "meter-1" })

        expect(mockedFetchEventSource.mock.calls[0]![0]).toBe("/api/iot/stream?detail=meter-1")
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

    it("a primeira queda de conexão é tentada de novo em 1 s", () => {
        const onError = vi.fn()
        createAppStream({ onError })
        const failure = new Error("conexão caiu")

        expect(openedWith().onerror!(failure)).toBe(1000)
        expect(onError).toHaveBeenCalledWith(failure)
    })

    it("sem rede, espaça as tentativas até o teto de 30 s", () => {
        createAppStream({})
        const { onerror } = openedWith()

        const delays = Array.from({ length: 7 }, () => onerror!(new TypeError("Failed to fetch")))

        expect(delays).toEqual([1000, 2000, 4000, 8000, 16_000, 30_000, 30_000])
    })

    it("uma abertura bem-sucedida devolve a espera ao começo", async () => {
        createAppStream({})
        const { onerror, onopen } = openedWith()
        onerror!(new TypeError("Failed to fetch"))
        onerror!(new TypeError("Failed to fetch"))

        await onopen!(new Response(null, { headers: { "content-type": "text/event-stream" } }))

        expect(onerror!(new TypeError("Failed to fetch"))).toBe(1000)
    })

    it("limite de streams (429) tenta uma vez logo e depois de 30 em 30 s", async () => {
        createAppStream({})
        const error = await rejectedOpen({ ok: false, status: 429, headers: new Headers() })

        const delays = [1, 2, 3].map(() => openedWith().onerror!(error))

        expect(delays).toEqual([1000, 30_000, 30_000])
    })
})

describe("createAppStream — sessão vencida", () => {
    const EVENT_STREAM = new Headers({ "content-type": "text/event-stream" })

    const openWith = (status: number): Promise<unknown> =>
        openedWith().onopen!({ ok: status === 200, status, headers: EVENT_STREAM } as Response)
            .then(() => undefined)
            .catch((error: unknown) => error)

    const retryDelay = (error: unknown) => openedWith().onerror!(error)

    const refused = (status: number): AxiosError =>
        new AxiosError("falhou", undefined, undefined, undefined, { status } as AxiosResponse)

    beforeEach(() => {
        ensureFreshSession.mockReset()
        ensureFreshSession.mockResolvedValue(undefined)
    })

    it("encerramento pelo servidor leva a uma nova tentativa", () => {
        createAppStream({})

        let closed: unknown
        try {
            openedWith().onclose!()
        } catch (error) {
            closed = error
        }

        expect(closed).toEqual(expect.objectContaining({ name: "StreamRetryError" }))
        expect(retryDelay(closed)).toBeUndefined()
    })

    it("401 renova a sessão e tenta de novo", async () => {
        createAppStream({})

        const error = await openWith(401)

        expect(ensureFreshSession).toHaveBeenCalledOnce()
        expect(retryDelay(error)).toBeUndefined()
    })

    it("401 logo depois de renovar é fatal", async () => {
        createAppStream({})
        await openWith(401)

        const error = await openWith(401)

        expect(ensureFreshSession).toHaveBeenCalledOnce()
        expect(() => retryDelay(error)).toThrow()
    })

    it("uma abertura bem-sucedida libera uma nova renovação", async () => {
        createAppStream({})
        await openWith(401)
        await openWith(200)

        await openWith(401)

        expect(ensureFreshSession).toHaveBeenCalledTimes(2)
    })

    it.each([401, 403])("renovação recusada com %i encerra o stream", async (status) => {
        ensureFreshSession.mockRejectedValue(refused(status))
        createAppStream({})

        const error = await openWith(401)

        expect(() => retryDelay(error)).toThrow()
    })

    it("renovação que falha por outro motivo é tentada de novo em 30 s", async () => {
        ensureFreshSession.mockRejectedValueOnce(new AxiosError("Network Error"))
        createAppStream({})

        const error = await openWith(401)
        expect(retryDelay(error)).toBe(30_000)

        await openWith(401)
        expect(ensureFreshSession).toHaveBeenCalledTimes(2)
    })

    it("servidor fora do ar (503) não desiste", async () => {
        createAppStream({})

        const error = await openWith(503)

        expect(retryDelay(error)).toBe(30_000)
    })
})
