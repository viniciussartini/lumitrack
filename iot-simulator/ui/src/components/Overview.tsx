import { Icon } from "@/components/ui/icons"
import { capitalize } from "@/lib/format"
import { hasLoad } from "@/lib/meter"
import { clockAt, DAY_NAMES, formatMinutes } from "@/lib/time"
import { usePanel } from "@/panel/context"

function CreateNetworkButton({ id }: { id: string }) {
    const { offline, open } = usePanel()
    return (
        <button
            type="button"
            className="btn pri"
            id={id}
            disabled={offline}
            onClick={() => open({ type: "network" })}
        >
            <Icon name="plus" />
            Criar rede
        </button>
    )
}

/** Totais do painel, o relógio do simulador e a legenda das faixas. */
export function Overview({ hasNetworks }: { hasNetworks: boolean }) {
    const { devices, now } = usePanel()
    const online = devices.filter((device) => device.poweredOn)
    const loaded = online.filter((device) => !device.aggregate && hasLoad(device)).length
    const clock = clockAt(now)

    return (
        <>
            <div className="abre">
                <div>
                    <h1>
                        {devices.length
                            ? `${online.length} de ${devices.length} medidores no ar, ${loaded} com carga`
                            : "Simulador sem medidores"}
                    </h1>
                    <p>
                        {`${capitalize(DAY_NAMES[clock.weekday]!)}, ${formatMinutes(clock.minutes)}, horário de Brasília. Os horários de cada carga são sorteados uma vez por dia.`}
                    </p>
                </div>
                <CreateNetworkButton id="nova-rede" />
            </div>
            {hasNetworks ? (
                <div className="legenda">
                    <span>
                        <i />
                        Carga já acionada hoje
                    </span>
                    <span>
                        <i className="v" />
                        Acionamento previsto
                    </span>
                    <span>
                        <i className="a" />
                        Agora
                    </span>
                </div>
            ) : (
                <div className="vazio">
                    <h2>Nenhuma rede criada</h2>
                    <p>
                        Uma rede agrupa medidores que usam o mesmo protocolo. Crie uma para
                        adicionar medidores e programar os horários.
                    </p>
                    <CreateNetworkButton id="rede-vazio" />
                </div>
            )}
        </>
    )
}
