import { useSession } from "@/hooks/useSession"
import { Access } from "@/pages/Access"
import { Dashboard } from "@/pages/Dashboard"

function accessNotice(unreachable: boolean, ended: boolean): string {
    if (unreachable) return "Sem conexão com o simulador. Tentando de novo."
    return ended ? "Sua sessão terminou. O simulador continuou funcionando." : ""
}

export default function App() {
    const { loading, unreachable, session, ended, login, logout } = useSession()

    if (loading) return null
    if (!session) return <Access notice={accessNotice(unreachable, ended)} onLogin={login} />
    return <Dashboard sessionEndsAt={session.expiresAt} onLogout={logout} />
}
