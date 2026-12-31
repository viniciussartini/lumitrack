import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
    useRef,
    type RefObject,
} from "react"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { createAppStream, type AppStreamOptions, type ReadingPayload } from "@/lib/sse/appStream"
import { useAuth } from "@/contexts/AuthContext"
import { queryKeys } from "@/lib/queryClient"
import type { Notification } from "@/types/notification.types"

interface RealtimeConnectionContextValue {
    /**
     * Conexão SSE aberta agora? Consumido pelo badge "Dados ao vivo" do
     * Header — o badge só existe quando isto é `true`; nunca fica pintado
     * fixo, porque um badge "ao vivo" com o stream caído mente sobre a
     * frescura do dado.
     */
    isConnected: boolean
}

interface RealtimeReadingsContextValue {
    /** Última leitura elétrica recebida por medidor (`reading`, SSE). */
    readingsByMeterId: Record<string, ReadingPayload>
}

// Dois contextos, não um: `isConnected` muda raro (só em open/erro) e
// `readingsByMeterId` muda a ~1Hz por medidor. Num único contexto, todo
// consumidor de `isConnected` (ex.: `Header`) re-renderizaria na mesma
// frequência de quem lê as leituras — mesmo sem usar esse dado.
const RealtimeConnectionContext = createContext<RealtimeConnectionContextValue>({
    isConnected: false,
})

const RealtimeReadingsContext = createContext<RealtimeReadingsContextValue>({
    readingsByMeterId: {},
})

// Contexto à parte, com valor estável: quem pede detalhe não re-renderiza por isso.
const ReadingDetailContext = createContext<(meterId: string | undefined) => void>(() => {})

interface RealtimeProviderProps {
    children: ReactNode
}

interface StreamHandlerDeps {
    queryClient: QueryClient
    openPath: (path: string) => void
    setIsConnected: (value: boolean) => void
    /** Sobrevive à troca de detalhe: a reabertura também precisa buscar o que perdeu. */
    hasOpenedRef: RefObject<boolean>
    setReadingsByMeterId: (
        updater: (prev: Record<string, ReadingPayload>) => Record<string, ReadingPayload>,
    ) => void
}

/**
 * Handlers dos eventos SSE — extraído do corpo de `RealtimeProvider` só pra
 * manter a função do componente enxuta; a lógica de cada evento continua a
 * mesma.
 */
const buildStreamHandlers = ({
    queryClient,
    openPath,
    setIsConnected,
    hasOpenedRef,
    setReadingsByMeterId,
}: StreamHandlerDeps): AppStreamOptions => {
    // `alerts.all` é prefixo da chave dos disparos: uma invalidação cobre as duas.
    const refreshAlerts = (): void => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.alerts.all })
    }

    return {
        onOpen: () => {
            setIsConnected(true)
            // O stream não reenvia o que aconteceu enquanto esteve fora: a
            // reabertura busca de novo. Na primeira, as telas acabaram de buscar.
            if (hasOpenedRef.current) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.list() })
                refreshAlerts()
            }
            hasOpenedRef.current = true
        },

        onReading: (reading) => {
            setReadingsByMeterId((prev) => ({ ...prev, [reading.meterId]: reading }))
        },

        onAlertFiring: refreshAlerts,

        onNotification: (notification: Notification) => {
            const listKey = queryKeys.notifications.list()

            // Uma busca da lista em andamento começou antes deste evento e traz a
            // lista sem ele: se terminasse depois da escrita abaixo, sobrescreveria
            // o cache e a notificação sumiria do sino enquanto o toast ainda está
            // na tela. Cancelar a busca antes de escrever evita isso.
            const hadFetchInFlight = queryClient.isFetching({ queryKey: listKey }) > 0

            void queryClient.cancelQueries({ queryKey: listKey }).then(() => {
                queryClient.setQueryData<Notification[]>(listKey, (old = []) => [
                    notification,
                    ...old,
                ])

                // Cancelar devolve a query ao estado anterior à busca — numa
                // hidratação inicial, sem dado algum —, então a escrita acima deixa
                // só a notificação nova e as antigas sumiriam do sino pela sessão
                // inteira (a lista não é refeita ao focar a janela nem o sino
                // remonta). O servidor guarda a notificação antes de emitir o
                // evento, então uma busca iniciada agora já devolve a lista
                // completa. Sem busca em andamento a escrita direta basta e não
                // gasta uma requisição.
                if (hadFetchInFlight) {
                    void queryClient.invalidateQueries({ queryKey: listKey })
                }
            })

            toast.warning(notification.message, {
                duration: 10_000,
                action: {
                    label: "Ver",
                    onClick: () => openPath(notification.targetPath),
                },
            })
        },

        onError: (error) => {
            // Erros de SSE são esperados (rede instável, backend reinicia) — a
            // lib reconecta sozinha. Não vale a pena um toast ruidoso; só
            // logamos em dev.
            setIsConnected(false)
            if (import.meta.env.DEV) {
                console.warn("[RealtimeContext] SSE error:", error)
            }
        },
    }
}

/**
 * Mantém a conexão SSE única do app (`/api/iot/stream`) enquanto o usuário
 * está autenticado, e distribui os eventos:
 *
 *   - `reading`      → guardado em estado local por `meterId` (alta
 *     frequência, ~1/s por medidor — não faz sentido como React Query;
 *     `MeterSection`/`PropertyDetailsPage` leem daqui via `useRealtimeReadings()`).
 *   - `alert-firing` → invalida `alerts.all`, que inclui os disparos (o REST já
 *     resolve status/target; SSE só avisa "algo mudou, refaça a query").
 *   - `notification` → escreve direto no cache de `notifications.list`
 *     (evita esperar um refetch) e dispara toast com ação de navegação. Se
 *     havia uma busca da lista em andamento, cancela-a antes de escrever
 *     (a resposta antiga apagaria a escrita) e refaz a busca depois, para
 *     recuperar as notificações que o cancelamento descartou.
 *
 * `isConnected` reflete o estado real do transporte, não um evento
 * específico: fica `true` quando `onOpen` dispara (handshake SSE
 * concluído) e `false` em qualquer `onError` — a lib do `fetch-event-source`
 * reconecta sozinha em erros não-fatais, então "false" aqui já cobre tanto
 * a queda quanto a janela de retry, sem precisar de um estado à parte.
 *
 * Montado uma única vez no `AppShell`, acima do Header e do conteúdo —
 * tanto `NotificationDropdown`/`WarningBadge` quanto `MeterSection`
 * consultam este contexto ou o cache do TanStack que ele mantém.
 */
export const RealtimeProvider = ({ children }: RealtimeProviderProps) => {
    const { user, isAuthenticated } = useAuth()
    const queryClient = useQueryClient()
    const navigate = useNavigate()
    const [readingsByMeterId, setReadingsByMeterId] = useState<Record<string, ReadingPayload>>({})
    const [isConnected, setIsConnected] = useState(false)
    // A conexão depende de quem está logado, não do objeto `user`: atualizar o
    // perfil não pode derrubar e reabrir o stream.
    const userId = user?.id
    const [detailMeterId, setDetailMeterId] = useState<string | undefined>(undefined)
    const hasOpenedRef = useRef(false)
    // O `navigate` muda a cada troca de página, e o stream só precisa do atual
    // quando alguém clica num aviso.
    const navigateRef = useRef(navigate)
    useEffect(() => {
        navigateRef.current = navigate
    }, [navigate])

    // O que foi recebido pertence à sessão, não à conexão: reabrir o stream para
    // trocar o detalhe mantém as leituras e o indicador de conexão.
    useEffect(
        () => () => {
            hasOpenedRef.current = false
            setReadingsByMeterId({})
            setIsConnected(false)
        },
        [userId, isAuthenticated],
    )

    useEffect(() => {
        if (!isAuthenticated || !userId) return

        return createAppStream({
            ...buildStreamHandlers({
                queryClient,
                openPath: (path) => void navigateRef.current(path),
                setIsConnected,
                hasOpenedRef,
                setReadingsByMeterId,
            }),
            detailMeterId,
        })
    }, [userId, isAuthenticated, queryClient, detailMeterId])

    // Memoização explícita, não deixada por conta do React Compiler: os dois
    // objetos de `value` são recriados a cada render de `RealtimeProvider`
    // (disparado por QUALQUER um dos dois estados mudando) — sem isso, o
    // contexto de conexão continuaria recriando seu `value` toda vez que uma
    // leitura chegasse, e a separação em dois contextos não isolaria nada.
    const connectionValue = useMemo(() => ({ isConnected }), [isConnected])
    const readingsValue = useMemo(() => ({ readingsByMeterId }), [readingsByMeterId])

    return (
        <RealtimeConnectionContext.Provider value={connectionValue}>
            <RealtimeReadingsContext.Provider value={readingsValue}>
                <ReadingDetailContext.Provider value={setDetailMeterId}>
                    {children}
                </ReadingDetailContext.Provider>
            </RealtimeReadingsContext.Provider>
        </RealtimeConnectionContext.Provider>
    )
}

export const useRealtimeConnection = (): RealtimeConnectionContextValue =>
    useContext(RealtimeConnectionContext)

export const useRealtimeReadings = (): RealtimeReadingsContextValue =>
    useContext(RealtimeReadingsContext)

/**
 * Pede que o stream traga todas as grandezas de um medidor enquanto o
 * componente estiver montado. Um medidor por vez.
 *
 * @param meterId - Medidor exibido; `undefined` enquanto não se sabe qual é.
 */
export const useReadingDetail = (meterId: string | undefined): void => {
    const setDetailMeterId = useContext(ReadingDetailContext)

    useEffect(() => {
        if (!meterId) return
        setDetailMeterId(meterId)
        return () => setDetailMeterId(undefined)
    }, [meterId, setDetailMeterId])
}
