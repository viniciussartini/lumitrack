import { api } from "@/services/api"
import type { DeleteAccountInput, UpdateUserInput, User } from "@/types/auth.types"

interface ApiEnvelope<T> {
    status: "success"
    data: T
}

/**
 * Camada de acesso a `PUT`/`DELETE /api/users/:id` — usadas pela edição
 * (ProfilePage) e exclusão de conta (ProfilePage). A leitura do
 * usuário logado não passa por aqui: o `AuthContext` já a resolve via
 * `authService.getCurrentUser` (`/auth/me`).
 */
export const userService = {
    update: async (id: string, input: UpdateUserInput): Promise<User> => {
        const { data } = await api.put<ApiEnvelope<User>>(`/users/${id}`, input)
        return data.data
    },
    remove: async (id: string, proof: DeleteAccountInput): Promise<void> => {
        await api.delete(`/users/${id}`, { data: proof })
    },
}
