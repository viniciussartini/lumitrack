import { useState } from "react"
import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { Field } from "@/components/ui/Field"
import { useNetworks } from "@/hooks/useNetworks"
import { usePanel } from "@/panel/context"
import type { NetworkSnapshot } from "@/types"

interface NetworkDialogProps {
    network?: NetworkSnapshot | undefined
    networks: NetworkSnapshot[]
    onClose: () => void
}

function nameError(name: string, others: NetworkSnapshot[]): string | undefined {
    if (!name) return "Informe o nome da rede."
    const lower = name.toLowerCase()
    return others.some((other) => other.name.toLowerCase() === lower)
        ? "Já existe uma rede com este nome."
        : undefined
}

/** Cria uma rede ou muda o nome dela. */
export function NetworkDialog({ network, networks, onClose }: NetworkDialogProps) {
    const { brokerAddress, notify } = usePanel()
    const { createNetwork, renameNetwork } = useNetworks()
    const [name, setName] = useState(network?.name ?? "")
    const [invalid, setInvalid] = useState<string>()
    const { error, send } = useSubmit(() => {
        notify(network ? "Rede salva." : "Rede criada. Adicione o primeiro medidor.")
        onClose()
    })

    function submit(): void {
        const trimmed = name.trim()
        const problem = nameError(
            trimmed,
            networks.filter((other) => other.id !== network?.id),
        )
        setInvalid(problem)
        if (problem) return
        void send(() =>
            network
                ? renameNetwork.mutateAsync({ id: network.id, name: trimmed })
                : createNetwork.mutateAsync(trimmed),
        )
    }

    return (
        <Dialog
            title={network ? "Editar rede" : "Criar rede"}
            submitLabel={network ? "Salvar rede" : "Criar rede"}
            error={error}
            onClose={onClose}
            onSubmit={submit}
        >
            <Field
                label="Nome da rede"
                maxLength={60}
                value={name}
                error={invalid}
                onChange={(value) => {
                    setName(value)
                    setInvalid(undefined)
                }}
            />
            <fieldset>
                <legend>Protocolo</legend>
                <div className="op">
                    <label>
                        <input type="radio" name="protocolo" defaultChecked />
                        <span>
                            <strong>MQTT</strong>
                            <small>O medidor publica as leituras em um tópico.</small>
                        </span>
                    </label>
                </div>
            </fieldset>
            <p className="dica">
                Endereço para conexão: <code>{brokerAddress}</code>
            </p>
        </Dialog>
    )
}
