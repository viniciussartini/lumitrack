import { useId, type InputHTMLAttributes, type ReactNode } from "react"
import { Icon } from "@/components/ui/icons"

/** Mensagem de erro de um campo, com ícone para não depender só da cor. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
    return (
        <p className="erro" id={id}>
            <Icon name="warning" />
            <span>{children}</span>
        </p>
    )
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
    label: string
    hint?: string | undefined
    error?: string | undefined
    onChange: (value: string) => void
}

/** Campo com rótulo, dica e erro ligados ao controle. */
export function Field({ label, hint, error, onChange, ...input }: FieldProps) {
    const id = useId()
    const describedBy = [hint && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ")

    return (
        <div className="campo">
            <label htmlFor={id}>{label}</label>
            <input
                id={id}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy || undefined}
                onChange={(event) => onChange(event.target.value)}
                {...input}
            />
            {hint && (
                <p className="dica" id={`${id}-d`}>
                    {hint}
                </p>
            )}
            {error && <FieldError id={`${id}-e`}>{error}</FieldError>}
        </div>
    )
}
