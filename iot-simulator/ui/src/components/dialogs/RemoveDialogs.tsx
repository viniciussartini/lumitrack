import { useSubmit } from "@/components/dialogs/useSubmit"
import { Dialog } from "@/components/ui/Dialog"
import { useNetworks } from "@/hooks/useNetworks"
import { usePanel } from "@/panel/context"
import type { NetworkSnapshot, VirtualDevice } from "@/types"

const KEPT = "As leituras já gravadas no LumiTrack continuam lá."

/** Confirma a remoção de um medidor. */
export function RemoveMeterDialog({
    device,
    onClose,
}: {
    device: VirtualDevice
    onClose: () => void
}) {
    const { notify } = usePanel()
    const { deleteDevice } = useNetworks()
    const { error, send } = useSubmit(() => {
        notify("Medidor removido.")
        onClose()
    })

    return (
        <Dialog
            title={`Remover ${device.name}?`}
            submitLabel="Remover medidor"
            danger
            error={error}
            onClose={onClose}
            onSubmit={() => void send(() => deleteDevice.mutateAsync(device.id))}
        >
            <p>{`O medidor para de enviar leituras, e a programação dele é apagada. ${KEPT}`}</p>
        </Dialog>
    )
}

function lossText(count: number): string {
    if (!count) return "A rede não tem medidores."
    const lost =
        count === 1
            ? "O medidor desta rede e a programação dele serão apagados"
            : `Os ${count} medidores desta rede e as programações deles serão apagados`
    return `${lost}. ${KEPT}`
}

/** Confirma a remoção de uma rede e dos medidores dela. */
export function RemoveNetworkDialog({
    network,
    onClose,
}: {
    network: NetworkSnapshot
    onClose: () => void
}) {
    const { notify } = usePanel()
    const { deleteNetwork } = useNetworks()
    const { error, send } = useSubmit(() => {
        notify("Rede removida.")
        onClose()
    })

    return (
        <Dialog
            title={`Remover ${network.name}?`}
            submitLabel="Remover rede"
            danger
            error={error}
            onClose={onClose}
            onSubmit={() => void send(() => deleteNetwork.mutateAsync(network.id))}
        >
            <p>{lossText(network.devices.length)}</p>
        </Dialog>
    )
}
