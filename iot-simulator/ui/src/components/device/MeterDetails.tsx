import { nextActivation } from "@/lib/day"
import { formatNumber, formatPower, formatRemaining } from "@/lib/format"
import { deviceMonthlyKwh } from "@/lib/schedule"
import { useNetworks } from "@/hooks/useNetworks"
import { usePanel } from "@/panel/context"
import type { VirtualDevice } from "@/types"

function sampleRows(device: VirtualDevice): [string, string][] {
    const sample = device.lastSample
    if (!sample) return [["Última amostra", "Nenhuma ainda"]]
    return [
        ["Potência", formatPower(sample.powerW)],
        ["Tensão", `${formatNumber(sample.voltage, 1)} V`],
        ["Corrente", `${formatNumber(sample.current, 2)} A`],
        ["Fator de potência", formatNumber(sample.powerFactor, 2)],
    ]
}

function deadlineRows(device: VirtualDevice, now: number): [string, string][] {
    const rows: [string, string][] = []
    if (device.anomaly.active && device.anomaly.endsAt !== null) {
        rows.push(["Anomalia termina em", formatRemaining(device.anomaly.endsAt - now)])
    }
    if (device.manualUntil !== null && device.manualUntil > now) {
        rows.push(["Desliga em", formatRemaining(device.manualUntil - now)])
    }
    return rows
}

function Readings({ device }: { device: VirtualDevice }) {
    const { now, devices } = usePanel()
    const rows: [string, string][] = device.poweredOn
        ? [
              ...sampleRows(device),
              [
                  "Próximo acionamento",
                  device.aggregate ? "Acompanha os submedidores" : nextActivation(device, now),
              ],
              [
                  "Consumo estimado",
                  `${formatNumber(deviceMonthlyKwh(device, devices))} kWh por mês`,
              ],
              ...deadlineRows(device, now),
          ]
        : [["Situação", "Sem envio. O LumiTrack vê uma falha de comunicação."]]

    return (
        <dl>
            {rows.map(([term, value]) => (
                <div key={term} style={{ display: "contents" }}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    )
}

interface ActionProps {
    label: string
    danger?: boolean
    onClick: () => void
}

function Action({ label, danger, onClick }: ActionProps) {
    const { offline } = usePanel()
    return (
        <button
            type="button"
            className={danger ? "btn per" : "btn"}
            disabled={offline}
            onClick={onClick}
        >
            {label}
        </button>
    )
}

// Acionar e encerrar, para a carga e para a anomalia.
function TemporaryActions({ device }: { device: VirtualDevice }) {
    const { now, open, notify } = usePanel()
    const { deactivateLoad, clearAnomaly } = useNetworks()
    const { id: deviceId, manualUntil } = device
    const manual = manualUntil !== null && manualUntil > now

    function stopLoad(): void {
        deactivateLoad.mutate(deviceId, {
            onSuccess: () => notify("Acionamento manual encerrado."),
            onError: (error) => notify(error.message),
        })
    }

    function stopAnomaly(): void {
        clearAnomaly.mutate(deviceId, {
            onSuccess: () => notify("Anomalia encerrada."),
            onError: (error) => notify(error.message),
        })
    }

    return (
        <>
            {!device.aggregate &&
                (manual ? (
                    <Action label="Desligar carga" onClick={stopLoad} />
                ) : (
                    <Action
                        label="Acionar carga"
                        onClick={() => open({ type: "load", deviceId })}
                    />
                ))}
            {device.anomaly.active ? (
                <Action label="Encerrar anomalia" danger onClick={stopAnomaly} />
            ) : (
                <Action
                    label="Provocar anomalia"
                    onClick={() => open({ type: "anomaly", deviceId })}
                />
            )}
        </>
    )
}

/** Última amostra e ações de um medidor. */
export function MeterDetails({ device }: { device: VirtualDevice }) {
    const { open, notify } = usePanel()
    const { setPower } = useNetworks()
    const { id: deviceId, networkId } = device

    function togglePower(): void {
        const message = device.poweredOn
            ? `${device.name} está fora do ar.`
            : `${device.name} voltou ao ar.`
        setPower.mutate(
            { id: deviceId, on: !device.poweredOn },
            { onSuccess: () => notify(message), onError: (error) => notify(error.message) },
        )
    }

    return (
        <div className="det">
            <Readings device={device} />
            <div className="acoes">
                <TemporaryActions device={device} />
                {device.aggregate ? (
                    <Action label="Editar soma" onClick={() => open({ type: "sum", deviceId })} />
                ) : (
                    <Action
                        label="Programar horários"
                        onClick={() => open({ type: "schedule", deviceId })}
                    />
                )}
                <Action
                    label={device.poweredOn ? "Tirar do ar" : "Colocar no ar"}
                    onClick={togglePower}
                />
                <Action
                    label="Editar medidor"
                    onClick={() => open({ type: "meter", networkId, deviceId })}
                />
                <Action
                    label="Remover"
                    danger
                    onClick={() => open({ type: "remove-meter", deviceId })}
                />
            </div>
        </div>
    )
}
