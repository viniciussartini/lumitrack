import type { RequestHandler } from "express"

/**
 * Chama `onDeleted` depois de cada `DELETE` bem-sucedido, já com a resposta
 * enviada. Vale para qualquer recurso: a exclusão em cascata atinge registros
 * que o módulo da rota não conhece.
 *
 * @param onDeleted - Aviso de que algo foi excluído; não deve lançar.
 * @returns O middleware.
 */
export function afterDelete(onDeleted: () => void): RequestHandler {
    return (req, res, next) => {
        if (req.method === "DELETE") {
            res.on("finish", () => {
                if (res.statusCode < 300) onDeleted()
            })
        }
        next()
    }
}
