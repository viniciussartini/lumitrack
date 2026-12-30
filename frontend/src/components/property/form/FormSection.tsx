import type { ReactNode } from "react"

interface FormSectionProps {
    title: string
    description?: string
    children: ReactNode
}

/** Seção do formulário, com título e descrição opcional. */
export const FormSection = ({ title, description, children }: FormSectionProps) => (
    <section className="flex flex-col gap-3">
        <header>
            <h2 className="text-text text-base font-semibold">{title}</h2>
            {description && <p className="text-muted mt-0.5 text-xs">{description}</p>}
        </header>
        {children}
    </section>
)

/** Título de um bloco que só aparece para parte das propriedades. */
export const ConditionalBlockTitle = ({ children }: { children: ReactNode }) => (
    <span className="font-heading text-accent-700 border-divider text-11 border-b pb-1.5 font-semibold tracking-[.07em] uppercase">
        {children}
    </span>
)
