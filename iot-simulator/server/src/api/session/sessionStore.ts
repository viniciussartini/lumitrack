import { createHash, randomBytes } from "crypto"

const SESSION_TTL_MS = 12 * 60 * 60_000
const SESSION_ID_BYTES = 32

interface Session {
    expiresAt: number
    timer: NodeJS.Timeout
    listeners: Set<() => void>
}

export interface SessionStore {
    readonly ttlMs: number
    create(): { id: string; expiresAt: number }
    /** Validade da sessão, ou `undefined` se ela não existe mais. */
    expiresAt(id: string): number | undefined
    end(id: string): void
    /** Chama `listener` quando a sessão for encerrada ou vencer. */
    onEnd(id: string, listener: () => void): () => void
}

const keyOf = (id: string) => createHash("sha256").update(id).digest("base64url")

/**
 * Sessões do painel, em memória: reiniciar o simulador pede o token de novo,
 * e trocar o token derruba quem entrou com o antigo. Só o hash do
 * identificador é guardado.
 *
 * @param ttlMs Duração de cada sessão.
 */
export function createSessionStore(ttlMs: number = SESSION_TTL_MS): SessionStore {
    const sessions = new Map<string, Session>()

    function end(id: string): void {
        const key = keyOf(id)
        const session = sessions.get(key)
        if (!session) return
        sessions.delete(key)
        clearTimeout(session.timer)
        for (const listener of session.listeners) listener()
    }

    return {
        ttlMs,
        create() {
            const id = randomBytes(SESSION_ID_BYTES).toString("base64url")
            const expiresAt = Date.now() + ttlMs
            const timer = setTimeout(() => end(id), ttlMs).unref()
            sessions.set(keyOf(id), { expiresAt, timer, listeners: new Set() })
            return { id, expiresAt }
        },
        expiresAt(id) {
            const expiresAt = sessions.get(keyOf(id))?.expiresAt
            return expiresAt !== undefined && expiresAt > Date.now() ? expiresAt : undefined
        },
        end,
        onEnd(id, listener) {
            const session = sessions.get(keyOf(id))
            session?.listeners.add(listener)
            return () => session?.listeners.delete(listener)
        },
    }
}
