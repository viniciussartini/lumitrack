import { Router, type RequestHandler, type Response } from "express"
import { createStreamTickets, type StreamTickets } from "@/api/streamTickets.js"
import { UnauthorizedError } from "@/shared/errors.js"
import type { SimulationStore } from "@/simulation/store.js"

// Um evento, e não um comentário, para o painel perceber a queda mesmo quando
// um proxy no meio mantém a conexão aberta.
const PING_INTERVAL_MS = 5_000

function requireTicket(tickets: StreamTickets): RequestHandler {
    return (req, _res, next) => {
        const { ticket } = req.query
        if (typeof ticket !== "string" || !tickets.consume(ticket)) {
            next(new UnauthorizedError("Ticket de stream ausente, usado ou expirado"))
            return
        }
        next()
    }
}

// POST /api/status/ticket (token de API) emite o ticket que abre
// GET /api/status/stream — SSE, replicando o padrão de
// backend/src/modules/iot/iot-stream.routes.ts. Reenvia o snapshot completo a
// cada mudança, não um diff.
export function statusRoutes(store: SimulationStore, authenticate: RequestHandler): Router {
    const router = Router()

    // Compartilhado entre TODAS as conexões (não um listener por cliente,
    // como antes) — um único "changed" do store monta e serializa o
    // snapshot UMA vez (O(D)), e essa mesma string é escrita para os C
    // clientes conectados (O(C)). Antes, cada cliente tinha seu próprio
    // listener reconstruindo e serializando o snapshot inteiro por conta
    // própria a cada "changed" (O(D) × C).
    const clients = new Set<Response>()

    function broadcastSnapshot(): void {
        if (clients.size === 0) return
        const chunk = `event: snapshot\ndata: ${JSON.stringify(store.snapshot())}\n\n`
        for (const res of clients) {
            // Entre o cliente derrubar o socket e o "close" removê-lo do Set
            // existe uma janela — escrever numa resposta já encerrada emite
            // "error" sem handler. Sem esta guarda, isso também interromperia
            // o `for`, deixando os clientes restantes deste broadcast sem o
            // snapshot.
            if (res.writableEnded || res.destroyed) {
                clients.delete(res)
                continue
            }
            res.write(chunk)
        }
    }

    store.on("changed", broadcastSnapshot)

    const tickets = createStreamTickets()

    router.post("/ticket", authenticate, (_req, res) => {
        res.status(201).json({ ticket: tickets.issue() })
    })

    router.get("/stream", requireTicket(tickets), (req, res) => {
        res.setHeader("Content-Type", "text/event-stream")
        res.setHeader("Cache-Control", "no-cache")
        res.setHeader("Connection", "keep-alive")
        res.setHeader("X-Accel-Buffering", "no")
        res.flushHeaders()

        // Snapshot inicial é individual (não compartilhável) — quem acabou
        // de conectar precisa do estado atual já, sem esperar o próximo
        // "changed".
        res.write(`event: snapshot\ndata: ${JSON.stringify(store.snapshot())}\n\n`)
        clients.add(res)

        const ping = setInterval(() => {
            res.write("event: ping\ndata: {}\n\n")
        }, PING_INTERVAL_MS)

        req.on("close", () => {
            clients.delete(res)
            clearInterval(ping)
        })
    })

    return router
}
