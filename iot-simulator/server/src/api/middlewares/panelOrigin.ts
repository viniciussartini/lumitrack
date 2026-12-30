import type { RequestHandler } from "express"
import { ForbiddenError } from "@/shared/errors.js"

const LOOPBACK_NAMES = ["localhost", "127.0.0.1"]

/**
 * Recusa o pedido cujo `Host` ou `Origin` não é o do painel. Sem isso, outra
 * página aberta no mesmo navegador alcançaria a API durante o túnel, inclusive
 * por um nome de domínio apontado para o endereço local.
 *
 * O painel é o endereço local na porta em que o simulador escuta, mais a
 * origem extra configurada (o servidor de desenvolvimento da interface).
 *
 * @param extraOrigin URL da origem extra.
 */
export function requirePanelOrigin(extraOrigin: string): RequestHandler {
    const extra = new URL(extraOrigin)

    return (req, _res, next) => {
        const hosts = LOOPBACK_NAMES.map((name) => `${name}:${req.socket.localPort}`)
        const origins = [extra.origin, ...hosts.map((host) => `http://${host}`)]
        const { host = "", origin } = req.headers

        if (![extra.host, ...hosts].includes(host)) {
            throw new ForbiddenError("Endereço não permitido")
        }
        if (origin !== undefined && !origins.includes(origin)) {
            throw new ForbiddenError("Origem não permitida")
        }
        next()
    }
}
