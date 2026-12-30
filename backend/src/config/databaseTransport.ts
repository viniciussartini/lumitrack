// Hosts cujo tráfego não sai da máquina: o serviço `postgres` do compose e o
// próprio loopback.
const LOCAL_HOSTS = new Set(["postgres", "localhost", "127.0.0.1", "[::1]", "::1"])

/**
 * Diz se a conexão com o banco pode ser usada em produção: ou o banco está na
 * própria máquina, ou a URL pede TLS com o certificado conferido.
 *
 * Lê a URL como o driver lê: o `host` da query substitui o da URL e, num
 * parâmetro repetido, vale o último.
 *
 * @param databaseUrl - A `DATABASE_URL`, já validada como URL.
 * @returns `false` quando o banco é externo e a conexão iria sem TLS ou sem
 *   conferir o certificado.
 */
export function isDatabaseTransportSecure(databaseUrl: string): boolean {
    const url = new URL(databaseUrl)
    const param = (name: string): string | undefined => url.searchParams.getAll(name).at(-1)

    const host = param("host") || decodeURIComponent(url.hostname)
    // Caminho absoluto é socket Unix.
    if (LOCAL_HOSTS.has(host) || host.startsWith("/")) return true

    const sslMode = param("sslmode")
    if (sslMode === "verify-full") return true
    // Com `uselibpqcompat`, `require` cifra sem conferir o certificado.
    return sslMode === "require" && param("uselibpqcompat") !== "true"
}
