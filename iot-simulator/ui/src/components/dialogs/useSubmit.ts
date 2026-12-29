import { useState } from "react"

/**
 * @param onDone Chamado quando o simulador confirma.
 * @returns A recusa do simulador, se houve, e a função que envia.
 */
export function useSubmit(onDone: () => void) {
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)

    async function send(request: () => Promise<unknown>): Promise<void> {
        if (pending) return
        setPending(true)
        setError(null)
        try {
            await request()
            onDone()
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Não foi possível salvar.")
            setPending(false)
        }
    }

    return { error, send }
}
