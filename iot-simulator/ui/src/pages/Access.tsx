import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react"
import { Header } from "@/components/Header"
import { FieldError } from "@/components/ui/Field"
import { Icon } from "@/components/ui/icons"
import { useTheme } from "@/hooks/useTheme"
import { ApiError } from "@/services/api"

// Mesmo prazo do bloqueio no servidor.
const BLOCK_MS = 15 * 60_000

function refusal(status: number | undefined): string {
    if (status === 401) return "Token incorreto. Confira o valor no servidor e tente de novo."
    if (status === 429) return "Muitas tentativas. Tente de novo em 15 minutos."
    return "Não foi possível entrar. Confira se o simulador está no ar."
}

function useLoginForm(onLogin: (token: string) => Promise<void>) {
    const input = useRef<HTMLInputElement>(null)
    const [token, setToken] = useState("")
    const [error, setError] = useState("")
    const [blocked, setBlocked] = useState(false)
    const [pending, setPending] = useState(false)

    useEffect(() => {
        if (!blocked) return
        const timer = setTimeout(() => {
            setBlocked(false)
            setError("")
        }, BLOCK_MS)
        return () => clearTimeout(timer)
    }, [blocked])

    function refuse(message: string): void {
        setError(message)
        input.current?.focus()
    }

    async function submit(event: FormEvent): Promise<void> {
        event.preventDefault()
        if (!token.trim()) {
            refuse("Informe o token.")
            return
        }
        setPending(true)
        try {
            await onLogin(token.trim())
        } catch (reason) {
            const status = reason instanceof ApiError ? reason.status : undefined
            refuse(refusal(status))
            setBlocked(status === 429)
            setPending(false)
        }
    }

    function change(value: string): void {
        setToken(value)
        setError("")
    }

    return { input, token, change, error, blocked, pending, submit }
}

interface TokenFieldProps {
    input: RefObject<HTMLInputElement | null>
    value: string
    error: string
    blocked: boolean
    onChange: (value: string) => void
}

function TokenField({ input, value, error, blocked, onChange }: TokenFieldProps) {
    const [visible, setVisible] = useState(false)

    return (
        <div className="campo">
            <label htmlFor="token">Token do simulador</label>
            <div className="segredo">
                <input
                    id="token"
                    ref={input}
                    type={visible ? "text" : "password"}
                    value={value}
                    autoFocus
                    autoComplete="current-password"
                    spellCheck={false}
                    disabled={blocked}
                    aria-invalid={error && !blocked ? true : undefined}
                    aria-describedby={error ? "token-erro token-dica" : "token-dica"}
                    onChange={(event) => onChange(event.target.value)}
                />
                <button
                    type="button"
                    className="btn ico sut"
                    aria-label={visible ? "Ocultar token" : "Mostrar token"}
                    disabled={blocked}
                    onClick={() => setVisible(!visible)}
                >
                    <Icon name={visible ? "eyeOff" : "eye"} size={20} />
                </button>
            </div>
            <div role="alert">{error && <FieldError id="token-erro">{error}</FieldError>}</div>
            <p className="dica" id="token-dica">
                É o valor de <code>SIMULATOR_API_TOKEN</code>, no arquivo <code>.env</code> do
                simulador.
            </p>
        </div>
    )
}

interface AccessProps {
    /** Por que o painel voltou para esta tela, ou vazio. */
    notice: string
    onLogin: (token: string) => Promise<void>
}

/** Pede o token do simulador e abre a sessão. */
export function Access({ notice, onLogin }: AccessProps) {
    const theme = useTheme()
    const form = useLoginForm(onLogin)

    return (
        <div className="sim" data-tema={theme.theme}>
            <Header theme={theme} />
            <main className="wrap acesso">
                <section className="rede" aria-labelledby="acesso-titulo">
                    <i />
                    <i />
                    <i />
                    <i />
                    <form noValidate onSubmit={(event) => void form.submit(event)}>
                        <div>
                            <h1 id="acesso-titulo">Entrar no painel</h1>
                            <p>
                                Informe o token do simulador para gerenciar as redes e os medidores.
                            </p>
                        </div>
                        {notice && (
                            <p className="acesso-aviso" role="status">
                                {notice}
                            </p>
                        )}
                        <TokenField
                            input={form.input}
                            value={form.token}
                            error={form.error}
                            blocked={form.blocked}
                            onChange={form.change}
                        />
                        <button
                            type="submit"
                            className="btn pri"
                            disabled={form.blocked || form.pending}
                        >
                            Entrar
                        </button>
                        <p className="dica acesso-prazo">A sessão dura 12 horas neste navegador.</p>
                    </form>
                </section>
            </main>
        </div>
    )
}
