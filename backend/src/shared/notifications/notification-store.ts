import { randomUUID } from "crypto"
import type { TargetType } from "@/generated/prisma/client.js"

// Notificação efêmera — vive só na memória do processo (requisito
// explícito: sobrevive a reload de página, não a restart do servidor).
export type NotificationSourceType = "ALERT" | "DEMAND_ALERT" | "GOAL"

export type Notification = {
    id: string
    /** Id do alerta, do alerta de demanda ou da meta, conforme `sourceType`. */
    sourceId: string
    sourceType: NotificationSourceType
    alertName: string
    /** Nulo quando a origem não é um medidor (ex.: alerta de meta, que é da propriedade). */
    meterId: string | null
    targetType: TargetType
    targetPath: string // rota do frontend pronta para navegar (details page do alvo)
    message: string
    createdAt: Date
}

export type NewNotification = Omit<Notification, "id" | "createdAt">

// Cap por usuário — FIFO: ao ultrapassar, a notificação mais ANTIGA é
// descartada (não a que acabou de chegar).
const MAX_NOTIFICATIONS_PER_USER = 100

/**
 * Notificações do sino, em memória e por usuário, com teto por usuário. Reiniciar o
 * processo as descarta.
 */
export class NotificationStore {
    private readonly byUser = new Map<string, Notification[]>()

    /**
     * Notificação mais recente sempre no início da lista.
     *
     * @param userId - Dono da notificação.
     * @param input - Conteúdo.
     * @returns A notificação criada.
     */
    add(userId: string, input: NewNotification): Notification {
        const notification: Notification = {
            id: randomUUID(),
            createdAt: new Date(),
            ...input,
        }

        const list = this.byUser.get(userId) ?? []
        list.unshift(notification)

        if (list.length > MAX_NOTIFICATIONS_PER_USER) {
            list.length = MAX_NOTIFICATIONS_PER_USER
        }

        this.byUser.set(userId, list)
        return notification
    }

    /**
     * Lista as notificações pendentes.
     *
     * @param userId - Dono.
     * @returns Da mais recente para a mais antiga.
     */
    findAllByUser(userId: string): Notification[] {
        return this.byUser.get(userId) ?? []
    }

    /**
     * "Lida" = excluída — não há estado read/unread. Retorna false se a notificação não
     * existe (já removida, ou nunca existiu).
     *
     * @param userId - Dono.
     * @param notificationId - Notificação lida.
     * @returns Se havia o que remover.
     */
    remove(userId: string, notificationId: string): boolean {
        const list = this.byUser.get(userId)
        if (!list) return false

        const index = list.findIndex((n) => n.id === notificationId)
        if (index === -1) return false

        list.splice(index, 1)
        if (list.length === 0) this.byUser.delete(userId)
        return true
    }

    /**
     * Descarta tudo o que o usuário tem pendente.
     *
     * @param userId - Dono.
     */
    removeAll(userId: string): void {
        this.byUser.delete(userId)
    }
}
