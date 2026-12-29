import { createContext, useContext } from "react"
import type { VirtualDevice } from "@/types"

/** A janela aberta no painel. */
export type DialogRequest =
    | { type: "network"; networkId?: string }
    | { type: "meter"; networkId: string; deviceId?: string }
    | { type: "schedule" | "sum" | "load" | "anomaly" | "remove-meter"; deviceId: string }
    | { type: "remove-network"; networkId: string }

export interface Panel {
    now: number
    /** Sem conexão, os dados estão desatualizados e nada pode ser alterado. */
    offline: boolean
    brokerAddress: string
    devices: VirtualDevice[]
    open: (dialog: DialogRequest) => void
    notify: (message: string) => void
}

export const PanelContext = createContext<Panel | null>(null)

/** @returns O estado compartilhado do painel. */
export function usePanel(): Panel {
    const panel = useContext(PanelContext)
    if (!panel) throw new Error("usePanel fora do PanelContext")
    return panel
}
