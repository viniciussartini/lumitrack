import { useId } from "react"
import { MeterRow } from "@/components/device/MeterRow"
import { Icon } from "@/components/ui/icons"
import { usePanel } from "@/panel/context"
import type { NetworkSnapshot } from "@/types"

function Actions({ networkId }: { networkId: string }) {
    const { offline, open } = usePanel()
    return (
        <div className="rede-acoes">
            <button
                type="button"
                className="btn"
                disabled={offline}
                onClick={() => open({ type: "meter", networkId })}
            >
                <Icon name="plus" />
                Adicionar medidor
            </button>
            <button
                type="button"
                className="btn"
                disabled={offline}
                onClick={() => open({ type: "network", networkId })}
            >
                Editar rede
            </button>
            <button
                type="button"
                className="btn per"
                disabled={offline}
                onClick={() => open({ type: "remove-network", networkId })}
            >
                Remover rede
            </button>
        </div>
    )
}

function Columns() {
    return (
        <div className="linha cab" aria-hidden="true">
            <span>Medidor</span>
            <span>Estado</span>
            <span style={{ textAlign: "right" }}>Potência</span>
            <div className="horas">
                {[0, 6, 12, 18, 24].map((hour) => (
                    <span key={hour} style={{ left: `${(hour * 100) / 24}%` }}>
                        {hour}h
                    </span>
                ))}
            </div>
            <span />
        </div>
    )
}

/** Uma rede e os medidores dela. */
export function NetworkSection({ network }: { network: NetworkSnapshot }) {
    const { brokerAddress } = usePanel()
    const titleId = useId()
    const online = network.devices.filter((device) => device.poweredOn).length

    return (
        <section className="rede" aria-labelledby={titleId}>
            <i />
            <i />
            <i />
            <i />
            <div className="rede-topo">
                <div>
                    <h2 id={titleId}>{network.name}</h2>
                    <div className="rede-info">
                        <span className="proto">MQTT</span>
                        <span>
                            <code>{brokerAddress}</code>
                        </span>
                        <span>{`${online} de ${network.devices.length} no ar`}</span>
                    </div>
                </div>
                <Actions networkId={network.id} />
            </div>
            {network.devices.length ? (
                <>
                    <Columns />
                    <ul>
                        {network.devices.map((device) => (
                            <MeterRow key={device.id} device={device} />
                        ))}
                    </ul>
                </>
            ) : (
                <p className="linha vz">
                    Esta rede ainda não tem medidores. Adicione o primeiro para começar a enviar
                    leituras.
                </p>
            )}
        </section>
    )
}
