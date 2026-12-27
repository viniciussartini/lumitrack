import { randomBytes } from "crypto"

const TICKET_TTL_MS = 30_000
const TICKET_BYTES = 32

export interface StreamTickets {
    issue(): string
    consume(ticket: string): boolean
}

/**
 * Tickets de uso único para abrir o stream de status. O `EventSource` do
 * navegador não envia cabeçalho, então a credencial vai na URL: o ticket
 * evita que o token da API apareça ali, e uma URL registrada em algum lugar
 * não abre outra conexão.
 *
 * @returns Emissor e consumidor dos tickets, guardados em memória.
 */
export function createStreamTickets(): StreamTickets {
    const expirations = new Map<string, number>()

    function dropExpired(): void {
        const now = Date.now()
        for (const [ticket, expiresAt] of expirations) {
            if (expiresAt < now) expirations.delete(ticket)
        }
    }

    return {
        issue() {
            dropExpired()
            const ticket = randomBytes(TICKET_BYTES).toString("base64url")
            expirations.set(ticket, Date.now() + TICKET_TTL_MS)
            return ticket
        },
        consume(ticket) {
            dropExpired()
            return expirations.delete(ticket)
        },
    }
}
