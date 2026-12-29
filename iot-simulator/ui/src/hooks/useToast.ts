import { useCallback, useEffect, useState } from "react"

const TOAST_MS = 5_000

/** @returns A mensagem em exibição e a função que mostra uma nova. */
export function useToast(): { message: string; notify: (message: string) => void } {
    const [toast, setToast] = useState({ message: "", id: 0 })

    useEffect(() => {
        if (!toast.message) return
        const timer = setTimeout(
            () => setToast((current) => ({ ...current, message: "" })),
            TOAST_MS,
        )
        return () => clearTimeout(timer)
    }, [toast.id, toast.message])

    const notify = useCallback(
        (message: string) => setToast((current) => ({ message, id: current.id + 1 })),
        [],
    )

    return { message: toast.message, notify }
}
