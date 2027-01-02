/**
 * iot-stream.routes.ts — endpoint SSE para leituras e eventos em tempo real
 *
 * SSE (Server-Sent Events) é uma tecnologia HTTP padrão onde o servidor mantém
 * uma conexão aberta e envia eventos unidirecionais ao cliente quando há dados
 * novos. É mais simples que WebSockets para casos de uso unidirecionais como
 * este — o front-end só precisa receber dados, nunca enviar de volta.
 *
 * Formato SSE: o protocolo exige que cada mensagem seja prefixada com "data: "
 * e terminada com dois newlines (\n\n). O front-end recebe isso via
 * EventSource (API nativa do browser) ou via biblioteca equivalente em mobile.
 *
 * Segurança: o endpoint exige autenticação. As leituras são filtradas por
 * userId — cada cliente só recebe dados dos seus próprios medidores.
 *
 * Contrato de eventos:
 *   connected     { meterCount }
 *   reading       { meterId, voltage, current, powerW, receivedAt }; o medidor
 *                 pedido em `?detail=` leva também o fator de potência e as
 *                 grandezas por fase
 *   alert-firing  { type: "start"|"end", alertId, alertName, meterId, startedAt, endedAt? }
 *   notification  { ...Notification }
 */
import { createStreamConnectionLimiter } from "@/modules/iot/sse-connection-limiter.js"
import { createReadingSerializer } from "@/modules/iot/reading-serializer.js"
import { z } from "zod"
import { Router, type Request, type RequestHandler, type Response } from "express"
import type { PrismaClient } from "@/generated/prisma/client.js"
import type { IoTDataProcessor } from "@/modules/iot/iot-worker/IoTDataProcessor.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import type { UserEventHub } from "@/shared/sse/user-event-hub.js"
import { logger } from "@/shared/logger/logger.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { MeterRepository } from "@/modules/meter/meter.repository.js"
import { hashToken } from "@/shared/crypto/hashToken.js"

// Re-resolução periódica do conjunto de medidores do usuário dentro da
// mesma conexão — corrige o snapshot inicial: um medidor criado (ou
// removido) depois de abrir a conexão passa a (deixar de) transmitir sem
// que o cliente precise reconectar.
const DEFAULT_MEMBERSHIP_REFRESH_INTERVAL_MS = 60_000

// SSE nunca passa pelo middleware `authenticate` de novo depois do
// handshake inicial (a conexão fica aberta indefinidamente). Sem esta
// checagem periódica, um stream aberto antes de um logout ou reset de
// senha continuaria entregando leituras/eventos indefinidamente, mesmo com
// a sessão já revogada. Mesma checagem que `authenticate` faz por
// requisição (revokedAt/expiresAt), aplicada aqui a cada refresh periódico
// em vez de a cada mensagem — SSE não tem "requisição" recorrente para
// prender a checagem nela.
async function isSessionStillValid(
    authToken: string,
    authRepository: AuthRepository,
): Promise<boolean> {
    const stored = await authRepository.findActiveToken(hashToken(authToken))
    if (!stored) return false
    if (stored.revokedAt !== null) return false
    if (stored.expiresAt !== null && stored.expiresAt < new Date()) return false
    return true
}

// ─── Backpressure de escrita SSE ───────────────────────────────────────────
//
// Extraído do corpo da conexão para ser testável sem um socket real — mesmo
// motivo de extração já usado nos adaptadores de protocolo IoT
// (_handleMessage, _readSample): reproduzir res.write() devolvendo false
// (buffer de saída cheio) e o evento 'drain' subsequente de verdade exigiria
// um consumidor lento de fato, over TCP real.
export interface SseWritable {
    write(chunk: string): boolean
    once(event: "drain", listener: () => void): void
}

export interface SseBackpressureState {
    pendingSinceDrain: number
    disconnected: boolean
}

export function createBackpressureState(): SseBackpressureState {
    return { pendingSinceDrain: 0, disconnected: false }
}

// Tolerância de 1 chunk acumulado além do que já estava pendente: várias
// mensagens processadas na mesma volta do event loop (ex.: um broker
// entregando um lote de leituras de uma vez) não devem derrubar uma conexão
// que drenaria no próximo tick — só a partir do 2º chunk empilhado sem
// nenhum 'drain' entre eles é que o consumidor é considerado
// persistentemente lento.
const MAX_PENDING_CHUNKS_BEFORE_DISCONNECT = 1

/**
 * Escreve um chunk SSE já formatado, tratando backpressure.
 *
 * Se o buffer de saída segue cheio (sem nenhum 'drain' entre uma escrita e a
 * próxima) além da tolerância acima, o consumidor do outro lado é
 * persistentemente lento — não dá pra saber quando (se algum dia) ele vai
 * drenar. Em vez de empilhar mais dados no buffer indefinidamente (memória
 * cresce sem limite), aciona `onSlowConsumer` para a conexão ser encerrada.
 *
 * @param res - Destino da escrita (Response real ou fake de teste).
 * @param state - Estado de backpressure desta conexão, de `createBackpressureState()`.
 * @param chunk - Frame SSE já formatado (`event: ...\ndata: ...\n\n` ou comentário `: ...\n\n`).
 * @param onSlowConsumer - Chamado no lugar da escrita quando o consumidor é considerado lento.
 */
export function writeSseChunk(
    res: SseWritable,
    state: SseBackpressureState,
    chunk: string,
    onSlowConsumer: () => void,
): void {
    if (state.disconnected) return

    if (state.pendingSinceDrain > MAX_PENDING_CHUNKS_BEFORE_DISCONNECT) {
        state.disconnected = true
        onSlowConsumer()
        return
    }

    const ok = res.write(chunk)
    if (!ok) {
        state.pendingSinceDrain += 1
        if (state.pendingSinceDrain === 1) {
            res.once("drain", () => {
                state.pendingSinceDrain = 0
            })
        }
    }
}

// Par writeEvent/writeRaw de uma conexão — extraído do corpo de
// createStreamHandler só para não estourar o limite de linhas por função do
// lint (mesmo motivo dos demais extraídos neste arquivo).
export function createEventWriter(
    res: Response,
    userId: string,
    cleanup: () => void,
): {
    writeEvent: (eventName: string, payload: string) => void
    writeRaw: (chunk: string) => void
} {
    const backpressure = createBackpressureState()

    // Consumidor persistentemente lento (buffer de saída cheio, sem drenar
    // entre uma escrita e a próxima) — encerra em vez de deixar o buffer
    // crescer sem limite.
    function disconnectSlowConsumer(): void {
        logger.warn({ module: "IoTStream", userId }, "Consumidor SSE lento — conexão encerrada")
        cleanup()
        if (!res.writableEnded) res.end()
    }

    return {
        writeEvent: (eventName, payload) =>
            writeSseChunk(
                res,
                backpressure,
                `event: ${eventName}\ndata: ${payload}\n\n`,
                disconnectSlowConsumer,
            ),
        writeRaw: (chunk) => writeSseChunk(res, backpressure, chunk, disconnectSlowConsumer),
    }
}

// Confere a sessão e relê os medidores do usuário sem exigir reconexão do
// cliente. Sessão revogada ou expirada encerra a resposta.
function createRevalidation(options: {
    res: Response
    userId: string
    authToken: string
    meterRepository: MeterRepository
    authRepository: AuthRepository
    onMeterIdsRefreshed: (ids: Set<string>) => void
    cleanup: () => void
}): () => void {
    const { res, userId, authToken, meterRepository, authRepository } = options

    const revalidate = async (): Promise<void> => {
        // A conexão pode já ter fechado enquanto a conferência esperava a vez.
        // Sem essa guarda, um erro aqui (ex.: pool de conexões já encerrado)
        // vira uma promise rejeitada sem tratamento, que no Node derruba o
        // processo e, junto, todo stream aberto.
        if (res.writableEnded) return
        try {
            const sessionValid = await isSessionStillValid(authToken, authRepository)
            if (res.writableEnded) return
            if (!sessionValid) {
                options.cleanup()
                res.end()
                return
            }
            options.onMeterIdsRefreshed(new Set(await meterRepository.findIdsOwnedBy(userId)))
        } catch {
            // Falha transitória (rede, banco): a conexão segue aberta e o
            // próximo tick tenta de novo.
        }
    }

    // Em fila: uma conferência antiga que terminasse depois de outra mais nova
    // devolveria o conjunto de medidores já superado.
    let queue = Promise.resolve()
    return () => {
        queue = queue.then(revalidate)
    }
}

// Não confere posse: só chegam à conexão amostras dos medidores do usuário, e
// pedir o detalhe de outro não muda nada.
const streamQuerySchema = z.object({ detail: z.uuid().optional() })

// Antes do limitador, para um pedido inválido não ocupar vaga de conexão.
const validateStreamQuery: RequestHandler = (req, _res, next) => {
    const parsed = streamQuerySchema.safeParse(req.query)
    next(parsed.success ? undefined : parsed.error)
}

// Corpo da conexão SSE em si (uma vez já autenticada por qualquer um dos
// dois caminhos acima) — extraído pelo mesmo motivo do middleware acima.
function createStreamHandler(
    meterRepository: MeterRepository,
    processor: IoTDataProcessor,
    userEventHub: UserEventHub,
    authRepository: AuthRepository,
    membershipRefreshIntervalMs: number,
) {
    const serializeReading = createReadingSerializer()

    return async (req: Request, res: Response): Promise<void> => {
        const { id: userId, sessionId } = (req as AuthenticatedRequest).user
        const { authToken } = req as AuthenticatedRequest
        const { detail } = streamQuerySchema.parse(req.query)

        // Configura os headers SSE obrigatórios.
        res.setHeader("Content-Type", "text/event-stream")
        res.setHeader("Cache-Control", "no-cache")
        res.setHeader("Connection", "keep-alive")
        res.setHeader("X-Accel-Buffering", "no")
        res.flushHeaders()

        let userMeterIds = new Set(await meterRepository.findIdsOwnedBy(userId))

        const { writeEvent, writeRaw } = createEventWriter(res, userId, () => cleanup())

        writeEvent("connected", JSON.stringify({ meterCount: userMeterIds.size }))

        // ─── Listener de leituras IoT ─────────────────────────────────────────
        const readingUnsub = processor.addSampleListener((sample) => {
            if (!userMeterIds.has(sample.meterId)) return

            writeEvent("reading", serializeReading(sample, sample.meterId === detail))
        })

        // ─── Listener de eventos por usuário (alert-firing, notification) ────
        // O UserEventHub já filtra por userId — só chama este listener quando
        // o evento é do próprio usuário. O nome do evento SSE é o mesmo nome
        // passado para userEventHub.emit(...).
        const eventUnsub = userEventHub.addListener(userId, (event, payload) => {
            writeEvent(event, JSON.stringify(payload))
        })

        function cleanup(): void {
            readingUnsub()
            eventUnsub()
            revalidationUnsub()
            clearInterval(membershipRefresh)
            clearInterval(keepAlive)
        }

        const revalidate = createRevalidation({
            res,
            userId,
            authToken,
            meterRepository,
            authRepository,
            onMeterIdsRefreshed: (ids) => {
                userMeterIds = ids
            },
            cleanup: () => cleanup(),
        })

        // Na hora, quando algo muda, e periodicamente, para o que não avisa
        // (expiração, mudança feita fora da API).
        const revalidationUnsub = userEventHub.addRevalidationListener(
            userId,
            revalidate,
            sessionId,
        )
        // O que mudou entre a autenticação e a assinatura acima não avisou ninguém.
        revalidate()
        const membershipRefresh = setInterval(revalidate, membershipRefreshIntervalMs)

        // Keep-alive: envia um comentário SSE a cada 30 segundos.
        const keepAlive = setInterval(() => {
            writeRaw(": keep-alive\n\n")
        }, 30_000)

        // Cleanup ao desconectar.
        req.on("close", cleanup)
    }
}

export function iotStreamRoutes(
    authenticate: RequestHandler,
    prismaClient: PrismaClient,
    processor: IoTDataProcessor,
    userEventHub: UserEventHub,
    membershipRefreshIntervalMs: number = DEFAULT_MEMBERSHIP_REFRESH_INTERVAL_MS,
): Router {
    const router = Router()
    const authRepository = new AuthRepository(prismaClient)
    /**
     * GET /api/iot/stream
     * Abre uma conexão SSE e começa a receber leituras e eventos por usuário
     * em tempo real.
     *
     * Autenticação: cookie ou header, como nas demais rotas.
     *
     * O cliente deve tratar a desconexão e reconectar se necessário.
     * Intervalo de keep-alive: um comentário ":" é enviado a cada 30 segundos
     * para evitar que proxies ou firewalls fechem conexões ociosas.
     */
    router.get(
        "/stream",
        authenticate,
        validateStreamQuery,
        createStreamConnectionLimiter(),
        createStreamHandler(
            new MeterRepository(prismaClient),
            processor,
            userEventHub,
            authRepository,
            membershipRefreshIntervalMs,
        ),
    )

    return router
}
