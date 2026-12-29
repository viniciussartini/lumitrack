import { useState } from "react"
import { toMeterForm, toMeterInput, validateMeter, type MeterForm } from "./meterForm"
import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { Field } from "@/components/ui/Field"
import { useNetworks } from "@/hooks/useNetworks"
import type { FieldErrors } from "@/lib/schedule"
import { usePanel } from "@/panel/context"
import type { NetworkSnapshot, VirtualDevice } from "@/types"

interface MeterDialogProps {
    network: NetworkSnapshot
    device?: VirtualDevice | undefined
    onClose: () => void
}

// Adicionar já coloca o medidor no ar, com a carga desligada, e segue para a
// programação.
function useSaveMeter({ network, device, onClose }: MeterDialogProps) {
    const { open, notify } = usePanel()
    const { createDevice, updateDevice, setPower, setSchedule } = useNetworks()

    async function add(input: ReturnType<typeof toMeterInput>): Promise<void> {
        const created = await createDevice.mutateAsync({ networkId: network.id, ...input })
        await setSchedule.mutateAsync({
            id: created.id,
            schedule: { mode: "scheduled", rules: [] },
        })
        await setPower.mutateAsync({ id: created.id, on: true })
        notify("Medidor adicionado.")
        open({ type: "schedule", deviceId: created.id })
    }

    return useSubmitting(async (form) => {
        const input = toMeterInput(form)
        if (!device) return add(input)

        // Quem soma não tem potência própria.
        if (device.aggregate) delete input.params.nominalPowerW
        await updateDevice.mutateAsync({ id: device.id, patch: input })
        notify("Medidor salvo.")
        onClose()
    })
}

function useSubmitting(save: (form: MeterForm) => Promise<void>) {
    const { error, send } = useSubmit(() => {})
    return { error, save: (form: MeterForm) => void send(() => save(form)) }
}

type FieldProps = (name: keyof MeterForm) => {
    value: string
    error: string | undefined
    onChange: (value: string) => void
}

function Electrical({ field, ownLoad }: { field: FieldProps; ownLoad: boolean }) {
    return (
        <fieldset>
            <legend>Parâmetros elétricos</legend>
            <div className="g2">
                <Field label="Tensão (V)" type="number" {...field("nominalVoltage")} />
                {ownLoad && (
                    <Field label="Potência (W)" type="number" {...field("nominalPowerW")} />
                )}
                <Field
                    label="Fator de potência"
                    type="number"
                    step="0.01"
                    {...field("powerFactorBase")}
                />
                <Field
                    label="Variação (%)"
                    type="number"
                    step="0.5"
                    {...field("noiseAmplitudePercent")}
                />
            </div>
        </fieldset>
    )
}

/** Adiciona ou edita um medidor. */
export function MeterDialog(props: MeterDialogProps) {
    const { network, device, onClose } = props
    const { devices } = usePanel()
    const [form, setForm] = useState(() => toMeterForm(device))
    const [errors, setErrors] = useState<FieldErrors>({})
    const { error, save } = useSaveMeter(props)

    const field = (name: keyof MeterForm) => ({
        value: form[name],
        error: errors[name],
        onChange: (value: string) => {
            setForm({ ...form, [name]: value })
            setErrors({ ...errors, [name]: "" })
        },
    })

    function submit(): void {
        const others = devices.filter((other) => other.id !== device?.id)
        const found = validateMeter(form, others)
        setErrors(found)
        if (!Object.keys(found).length) save(form)
    }

    return (
        <Dialog
            title={device ? "Editar medidor" : "Adicionar medidor"}
            submitLabel={device ? "Salvar medidor" : "Adicionar medidor"}
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <p className="dica">{`Rede ${network.name}, MQTT`}</p>
            <Field label="Nome do medidor" maxLength={60} {...field("name")} />
            <Field
                label="Tópico"
                hint="Exemplo: lumitrack/demo/residencial/sala. Use o mesmo tópico no LumiTrack."
                {...field("topic")}
            />
            <Electrical field={field} ownLoad={!device?.aggregate} />
            {!device && (
                <p className="dica">
                    O medidor começa no ar e com a carga desligada. A programação de horários abre
                    em seguida.
                </p>
            )}
        </Dialog>
    )
}
