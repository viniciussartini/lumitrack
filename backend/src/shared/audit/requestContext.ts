import type { Request } from "express"

/** IP e user-agent da requisição, como o Express os entrega. */
export interface RequestContext {
    ipAddress: string | null
    userAgent: string | null
}

/**
 * Extrai da requisição a origem que a trilha de auditoria guarda.
 *
 * @param req - Requisição em curso.
 * @returns IP e User-Agent, nulos quando ausentes.
 */
export function getRequestContext(req: Request): RequestContext {
    const userAgent = req.headers["user-agent"]

    return {
        ipAddress: req.ip ?? null,
        userAgent: Array.isArray(userAgent) ? (userAgent[0] ?? null) : (userAgent ?? null),
    }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Heurística best-effort para inferir o recurso de um acesso negado capturado
 * genericamente no errorHandler. O Express restaura `req.params` ao sair do router,
 * então no handler da aplicação o id vem do caminho. Não é 100% precisa para rotas
 * profundamente aninhadas (ex.: /properties/:propertyId/areas/:id): vale o id da raiz, e
 * o `path`/`method` originais ficam em `metadata` para reconstrução manual.
 *
 * @param req - Requisição recusada.
 * @returns Tipo e id do recurso, nulos quando o caminho não permite inferir.
 */
export function inferResource(req: Request): {
    resourceType: string | null
    resourceId: string | null
} {
    const segments = req.path.split("/").filter(Boolean)
    const apiIndex = segments.indexOf("api")
    const resourceType = apiIndex >= 0 ? (segments[apiIndex + 1] ?? null) : null
    const rawResourceId = req.params["id"] ?? Object.values(req.params)[0]
    const paramId = Array.isArray(rawResourceId) ? rawResourceId[0] : rawResourceId
    const pathId = apiIndex >= 0 ? segments[apiIndex + 2] : undefined
    const resourceId = paramId ?? (pathId && UUID_PATTERN.test(pathId) ? pathId : null)

    return { resourceType, resourceId }
}
