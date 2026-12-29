import { useState } from "react"
import { PanelDialog } from "@/components/dialogs/PanelDialog"
import { Header } from "@/components/Header"
import { NetworkSection } from "@/components/network/NetworkSection"
import { Overview } from "@/components/Overview"
import { SessionFooter } from "@/components/SessionFooter"
import { Icon } from "@/components/ui/icons"
import { useBrokerInfo } from "@/hooks/useBrokerInfo"
import { useLiveStatus } from "@/hooks/useLiveStatus"
import { useNow } from "@/hooks/useNow"
import { useTheme } from "@/hooks/useTheme"
import { useToast } from "@/hooks/useToast"
import { clockAt, formatMinutes } from "@/lib/time"
import { PanelContext, type DialogRequest, type Panel } from "@/panel/context"

function StaleWarning({ receivedAt }: { receivedAt: number | null }) {
    return (
        <div className="aviso" role="alert">
            <div className="wrap">
                <Icon name="warning" />
                <p>
                    <strong>Sem conexão com o simulador.</strong>{" "}
                    <span>
                        {receivedAt
                            ? `Os dados abaixo são das ${formatMinutes(clockAt(receivedAt).minutes)} e podem estar desatualizados. `
                            : ""}
                        Tentando reconectar.
                    </span>
                </p>
            </div>
        </div>
    )
}

interface DashboardProps {
    /** Instante em que a sessão vence. */
    sessionEndsAt: number
    onLogout: () => Promise<void>
}

export function Dashboard({ sessionEndsAt, onLogout }: DashboardProps) {
    const { data: broker } = useBrokerInfo()
    const { networks, connected, connecting, receivedAt } = useLiveStatus()
    const theme = useTheme()
    const { message, notify } = useToast()
    const [dialog, setDialog] = useState<DialogRequest | null>(null)
    const now = useNow(connected ? null : receivedAt)

    const panel: Panel = {
        now,
        offline: !connected,
        brokerAddress: broker ? `${broker.host}:${broker.port}` : "",
        devices: networks.flatMap((network) => network.devices),
        open: setDialog,
        notify,
    }

    async function logout(): Promise<void> {
        try {
            await onLogout()
        } catch {
            notify("Não foi possível encerrar a sessão.")
        }
    }

    return (
        <PanelContext.Provider value={panel}>
            <div className="sim" data-tema={theme.theme}>
                <div inert={dialog !== null}>
                    <a className="pular" href="#conteudo">
                        Ir para as redes
                    </a>
                    <Header connected={connecting ? undefined : connected} theme={theme} />
                    {!connected && !connecting && <StaleWarning receivedAt={receivedAt} />}
                    <main id="conteudo" className="wrap" tabIndex={-1}>
                        {connecting ? (
                            <p role="status">Carregando as redes…</p>
                        ) : (
                            <Overview hasNetworks={networks.length > 0} />
                        )}
                        {networks.map((network) => (
                            <NetworkSection key={network.id} network={network} />
                        ))}
                        <SessionFooter endsAt={sessionEndsAt} onLogout={() => void logout()} />
                    </main>
                </div>
                {dialog && (
                    <PanelDialog
                        request={dialog}
                        networks={networks}
                        onClose={() => setDialog(null)}
                    />
                )}
                <div role="status">{message && <div className="toast">{message}</div>}</div>
            </div>
        </PanelContext.Provider>
    )
}
