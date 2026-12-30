import type { SerializedRequest } from "pino"
import { maskIp } from "@/shared/session/sessionOrigin.js"

// Cabeçalhos em que o proxy repete o IP do cliente.
const CLIENT_IP_HEADERS = new Set([
    "x-forwarded-for",
    "x-real-ip",
    "forwarded",
    "true-client-ip",
    "cf-connecting-ip",
])

/**
 * Tira do log de requisição o que identifica a pessoa ou serve de credencial:
 * a query string (pode carregar token ou dado pessoal) e o IP completo.
 *
 * @param request - Requisição já serializada pelo pino.
 * @returns A requisição sem query string, com o IP mascarado.
 */
export function serializeRequest(request: SerializedRequest): Record<string, unknown> {
    const { id, method, url, params, headers, remoteAddress, remotePort } = request

    return {
        id,
        method,
        url: url.split("?")[0],
        params,
        headers: Object.fromEntries(
            Object.entries(headers).filter(([name]) => !CLIENT_IP_HEADERS.has(name)),
        ),
        remoteAddress: maskIp(remoteAddress ?? null),
        remotePort,
    }
}
