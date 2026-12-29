import type { NextFunction, Request, Response } from "express"
import { z, ZodError } from "zod"
import {
    ForbiddenError,
    NotFoundError,
    TooManyRequestsError,
    UnauthorizedError,
    UnprocessableError,
} from "@/shared/errors.js"
import { logger } from "@/shared/logger.js"

const STATUS_BY_ERROR = [
    [UnauthorizedError, 401],
    [ForbiddenError, 403],
    [NotFoundError, 404],
    [UnprocessableError, 422],
    [TooManyRequestsError, 429],
] as const

// O erro do leitor de corpo carrega o texto recebido, que pode conter o token:
// responde sem registrar.
function bodyErrorStatus(err: unknown): number | undefined {
    if (!(err instanceof Error) || !("type" in err) || !("status" in err)) return undefined
    const { status } = err
    return typeof status === "number" && status < 500 ? status : undefined
}

/** Converte os erros das rotas em resposta, sem expor detalhe interno. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof ZodError) {
        res.status(422).json({
            status: "error",
            message: "Dados inválidos",
            issues: z.flattenError(err).fieldErrors,
            // O caminho completo aponta o campo dentro de uma lista de regras.
            details: err.issues.map(({ path, message }) => ({ path, message })),
        })
        return
    }
    const known = STATUS_BY_ERROR.find(([type]) => err instanceof type)
    if (known) {
        res.status(known[1]).json({ status: "error", message: (err as Error).message })
        return
    }
    const bodyStatus = bodyErrorStatus(err)
    if (bodyStatus) {
        res.status(bodyStatus).json({ status: "error", message: "Pedido inválido" })
        return
    }
    logger.error({ err }, "Erro não tratado")
    res.status(500).json({ status: "error", message: "Erro interno" })
}
