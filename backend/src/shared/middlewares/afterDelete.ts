import type { RequestHandler } from "express"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"

/**
 * Chama `onDeleted` depois de cada `DELETE` bem-sucedido, já com a resposta
 * enviada. Vale para qualquer recurso: a exclusão em cascata atinge registros
 * que o módulo da rota não conhece.
 *
 * @param onDeleted - Aviso de que algo foi excluído, com o usuário autenticado
 * que pediu, e o caminho pedido; não deve lançar.
 * @returns O middleware.
 */
export function afterDelete(
    onDeleted: (userId: string | undefined, path: string) => void,
): RequestHandler {
    return (req, res, next) => {
        if (req.method === "DELETE") {
            res.on("finish", () => {
                const { user } = req as Partial<AuthenticatedRequest>
                if (res.statusCode < 300) onDeleted(user?.id, req.originalUrl)
            })
        }
        next()
    }
}
