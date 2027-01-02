import type { Page } from "@playwright/test"

/** Monta um evento SSE no formato de wire (`event: X\ndata: {...}\n\n`). */
export const sseEvent = (event: string, data: unknown): string =>
    `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`

/**
 * Quantas requisições consecutivas contam como o mesmo "boot" da página (ver
 * `mockSseStream` abaixo) — `React.StrictMode` dispara exatamente 2 (monta →
 * limpa → monta de novo), nunca mais, nunca menos. Contagem em vez de janela
 * de tempo: um critério de relógio de parede fica sujeito à carga da máquina
 * (CI mais lento que local pode atrasar o 2º mount além de qualquer janela
 * fixa), enquanto a contagem de requisições é exata e independente de
 * timing.
 */
const STRICT_MODE_MOUNT_ATTEMPTS = 2

/**
 * Registra `GET /api/iot/stream` com um corpo SSE fixo — sobrescreve o
 * stream vazio de `mockAppShellBackground` (registrado depois, então vence).
 *
 * `route.fulfill()` entrega o corpo inteiro e fecha a conexão — a lib
 * `fetch-event-source` trata isso como uma desconexão e reconecta sozinha
 * (backoff de 1s, `DefaultRetryInterval`). Sem alguma proteção contra
 * reentrega, cada reconexão real repetiria os mesmos eventos (ex.: um
 * segundo toast de `notification`, uma segunda leitura).
 *
 * A proteção não pode ser "só a primeira conexão ganha o corpo cheio": o
 * `RealtimeProvider` roda sob `React.StrictMode` (`main.tsx`) — em dev, todo
 * efeito monta duas vezes (monta → limpa → monta de novo), então a página
 * sempre dispara DUAS requisições a este endpoint com poucos milissegundos
 * de distância. A primeira quase sempre é abortada pela limpeza do
 * StrictMode antes de processar qualquer coisa; só a segunda sobrevive e
 * fica de fato conectada. Um flag "já conectou" que vira `true` na PRIMEIRA
 * requisição entrega o corpo cheio pra conexão errada (a que vai ser
 * descartada) e deixa a sobrevivente só com o fallback `connected` — os
 * eventos que o teste espera (`reading`, `alert-firing`, `notification`)
 * nunca chegam, mesmo a conexão em si tendo "aberto" normalmente.
 *
 * A contagem resolve isso sem apostar em qual das duas sobrevive nem em
 * relógio: as `STRICT_MODE_MOUNT_ATTEMPTS` primeiras requisições recebem o
 * corpo cheio (a que for abortada simplesmente descarta o que recebeu — não
 * há ninguém do lado do app pra processar); só a requisição seguinte a essas
 * (um reconnect de verdade, após a conexão sobrevivente ter fechado e a lib
 * retentado) cai no fallback.
 *
 * `initialBody` em forma de função é resolvido só quando a requisição chega,
 * e a resposta espera por ele.
 */
export const mockSseStream = async (
    page: Page,
    initialBody: string | (() => Promise<string>),
): Promise<void> => {
    let requestCount = 0

    await page.route("**/api/iot/stream*", async (route) => {
        requestCount += 1

        const isStrictModeMountAttempt = requestCount <= STRICT_MODE_MOUNT_ATTEMPTS
        if (!isStrictModeMountAttempt) {
            const body = sseEvent("connected", { meterCount: 1 })
            return route.fulfill({ status: 200, contentType: "text/event-stream", body })
        }

        const body = typeof initialBody === "string" ? initialBody : await initialBody()

        return route.fulfill({ status: 200, contentType: "text/event-stream", body })
    })
}

/**
 * Registra um stream que só entrega a leitura quando o teste pedir.
 *
 * A tela considera obsoleta a leitura com `receivedAt` mais de 10s atrás, e o
 * relógio instalado na página continua correndo enquanto ela carrega: uma hora
 * fixa faria a leitura já nascer obsoleta numa carga lenta. Por isso o
 * `receivedAt` é o que o relógio da página marca na entrega, calculado uma vez
 * para que uma reconexão não traga uma leitura mais nova.
 *
 * @param page - Página com `page.clock` instalado.
 * @param reading - Leitura sem `receivedAt`.
 * @returns Função que libera a entrega; chame com a tela já montada.
 */
export const mockHeldSseReading = async (
    page: Page,
    reading: Record<string, unknown>,
): Promise<() => void> => {
    let release = (): void => {}
    const released = new Promise<void>((resolve) => {
        release = resolve
    })

    const buildBody = async (): Promise<string> => {
        const now = await page.evaluate(() => Date.now())
        return (
            sseEvent("connected", { meterCount: 1 }) +
            sseEvent("reading", { ...reading, receivedAt: new Date(now).toISOString() })
        )
    }

    let body: Promise<string> | undefined
    await mockSseStream(page, async () => {
        await released
        body ??= buildBody()
        return body
    })

    return release
}
