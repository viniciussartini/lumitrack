import { Icon, type IconName } from "@/components/ui/icons"
import { useTheme, type Theme } from "@/hooks/useTheme"

const THEME_ICON: Record<Theme, IconName> = { claro: "sun", escuro: "moon", sistema: "system" }

interface HeaderProps {
    connected: boolean
    theme: ReturnType<typeof useTheme>
}

/** Marca, estado da conexão e troca de tema. */
export function Header({ connected, theme }: HeaderProps) {
    return (
        <header className="topo">
            <div className="wrap">
                <div className="marca">
                    <img src="/lumitrack-logo.svg" alt="" width="30" height="34" />
                    <div>
                        <strong>
                            Lumi<span className="track">Track</span>
                        </strong>
                        <span>Simulador IoT</span>
                    </div>
                </div>
                <div className="topo-acoes">
                    <span className={connected ? "conexao" : "conexao off"} role="status">
                        <i className="ponto" aria-hidden="true" />
                        <span>{connected ? "Conectado" : "Desconectado"}</span>
                    </span>
                    <button
                        type="button"
                        className="tema"
                        aria-label={`Tema atual: ${theme.theme}. Clique para alternar.`}
                        onClick={theme.nextTheme}
                    >
                        <Icon name={THEME_ICON[theme.theme]} size={20} />
                    </button>
                </div>
            </div>
        </header>
    )
}
