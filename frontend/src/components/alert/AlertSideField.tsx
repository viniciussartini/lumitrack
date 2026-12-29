import type { InputHTMLAttributes } from "react"
import { useWatch, type Control } from "react-hook-form"
import { describeAlertLimits } from "@/lib/formatters/alert"
import { alertFormSchema, type AlertFormData, type AlertFormInput } from "@/schemas/alert.schema"

const OPTIONS = [
    {
        value: "both",
        label: "Acima ou abaixo da faixa",
        hint: "Para equipamento que deve ficar sempre ligado, como um freezer.",
    },
    {
        value: "above",
        label: "Só acima da faixa",
        hint: "Para equipamento que liga e desliga. Desligado, ele não gera alerta.",
    },
] as const

// Os campos chegam como texto do input; fora dos limites aceitos não há frase.
const limitsPreview = ([reference, tolerance, side]: unknown[]): string => {
    const parsed = alertFormSchema
        .pick({ referencePowerKw: true, tolerancePercent: true })
        .safeParse({ referencePowerKw: reference ?? "", tolerancePercent: tolerance ?? "" })
    return parsed.success
        ? describeAlertLimits(
              parsed.data.referencePowerKw,
              parsed.data.tolerancePercent,
              side === "above",
          )
        : "Informe a referência e a tolerância para ver os limites."
}

interface AlertSideFieldProps {
    /** Estado do form, para acompanhar a referência, a tolerância e o lado. */
    control: Control<AlertFormInput, unknown, AlertFormData>
    /** Props do `register` do campo, aplicadas às duas opções. */
    inputProps: InputHTMLAttributes<HTMLInputElement>
}

/** Escolha do lado da faixa que o alerta vigia, com os limites resultantes. */
export const AlertSideField = ({ control, inputProps }: AlertSideFieldProps) => {
    const watched = useWatch({ control, name: ["referencePowerKw", "tolerancePercent", "side"] })

    return (
        <>
            <fieldset className="grid min-w-0 gap-2">
                <legend className="text-muted mb-1.5 text-sm">Quando avisar</legend>
                {OPTIONS.map((option) => (
                    <label
                        key={option.value}
                        className="border-divider has-checked:border-accent has-checked:bg-accent/8 has-checked:ring-accent flex cursor-pointer items-start gap-2.5 border px-3 py-2.5 has-checked:ring-1 has-checked:ring-inset"
                    >
                        <input
                            type="radio"
                            value={option.value}
                            className="accent-accent mt-0.5 flex-none"
                            data-testid={`alert-form-side-${option.value}`}
                            {...inputProps}
                        />
                        <span>
                            <span className="block text-sm font-semibold">{option.label}</span>
                            <span className="text-muted block text-xs">{option.hint}</span>
                        </span>
                    </label>
                ))}
            </fieldset>

            <p
                role="status"
                className="bg-accent/12 px-3 py-2.5 text-sm"
                data-testid="alert-form-limits"
            >
                {limitsPreview(watched)}
            </p>
        </>
    )
}
