import { formatNumber } from "@/lib/format"
import type { IconName } from "@/components/ui/icons"
import type { VirtualDevice } from "@/types"

export interface MeterStatus {
    className: "e-on" | "e-off" | "e-an" | "e-fora"
    icon: IconName
    text: string
}

/**
 * @param device Medidor no ar.
 * @returns `true` se a última amostra informa consumo.
 */
export function hasLoad(device: VirtualDevice): boolean {
    return (device.lastSample?.powerW ?? 0) > 0
}

/**
 * @param device Medidor.
 * @param now Instante atual.
 * @returns O estado a mostrar na linha, sempre com ícone e texto.
 */
export function meterStatus(device: VirtualDevice, now: number): MeterStatus {
    if (!device.poweredOn) return { className: "e-fora", icon: "offline", text: "Fora do ar" }
    if (device.anomaly.active) {
        const factor = formatNumber(device.anomaly.multiplier, 1)
        return { className: "e-an", icon: "warning", text: `Anomalia, ${factor}×` }
    }
    if (device.aggregate) return { className: "e-on", icon: "bolt", text: "Somando" }
    if (!hasLoad(device)) return { className: "e-off", icon: "idle", text: "Carga desligada" }

    const manual = device.manualUntil !== null && device.manualUntil > now
    return { className: "e-on", icon: "bolt", text: manual ? "Ligada à mão" : "Carga ligada" }
}
