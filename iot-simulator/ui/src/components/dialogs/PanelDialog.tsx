import { AnomalyDialog, LoadDialog } from "@/components/dialogs/ControlDialogs"
import { MeterDialog } from "@/components/dialogs/MeterDialog"
import { NetworkDialog } from "@/components/dialogs/NetworkDialog"
import { RemoveMeterDialog, RemoveNetworkDialog } from "@/components/dialogs/RemoveDialogs"
import { ScheduleDialog } from "@/components/dialogs/ScheduleDialog"
import { SumDialog } from "@/components/dialogs/SumDialog"
import { usePanel, type DialogRequest } from "@/panel/context"
import type { NetworkSnapshot } from "@/types"

interface PanelDialogProps {
    request: DialogRequest
    networks: NetworkSnapshot[]
    onClose: () => void
}

type DeviceRequest = Extract<DialogRequest, { deviceId: string }>

const DEVICE_DIALOGS = {
    schedule: ScheduleDialog,
    load: LoadDialog,
    anomaly: AnomalyDialog,
    "remove-meter": RemoveMeterDialog,
} as const

function DeviceDialog({ request, networks, onClose }: PanelDialogProps) {
    const { devices } = usePanel()
    const { type, deviceId } = request as DeviceRequest
    const device = devices.find((candidate) => candidate.id === deviceId)
    // O medidor recém-criado só aparece no próximo estado recebido.
    if (!device) return null

    if (type === "sum") return <SumDialog device={device} networks={networks} onClose={onClose} />
    const Component = DEVICE_DIALOGS[type]
    return <Component key={device.id} device={device} onClose={onClose} />
}

/** A janela pedida, sobre o medidor ou a rede a que se refere. */
export function PanelDialog(props: PanelDialogProps) {
    const { request, networks, onClose } = props
    const network = networks.find(
        (candidate) => "networkId" in request && candidate.id === request.networkId,
    )

    if (request.type === "network") {
        return <NetworkDialog network={network} networks={networks} onClose={onClose} />
    }
    if (request.type === "meter") {
        if (!network) return null
        const device = network.devices.find((candidate) => candidate.id === request.deviceId)
        return <MeterDialog network={network} device={device} onClose={onClose} />
    }
    if (request.type === "remove-network") {
        return network ? <RemoveNetworkDialog network={network} onClose={onClose} /> : null
    }
    return <DeviceDialog {...props} />
}
