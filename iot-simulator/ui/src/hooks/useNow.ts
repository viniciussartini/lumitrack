import { useEffect, useState } from "react"

/**
 * @param frozenAt Instante em que o relógio deve parar, ou `null` para correr.
 * @returns O instante atual, atualizado a cada segundo.
 */
export function useNow(frozenAt: number | null): number {
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [])

    return frozenAt ?? now
}
