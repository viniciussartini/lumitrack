import { clockAt, formatMinutes } from "@/lib/time"

interface SessionFooterProps {
    endsAt: number
    onLogout: () => void
}

/** Até quando a sessão vale neste navegador, e como encerrá-la antes. */
export function SessionFooter({ endsAt, onLogout }: SessionFooterProps) {
    const time = formatMinutes(clockAt(endsAt).minutes).replace(":", "h")

    return (
        <div className="dica sessao">
            <span>{`Sessão aberta neste navegador até ${time}.`}</span>
            <button type="button" className="btn" onClick={onLogout}>
                Encerrar sessão
            </button>
        </div>
    )
}
