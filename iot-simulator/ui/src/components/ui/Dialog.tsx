import {
    useEffect,
    useId,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
    type RefObject,
} from "react"
import { Icon } from "@/components/ui/icons"

interface DialogProps {
    title: string
    submitLabel: string
    danger?: boolean
    wide?: boolean
    error?: string | null
    onClose: () => void
    onSubmit: () => void
    children: ReactNode
}

// Devolve o foco a quem abriu a janela ou, se ele saiu da tela, a "Criar rede".
// Quem abriu é lido na primeira renderização, antes de o fundo ficar inerte.
function useReturnFocus(ref: RefObject<HTMLElement | null>): void {
    const [opener] = useState(() => document.activeElement as HTMLElement | null)

    useEffect(() => {
        const first = ref.current?.querySelector<HTMLElement>("input:not(:disabled), select")
        const fallback = ref.current?.querySelector<HTMLElement>("h2")
        ;(first ?? fallback)?.focus()
        return () => {
            const target = opener?.isConnected ? opener : document.getElementById("nova-rede")
            target?.focus()
        }
    }, [ref, opener])
}

/** Janela modal: o restante da tela fica inerte enquanto ela está aberta. */
export function Dialog(props: DialogProps) {
    const { title, submitLabel, danger, wide, error, onClose, onSubmit, children } = props
    const titleId = useId()
    const form = useRef<HTMLFormElement>(null)
    useReturnFocus(form)

    function submit(event: FormEvent): void {
        event.preventDefault()
        onSubmit()
        requestAnimationFrame(() =>
            form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        )
    }

    return (
        <div className="veu">
            <div
                className={wide ? "jan larga" : "jan"}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onKeyDown={(event) => event.key === "Escape" && onClose()}
            >
                <form ref={form} noValidate onSubmit={submit}>
                    <div className="dt">
                        <h2 id={titleId} tabIndex={-1}>
                            {title}
                        </h2>
                        <button
                            type="button"
                            className="btn ico sut"
                            aria-label="Fechar"
                            onClick={onClose}
                        >
                            <Icon name="close" size={20} />
                        </button>
                    </div>
                    <div className="dc">
                        {children}
                        {error && (
                            <p className="erro" role="alert">
                                <Icon name="warning" />
                                <span>{error}</span>
                            </p>
                        )}
                    </div>
                    <div className="dr">
                        <button type="button" className="btn" onClick={onClose}>
                            Cancelar
                        </button>
                        <button type="submit" className={danger ? "btn per" : "btn pri"}>
                            {submitLabel}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
