import type { AddressInfo } from "node:net"

/**
 * Descreve, para o log de subida, o endereço que um servidor de fato abriu.
 *
 * Vem de `server.address()`, e não da configuração: mostra a porta real (inclusive quando o
 * sistema a escolhe) e não repassa ao log valor lido das variáveis de ambiente.
 */
export function formatListenAddress(address: AddressInfo | string | null): string {
    if (address === null || typeof address === "string") return "endereço desconhecido"
    const host = address.family === "IPv6" ? `[${address.address}]` : address.address
    return `${host}:${address.port}`
}
