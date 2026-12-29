import type {
    Aggregate,
    BrokerInfo,
    DeviceParams,
    NetworkSnapshot,
    Schedule,
    Session,
    VirtualDevice,
} from "@/types"

/** Recusa do simulador, com o código HTTP. */
export class ApiError extends Error {
    readonly status: number

    /**
     * @param message Motivo dado pelo simulador.
     * @param status Código HTTP da resposta.
     */
    constructor(message: string, status: number) {
        super(message)
        this.status = status
    }
}

const sessionListeners = new Set<() => void>()

/**
 * @param listener Chamado quando o simulador não reconhece mais a sessão.
 * @returns Função que cancela a inscrição.
 */
export function onSessionLost(listener: () => void): () => void {
    sessionListeners.add(listener)
    return () => sessionListeners.delete(listener)
}

/** Avisa os inscritos de que a sessão deixou de valer. */
export function reportSessionLost(): void {
    for (const listener of sessionListeners) listener()
}

// Cliente REST da API de controle do simulador. A credencial é o cookie de
// sessão, que o navegador anexa sozinho e o script não lê.
async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(init?.headers as Record<string, string> | undefined),
    }

    const res = await fetch(`/api${path}`, { ...init, headers })

    if (!res.ok) {
        // Nas rotas da própria sessão, o 401 é resposta, não sessão perdida.
        if (res.status === 401 && path !== "/session") reportSessionLost()
        const body = await res.json().catch(() => null)
        throw new ApiError(body?.message ?? `Falha na requisição (${res.status})`, res.status)
    }

    if (res.status === 204) return undefined as T

    return res.json() as Promise<T>
}

/**
 * @returns A sessão deste navegador, ou `null` sem uma.
 */
async function getSession(): Promise<Session | null> {
    try {
        return await request<Session>("/session")
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
    }
}

/** Chamadas à API de controle do simulador. */
export const api = {
    getSession,
    login: (token: string) =>
        request<Session>("/session", { method: "POST", body: JSON.stringify({ token }) }),
    logout: () => request<void>("/session", { method: "DELETE" }),

    getBrokerInfo: () => request<BrokerInfo>("/broker/info"),

    listNetworks: () => request<NetworkSnapshot[]>("/networks"),
    createNetwork: (name: string) =>
        request<NetworkSnapshot>("/networks", { method: "POST", body: JSON.stringify({ name }) }),
    renameNetwork: (id: string, name: string) =>
        request<NetworkSnapshot>(`/networks/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ name }),
        }),
    deleteNetwork: (id: string) => request<void>(`/networks/${id}`, { method: "DELETE" }),

    createDevice: (
        networkId: string,
        input: { name: string; topic: string; params?: Partial<DeviceParams> },
    ) =>
        request<VirtualDevice>(`/networks/${networkId}/devices`, {
            method: "POST",
            body: JSON.stringify(input),
        }),
    updateDevice: (
        id: string,
        patch: { name?: string; topic?: string; params?: Partial<DeviceParams> },
    ) => request<VirtualDevice>(`/devices/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    deleteDevice: (id: string) => request<void>(`/devices/${id}`, { method: "DELETE" }),

    setPower: (id: string, on: boolean) =>
        request<VirtualDevice>(`/devices/${id}/power`, {
            method: "POST",
            body: JSON.stringify({ on }),
        }),

    triggerAnomaly: (id: string, multiplier: number, durationSeconds: number) =>
        request<VirtualDevice>(`/devices/${id}/anomaly`, {
            method: "POST",
            body: JSON.stringify({ multiplier, durationSeconds }),
        }),
    clearAnomaly: (id: string) =>
        request<VirtualDevice>(`/devices/${id}/anomaly`, { method: "DELETE" }),

    setSchedule: (id: string, schedule: Schedule) =>
        request<VirtualDevice>(`/devices/${id}/schedule`, {
            method: "PUT",
            body: JSON.stringify(schedule),
        }),
    activateLoad: (id: string, durationMinutes: number) =>
        request<VirtualDevice>(`/devices/${id}/load`, {
            method: "POST",
            body: JSON.stringify({ durationMinutes }),
        }),
    deactivateLoad: (id: string) =>
        request<VirtualDevice>(`/devices/${id}/load`, { method: "DELETE" }),
    setAggregate: (id: string, aggregate: Aggregate) =>
        request<VirtualDevice>(`/devices/${id}/aggregate`, {
            method: "PUT",
            body: JSON.stringify(aggregate),
        }),
}
