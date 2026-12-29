import { useState } from "react"
import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { Field } from "@/components/ui/Field"
import { useNetworks } from "@/hooks/useNetworks"
import { formatNumber } from "@/lib/format"
import { usePanel } from "@/panel/context"
import type { VirtualDevice } from "@/types"

interface ControlDialogProps {
    device: VirtualDevice
    onClose: () => void
}

function rangeError(value: string, label: string, min: number, max: number): string | undefined {
    const number = Number(value)
    if (value.trim() !== "" && number >= min && number <= max) return undefined
    return `${label} vai de ${formatNumber(min, min % 1 ? 1 : 0)} a ${formatNumber(max)}.`
}

/** Liga a carga fora da programação por um tempo. */
export function LoadDialog({ device, onClose }: ControlDialogProps) {
    const { notify } = usePanel()
    const { activateLoad } = useNetworks()
    const [minutes, setMinutes] = useState("10")
    const [invalid, setInvalid] = useState<string>()
    const { error, send } = useSubmit(() => {
        notify(`${device.name}: carga acionada.`)
        onClose()
    })

    function submit(): void {
        const problem = Number.isInteger(Number(minutes))
            ? rangeError(minutes, "O tempo", 1, 240)
            : "O tempo é em minutos inteiros."
        setInvalid(problem)
        if (problem) return
        void send(() => activateLoad.mutateAsync({ id: device.id, minutes: Number(minutes) }))
    }

    return (
        <Dialog
            title={`Acionar ${device.name}`}
            submitLabel="Acionar carga"
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <Field
                label="Por quantos minutos"
                type="number"
                min={1}
                max={240}
                hint="Funciona fora da programação e desliga sozinho no fim do prazo."
                value={minutes}
                error={invalid}
                onChange={(value) => {
                    setMinutes(value)
                    setInvalid(undefined)
                }}
            />
        </Dialog>
    )
}

/** Provoca um pico de potência por alguns segundos. */
export function AnomalyDialog({ device, onClose }: ControlDialogProps) {
    const { notify } = usePanel()
    const { triggerAnomaly } = useNetworks()
    const [form, setForm] = useState({ multiplier: "3", seconds: "30" })
    const [invalid, setInvalid] = useState<{ multiplier?: string; seconds?: string }>({})
    const { error, send } = useSubmit(() => {
        notify(`${device.name}: anomalia em curso.`)
        onClose()
    })

    function submit(): void {
        const multiplier = rangeError(form.multiplier, "O multiplicador", 1.1, 10)
        const seconds = rangeError(form.seconds, "A duração", 5, 600)
        setInvalid({ ...(multiplier && { multiplier }), ...(seconds && { seconds }) })
        if (multiplier || seconds) return
        void send(() =>
            triggerAnomaly.mutateAsync({
                id: device.id,
                multiplier: Number(form.multiplier),
                durationSeconds: Number(form.seconds),
            }),
        )
    }

    const field = (name: "multiplier" | "seconds") => ({
        value: form[name],
        error: invalid[name],
        onChange: (value: string) => {
            setForm({ ...form, [name]: value })
            setInvalid({ ...invalid, [name]: "" })
        },
    })

    return (
        <Dialog
            title={`Provocar anomalia em ${device.name}`}
            submitLabel="Provocar anomalia"
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <div className="g2">
                <Field label="Multiplicador" type="number" step="0.1" {...field("multiplier")} />
                <Field label="Duração (s)" type="number" {...field("seconds")} />
            </div>
            <p className="dica">
                A potência sobe na hora, mesmo com a carga desligada. Se passar do limite, o
                LumiTrack dispara o alerta do medidor.
            </p>
        </Dialog>
    )
}
