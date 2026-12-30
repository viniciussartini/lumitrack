import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { api, onSessionLost } from "@/services/api"
import type { Session } from "@/types"

const SESSION_KEY = ["session"]
const RETRY_MS = 5_000

/**
 * @returns A sessão deste navegador, se houver, e como abri-la e encerrá-la.
 * `ended` indica que ela acabou sem o usuário pedir.
 */
export function useSession() {
    const queryClient = useQueryClient()
    const [ended, setEnded] = useState(false)
    const query = useQuery({
        queryKey: SESSION_KEY,
        queryFn: api.getSession,
        retry: false,
        staleTime: Infinity,
        // Sem resposta nenhuma ainda, insiste até o simulador voltar.
        refetchInterval: ({ state }) => (state.status === "error" ? RETRY_MS : false),
    })

    useEffect(
        () =>
            onSessionLost(() => {
                setEnded(true)
                queryClient.setQueryData(SESSION_KEY, null)
            }),
        [queryClient],
    )

    function replace(session: Session | null): void {
        setEnded(false)
        queryClient.setQueryData(SESSION_KEY, session)
    }

    return {
        loading: query.isPending,
        unreachable: query.isError,
        session: query.data ?? null,
        ended,
        login: async (token: string) => replace(await api.login(token)),
        logout: async () => {
            await api.logout()
            replace(null)
        },
    }
}
