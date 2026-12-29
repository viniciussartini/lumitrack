import { useState } from "react"
import { RuleFields } from "@/components/dialogs/RuleFields"
import { SchedulePreview } from "@/components/dialogs/SchedulePreview"
import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { Icon } from "@/components/ui/icons"
import { useNetworks } from "@/hooks/useNetworks"
import {
    MAX_RULES,
    newRule,
    toForm,
    toSchedule,
    validateSchedule,
    type FieldErrors,
    type RuleForm,
    type ScheduleForm,
} from "@/lib/schedule"
import { usePanel } from "@/panel/context"
import type { VirtualDevice } from "@/types"

const MODES = [
    ["scheduled", "Em horários definidos", "Uma ou mais regras, com dias, janela e duração."],
    ["always", "Sempre ligada", "Consome o dia inteiro, como uma geladeira ou um servidor."],
] as const

interface FormProps {
    form: ScheduleForm
    onChange: (form: ScheduleForm) => void
}

function Modes({ form, onChange }: FormProps) {
    return (
        <fieldset>
            <legend>Quando a carga funciona</legend>
            <div className="op">
                {MODES.map(([mode, name, description]) => (
                    <label key={mode}>
                        <input
                            type="radio"
                            name="modo"
                            checked={form.mode === mode}
                            onChange={() => onChange({ ...form, mode })}
                        />
                        <span>
                            <strong>{name}</strong>
                            <small>{description}</small>
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    )
}

// Os erros de uma regra, sem o número dela na chave.
function errorsOf(errors: FieldErrors, index: number): FieldErrors {
    const prefix = `${index}.`
    return Object.fromEntries(
        Object.entries(errors)
            .filter(([key]) => key.startsWith(prefix))
            .map(([key, message]) => [key.slice(prefix.length), message]),
    )
}

function Rules({ form, onChange, errors }: FormProps & { errors: FieldErrors }) {
    const update = (index: number, patch: Partial<RuleForm>) =>
        onChange({
            ...form,
            rules: form.rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)),
        })
    const remove = (index: number) =>
        onChange({ ...form, rules: form.rules.filter((_, i) => i !== index) })

    return (
        <>
            {form.rules.map((rule, index) => (
                <RuleFields
                    key={index}
                    number={index + 1}
                    rule={rule}
                    errors={errorsOf(errors, index)}
                    onChange={(patch) => update(index, patch)}
                    onRemove={form.rules.length > 1 ? () => remove(index) : undefined}
                />
            ))}
            {form.rules.length < MAX_RULES ? (
                <button
                    type="button"
                    className="btn inicio"
                    onClick={() => onChange({ ...form, rules: [...form.rules, newRule()] })}
                >
                    <Icon name="plus" />
                    Adicionar regra
                </button>
            ) : (
                <p className="dica">{`Limite de ${MAX_RULES} regras por medidor.`}</p>
            )}
        </>
    )
}

/** Programa quando a carga de um medidor funciona. */
export function ScheduleDialog({
    device,
    onClose,
}: {
    device: VirtualDevice
    onClose: () => void
}) {
    const { notify } = usePanel()
    const { setSchedule } = useNetworks()
    const [form, setForm] = useState(() => toForm(device.schedule))
    const [submitted, setSubmitted] = useState(false)
    const { error, send } = useSubmit(() => {
        notify("Programação salva. Vale a partir do próximo acionamento.")
        onClose()
    })
    const errors = validateSchedule(form)
    const valid = !Object.keys(errors).length

    function submit(): void {
        setSubmitted(true)
        if (!valid) return
        void send(() => setSchedule.mutateAsync({ id: device.id, schedule: toSchedule(form) }))
    }

    return (
        <Dialog
            title={`Programar ${device.name}`}
            submitLabel="Salvar programação"
            wide
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <Modes form={form} onChange={setForm} />
            {form.mode === "scheduled" && (
                <Rules form={form} onChange={setForm} errors={submitted ? errors : {}} />
            )}
            <SchedulePreview form={form} valid={valid} watts={device.params.nominalPowerW} />
        </Dialog>
    )
}
