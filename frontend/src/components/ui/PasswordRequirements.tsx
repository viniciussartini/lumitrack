import { cn } from "@/lib/cn"

interface PasswordRequirementsProps {
    /** Senha atualmente digitada */
    password: string
}

interface Requirement {
    label: string
    test: (password: string) => boolean
}

/**
 * Os critérios espelham o backend (shared/validation/passwordSchema.ts):
 *   - mín 15 caracteres
 *   - 1 maiúscula
 *   - 1 minúscula
 *   - 1 número
 *   - 1 caractere especial
 *   - sem espaços
 *
 * Mantenha sincronizado se o backend mudar.
 */
const REQUIREMENTS: readonly Requirement[] = [
    { label: "Pelo menos 15 caracteres", test: (p) => p.length >= 15 },
    { label: "Uma letra maiúscula", test: (p) => /[A-Z]/.test(p) },
    { label: "Uma letra minúscula", test: (p) => /[a-z]/.test(p) },
    { label: "Um número", test: (p) => /[0-9]/.test(p) },
    { label: "Um caractere especial", test: (p) => /[^A-Za-z0-9]/.test(p) },
    { label: "Sem espaços", test: (p) => p.length > 0 && !/\s/.test(p) },
] as const

/**
 * Grid 2 colunas + caixa de check 14×14 — fiel ao protótipo
 * LumiTrack Registro.dc.html (renderVals/reqList: caixa com borda/fundo na
 * cor de status success quando atendido, "✓" branco dentro; texto mudo
 * quando não atendido). Tamanhos em px arbitrários porque o protótipo não
 * os deriva da escala de espaçamento (14px/12.5px/7px, não múltiplos de
 * --space-1).
 */
export const PasswordRequirements = ({ password }: PasswordRequirementsProps) => (
    <ul aria-label="Requisitos da senha" className="gap-7px grid grid-cols-2">
        {REQUIREMENTS.map((req) => {
            const met = req.test(password)
            return (
                <li
                    key={req.label}
                    className={cn(
                        "text-12-5 gap-7px flex items-center",
                        met ? "text-status-success" : "text-muted",
                    )}
                >
                    <span
                        aria-hidden="true"
                        data-met={met}
                        className={cn(
                            "text-bg flex h-[14px] w-[14px] shrink-0 items-center justify-center border text-[9px]",
                            met
                                ? "bg-status-success border-status-success"
                                : "border-text/30 bg-transparent",
                        )}
                    >
                        {met ? "✓" : ""}
                    </span>
                    <span>{req.label}</span>
                </li>
            )
        })}
    </ul>
)
