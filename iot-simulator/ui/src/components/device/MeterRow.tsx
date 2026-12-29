import { useState } from "react"
import { DayStrip } from "@/components/device/DayStrip"
import { MeterDetails } from "@/components/device/MeterDetails"
import { Icon } from "@/components/ui/icons"
import { describeSpans, todaySpans } from "@/lib/day"
import { formatNumber, formatPower } from "@/lib/format"
import { meterStatus } from "@/lib/meter"
import { clockAt } from "@/lib/time"
import { usePanel } from "@/panel/context"
import type { VirtualDevice } from "@/types"

function Timeline({ device }: { device: VirtualDevice }) {
    const { now, devices } = usePanel()
    const { aggregate } = device

    if (aggregate) {
        const count = devices.filter((other) => aggregate.sourceIds.includes(other.id)).length
        const base = formatNumber(aggregate.baseLoadW)
        return <div className="dia txt">{`Soma de ${count} medidores mais ${base} W`}</div>
    }

    const spans = todaySpans(device, now)
    if (!spans) return <div className="dia txt">Sem os acionamentos de hoje</div>

    return (
        <DayStrip
            spans={spans}
            nowMinutes={clockAt(now).minutes}
            empty="Sem acionamentos hoje"
            label={
                spans.length
                    ? `Acionamentos de hoje: ${describeSpans(spans)}.`
                    : "Sem acionamentos hoje."
            }
        />
    )
}

/** Linha de um medidor, que abre para mostrar a amostra e as ações. */
export function MeterRow({ device }: { device: VirtualDevice }) {
    const { now } = usePanel()
    const [expanded, setExpanded] = useState(false)
    const status = meterStatus(device, now)
    const power = device.poweredOn ? formatPower(device.lastSample?.powerW ?? 0) : "sem leitura"

    return (
        <li className={device.poweredOn ? "linha" : "linha fora"}>
            <div className="nome">
                <h3>{device.name}</h3>
                <div className="end">{device.topic}</div>
            </div>
            <div className="estado">
                <span className={status.className}>
                    <Icon name={status.icon} filled={status.icon === "bolt"} />
                </span>
                <b>{status.text}</b>
            </div>
            <div className="pot">{power}</div>
            <div className="tira">
                <Timeline device={device} />
            </div>
            <button
                type="button"
                className="btn ico sut abrir"
                aria-expanded={expanded}
                aria-label={`Detalhes de ${device.name}`}
                onClick={() => setExpanded(!expanded)}
            >
                <Icon name="down" size={20} className="gira" />
            </button>
            {expanded && <MeterDetails device={device} />}
        </li>
    )
}
