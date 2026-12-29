import { useState } from "react"
import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { Field } from "@/components/ui/Field"
import { useNetworks } from "@/hooks/useNetworks"
import { usePanel } from "@/panel/context"
import type { NetworkSnapshot, VirtualDevice } from "@/types"

interface SumDialogProps {
    device: VirtualDevice
    networks: NetworkSnapshot[]
    onClose: () => void
}

interface SourcesProps {
    candidates: VirtualDevice[]
    networks: NetworkSnapshot[]
    chosen: string[]
    onChange: (chosen: string[]) => void
}

function Sources({ candidates, networks, chosen, onChange }: SourcesProps) {
    const networkName = (id: string) => networks.find((network) => network.id === id)?.name ?? ""
    const toggle = (id: string) =>
        onChange(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])

    return (
        <fieldset className="checks">
            <legend>Medidores somados</legend>
            {candidates.map((other) => (
                <label key={other.id}>
                    <input
                        type="checkbox"
                        checked={chosen.includes(other.id)}
                        onChange={() => toggle(other.id)}
                    />
                    <span>{`${other.name}, ${networkName(other.networkId)}`}</span>
                </label>
            ))}
        </fieldset>
    )
}

/** Escolhe os medidores somados e a carga de base de um medidor de soma. */
export function SumDialog({ device, networks, onClose }: SumDialogProps) {
    const { devices, notify } = usePanel()
    const { setAggregate } = useNetworks()
    const [base, setBase] = useState(String(device.aggregate?.baseLoadW ?? 0))
    const [chosen, setChosen] = useState(device.aggregate?.sourceIds ?? [])
    const [invalid, setInvalid] = useState<string>()
    const { error, send } = useSubmit(() => {
        notify("Soma salva.")
        onClose()
    })
    const candidates = devices.filter((other) => other.id !== device.id && !other.aggregate)

    function submit(): void {
        const baseLoadW = Number(base)
        if (base.trim() === "" || !(baseLoadW >= 0 && baseLoadW <= 1_000_000)) {
            setInvalid("A carga de base vai de 0 a 1.000.000.")
            return
        }
        const sourceIds = chosen.filter((id) => candidates.some((other) => other.id === id))
        void send(() =>
            setAggregate.mutateAsync({ id: device.id, aggregate: { baseLoadW, sourceIds } }),
        )
    }

    return (
        <Dialog
            title={`Editar soma de ${device.name}`}
            submitLabel="Salvar soma"
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <p>
                Este medidor não tem programação própria. Ele soma os medidores escolhidos e uma
                carga de base.
            </p>
            <Field
                label="Carga de base (W)"
                type="number"
                min={0}
                hint="Consumo constante sem medidor próprio, como a geladeira."
                value={base}
                error={invalid}
                onChange={(value) => {
                    setBase(value)
                    setInvalid(undefined)
                }}
            />
            <Sources
                candidates={candidates}
                networks={networks}
                chosen={chosen}
                onChange={setChosen}
            />
        </Dialog>
    )
}
