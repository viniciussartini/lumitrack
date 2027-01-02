import axios, { AxiosError } from "axios"
import { getCsrfToken, getRefreshCsrfToken } from "@/lib/csrf"
import { authState } from "@/lib/authState"

// Métodos mutáveis precisam do header CSRF quando autenticados via cookie
// httpOnly (double-submit cookie pattern — ver backend/shared/security/csrf.ts).
const MUTABLE_METHODS = new Set(["post", "put", "patch", "delete"])

export const api = axios.create({
    baseURL: "/api",
    headers: {
        "Content-Type": "application/json",
    },
    // Necessário para o browser enviar/receber o cookie de sessão httpOnly.
    withCredentials: true,
})

api.interceptors.request.use((config) => {
    if (config.method && MUTABLE_METHODS.has(config.method)) {
        const csrfToken = getCsrfToken()
        if (csrfToken) {
            config.headers["X-CSRF-Token"] = csrfToken
        }
    }
    return config
})

// Promise em voo compartilhada — N chamadas concorrentes a ensureFreshSession
// (o interceptor abaixo e o timer proativo de sessionRefresh.ts) aguardam o
// mesmo POST /auth/refresh em vez de disparar N.
let refreshPromise: Promise<void> | null = null

/**
 * Renova a sessão WEB via refresh token httpOnly, deduplicando chamadas
 * concorrentes. Não retorna dados — o backend sobrescreve os cookies de
 * sessão. O header CSRF de refresh é injetado manualmente (o interceptor
 * de request acima usa o CSRF de sessão, que pode estar expirado agora).
 *
 * Vive em api.ts (não em sessionRefresh.ts/auth.service.ts) porque o
 * interceptor de 401 abaixo precisa chamá-la — um import de volta para
 * sessionRefresh.ts criaria um ciclo (dependency-cruiser no-circular,
 * 03-arquitetura.md), já que sessionRefresh.ts depende de auth.service.ts,
 * que depende deste módulo.
 *
 * @returns Nada — sinaliza sucesso pela resolução da promise.
 */
export async function ensureFreshSession(): Promise<void> {
    if (refreshPromise) return refreshPromise

    refreshPromise = api
        .post(
            "/auth/refresh",
            {},
            { headers: { "x-refresh-csrf-token": getRefreshCsrfToken() ?? "" } },
        )
        .then(() => undefined)
        .finally(() => {
            refreshPromise = null
        })

    return refreshPromise
}

/**
 * Response interceptor
 * Heurística para distinguir "sessão expirada" de "login falhou":
 *   - 401 COM sessão ativa (authState) → tenta renovar via refresh token;
 *     se conseguir, reemite a requisição original (uma única vez);
 *     se falhar, limpa o estado e dispara `lumitrack:unauthorized`.
 *   - 401 SEM sessão ativa             → credenciais erradas (propaga o erro).
 *
 * `authState` é sincronizado pelo AuthContext a cada mudança de `user` —
 * não há token legível em JS (cookie httpOnly) para basear essa decisão.
 */
api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const config = error.config

        if (
            error.response?.status === 401 &&
            authState.getHasSession() &&
            config &&
            !config.url?.includes("/auth/refresh") &&
            !(config as typeof config & { _isRetry?: boolean })._isRetry
        ) {
            try {
                await ensureFreshSession()
                ;(config as typeof config & { _isRetry?: boolean })._isRetry = true
                return api.request(config)
            } catch {
                authState.setHasSession(false)
                window.dispatchEvent(new CustomEvent("lumitrack:unauthorized"))
            }
        } else if (error.response?.status === 401 && authState.getHasSession()) {
            authState.setHasSession(false)
            window.dispatchEvent(new CustomEvent("lumitrack:unauthorized"))
        }

        // As telas exibem `error.message`, que o axios preenche em inglês.
        error.message = readableMessage(error)
        return Promise.reject(error)
    },
)

const SERVER_ERROR_MESSAGE = "Ocorreu um erro no servidor. Tente novamente em instantes."
const NETWORK_ERROR_MESSAGE =
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."

/**
 * A mensagem do backend; sem ela, um texto que diz se houve ou não resposta.
 *
 * @param error Erro de uma chamada à API.
 * @returns Mensagem em português.
 */
function readableMessage(error: AxiosError): string {
    const data: unknown = error.response?.data
    if (typeof data === "object" && data !== null && "message" in data) {
        const message = (data as { message: unknown }).message
        if (typeof message === "string" && message.length > 0) return message
    }
    return error.response ? SERVER_ERROR_MESSAGE : NETWORK_ERROR_MESSAGE
}

/**
 * Extrai uma mensagem de erro apresentável ao usuário: a do backend quando
 * vem de uma chamada à API, a do próprio erro nos demais casos, e por fim um
 * texto genérico.
 *
 * @param error Erro capturado (tipicamente de uma chamada `api.*`).
 * @returns Mensagem pronta para exibir.
 */
export const extractErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error)) return readableMessage(error)
    if (error instanceof Error && error.message) return error.message
    return "Erro inesperado. Tente novamente."
}
