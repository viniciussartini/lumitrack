import { useId } from "react"
import { Field, FieldError } from "@/components/ui/Field"
import type { FieldErrors, RuleForm } from "@/lib/schedule"
import { DAY_NAMES } from "@/lib/time"

const SHORT_DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

interface RuleProps {
    rule: RuleForm
    errors: FieldErrors
    onChange: (patch: Partial<RuleForm>) => void
}

function Days({ rule, errors, onChange }: RuleProps) {
    const errorId = useId()
    const error = errors["days"]
    const toggle = (day: number) =>
        onChange({
            days: rule.days.includes(day)
                ? rule.days.filter((other) => other !== day)
                : [...rule.days, day].sort(),
        })

    return (
        <fieldset>
            <legend>Dias da semana</legend>
            <div className="dias">
                {WEEK_ORDER.map((day) => (
                    <label key={day}>
                        <input
                            type="checkbox"
                            aria-label={DAY_NAMES[day]}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? errorId : undefined}
                            checked={rule.days.includes(day)}
                            onChange={() => toggle(day)}
                        />
                        <span>{SHORT_DAYS[day]}</span>
                    </label>
                ))}
            </div>
            {error && <FieldError id={errorId}>{error}</FieldError>}
        </fieldset>
    )
}

function Window({ rule, errors, onChange }: RuleProps) {
    const id = useId()
    const nextDay = rule.start && rule.end && rule.end < rule.start

    return (
        <>
            <div className="g2">
                <Field
                    label="Das"
                    type="time"
                    value={rule.start}
                    error={errors["start"]}
                    onChange={(start) => onChange({ start })}
                />
                <Field
                    label="Até"
                    type="time"
                    value={rule.end}
                    error={errors["end"]}
                    onChange={(end) => onChange({ end })}
                />
                <div className="campo">
                    <label htmlFor={id}>Funciona</label>
                    <select
                        id={id}
                        value={rule.type}
                        onChange={(event) =>
                            onChange({ type: event.target.value as RuleForm["type"] })
                        }
                    >
                        <option value="random">Algumas vezes, sorteadas</option>
                        <option value="fixed">A janela inteira</option>
                    </select>
                </div>
            </div>
            {nextDay && <p className="dica">{`Termina às ${rule.end} do dia seguinte.`}</p>}
        </>
    )
}

function Durations({ rule, errors, onChange }: RuleProps) {
    const fields = [
        ["count", "Vezes por dia", 48],
        ["minMinutes", "Duração mínima (min)", 1440],
        ["maxMinutes", "Duração máxima (min)", 1440],
    ] as const

    return (
        <div className="g2">
            {fields.map(([name, label, max]) => (
                <Field
                    key={name}
                    label={label}
                    type="number"
                    min={1}
                    max={max}
                    value={rule[name]}
                    error={errors[name]}
                    onChange={(value) => onChange({ [name]: value })}
                />
            ))}
        </div>
    )
}

interface RuleFieldsProps extends RuleProps {
    number: number
    onRemove?: (() => void) | undefined
}

/** Os campos de uma regra: dias, janela e, se sorteada, as durações. */
export function RuleFields({ number, onRemove, ...rule }: RuleFieldsProps) {
    const titleId = useId()

    return (
        <div className="regra" role="group" aria-labelledby={titleId}>
            <div className="regra-t">
                <h3 id={titleId}>{`Regra ${number}`}</h3>
                {onRemove && (
                    <button
                        type="button"
                        className="btn sut"
                        aria-label={`Remover regra ${number}`}
                        onClick={onRemove}
                    >
                        Remover
                    </button>
                )}
            </div>
            <Days {...rule} />
            <Window {...rule} />
            {rule.rule.type === "random" && <Durations {...rule} />}
        </div>
    )
}
