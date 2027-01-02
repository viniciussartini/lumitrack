import { promises as dns } from "dns"
import type { LookupFunction } from "net"
import ipaddr from "ipaddr.js"

// Portas comumente associadas a serviços internos sensíveis (SSH, RDP,
// bancos de dados, APIs de administração de container/orquestração) — sem
// uso legítimo em nenhum protocolo de medidor suportado hoje (MQTT,
// MODBUS_TCP, ETHERNET_IP, PROFINET). Defesa em profundidade: mesmo um host
// coberto pela allowlist não deveria ficar alcançável nessas portas através
// deste fluxo.
const DENIED_PORTS = new Set([
    22, 23, 25, 110, 143, 445, 465, 587, 993, 995, 1433, 1521, 2375, 2376, 3306, 3389, 5432, 5900,
    6379, 8500, 9200, 9300, 11211, 27017, 6443,
])

/**
 * Barra portas inválidas e as de serviços internos que um medidor não usa.
 *
 * @param port - Porta de destino.
 * @returns Se a conexão pode usá-la.
 */
export function isPortAllowed(port: number): boolean {
    return Number.isInteger(port) && port >= 1 && port <= 65535 && !DENIED_PORTS.has(port)
}

export type AllowlistEntry = { kind: "host"; value: string } | { kind: "cidr"; value: string }

/**
 * IOT_ALLOWED_HOSTS: lista separada por vírgula de hostnames e/ou CIDRs (ex.:
 * "broker.local,192.168.0.0/16,10.0.5.20/32") — único jeito de um medidor apontar para
 * rede interna/local, que é negada por padrão.
 *
 * @param raw - Valor da variável.
 * @returns Entradas separadas em nome de host e bloco CIDR.
 */
export function parseAllowlist(raw: string | undefined): AllowlistEntry[] {
    if (!raw) return []

    return raw
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
        .map((entry): AllowlistEntry =>
            entry.includes("/")
                ? { kind: "cidr", value: entry }
                : { kind: "host", value: entry.toLowerCase() },
        )
}

function matchesCidr(ip: ipaddr.IPv4 | ipaddr.IPv6, cidr: string): boolean {
    try {
        // `instanceof` (em vez de comparar `.kind()`) porque só ele estreita
        // o tipo da união para o TypeScript — `IPv4.parseCIDR`/`match` não
        // aceitam o par IPv6 e vice-versa. Se o CIDR configurado for da
        // família errada para este IP, `parseCIDR` lança e cai no catch.
        if (ip instanceof ipaddr.IPv4) {
            const [rangeAddress, prefixLength] = ipaddr.IPv4.parseCIDR(cidr)
            return ip.match(rangeAddress, prefixLength)
        }

        const [rangeAddress, prefixLength] = ipaddr.IPv6.parseCIDR(cidr)
        return ip.match(rangeAddress, prefixLength)
    } catch {
        // CIDR malformado na env, ou família incompatível — trata como "não
        // cobre este IP" em vez de derrubar a aplicação; falha fechada
        // (nega), não aberta.
        return false
    }
}

/**
 * @param host - Nome configurado no medidor.
 * @param allowlist - Entradas liberadas.
 * @returns Se o nome foi liberado, sem diferenciar maiúsculas.
 */
export function isHostAllowlisted(host: string, allowlist: AllowlistEntry[]): boolean {
    const lowerHost = host.toLowerCase()
    return allowlist.some((entry) => entry.kind === "host" && entry.value === lowerHost)
}

/**
 * @param ip - Endereço resolvido.
 * @param allowlist - Entradas liberadas.
 * @returns Se o endereço cai num bloco liberado.
 */
export function isAddressAllowlisted(ip: string, allowlist: AllowlistEntry[]): boolean {
    const parsedIp = ipaddr.process(ip)
    return allowlist.some((entry) => entry.kind === "cidr" && matchesCidr(parsedIp, entry.value))
}

/**
 * Classificação "seguro por padrão": só endereço unicast público passa sem allowlist
 * explícita. `ipaddr.process()` resolve IPv6 mapeado para IPv4 (`::ffff:127.0.0.1`)
 * antes de classificar — sem isso essa forma escaparia da checagem de loopback (a única
 * finalidade de mapear teria sido burlar o filtro).
 *
 * @param ip - Endereço válido.
 * @returns Se é unicast público.
 */
export function isPublicUnicast(ip: string): boolean {
    return ipaddr.process(ip).range() === "unicast"
}

/**
 * Resolução real do hostname — cobre o caso de um DNS que resolve para
 * 127.0.0.1/RFC1918: checagem puramente textual do host não pega isso.
 *
 * @param host - Nome ou IP literal.
 * @returns Todos os endereços, ou o próprio IP.
 */
export async function resolveHostAddresses(host: string): Promise<string[]> {
    if (ipaddr.isValid(host)) return [host]

    const results = await dns.lookup(host, { all: true, verbatim: true })
    return results.map((result) => result.address)
}

export interface OutboundHostCheckResult {
    allowed: boolean
    reason?: string
    // true quando a recusa veio de o DNS não responder pelo host, o que pode
    // ser passageiro, e não de um destino proibido.
    unresolved?: boolean
    // Só em destino permitido: true quando a allowlist o cobre por inteiro, ou
    // seja, a conexão não sai para a rede pública.
    internal?: boolean
}

/**
 * Ponto único de validação SSRF para destinos de saída de medidor — aplicado no service,
 * antes de persistir (A01). `resolveFn` é injetável para tornar a resolução de hostname
 * determinística em teste, sem depender de DNS real (mesmo padrão de `resolveLogLevel`/
 * `resolveTransport` em `shared/logger/logger.ts`: função pura recebe o que precisa por
 * parâmetro em vez de acoplar no I/O real). `port` nula é de protocolo cuja biblioteca
 * fixa a própria porta: não há o que conferir nela, e o host é validado do mesmo jeito.
 *
 * @param host - Nome ou IP de destino.
 * @param port - Porta de destino.
 * @param allowlistRaw - Valor de `IOT_ALLOWED_HOSTS`.
 * @param resolveFn - Resolução de DNS.
 * @returns Permitido, ou recusado com o motivo.
 */
export async function checkOutboundHost(
    host: string,
    port: number | null,
    allowlistRaw: string | undefined,
    resolveFn: (host: string) => Promise<string[]> = resolveHostAddresses,
): Promise<OutboundHostCheckResult> {
    if (port !== null && !isPortAllowed(port)) {
        return { allowed: false, reason: `Porta ${port} não é permitida para conexão de saída` }
    }

    const allowlist = parseAllowlist(allowlistRaw)

    // Hostname explicitamente confiado pelo operador — não precisa resolver
    // via DNS para decidir (é exatamente o caso legítimo de medidor em rede
    // local que a allowlist existe para cobrir).
    if (isHostAllowlisted(host, allowlist)) {
        return { allowed: true, internal: true }
    }

    let addresses: string[]
    try {
        addresses = await resolveFn(host)
    } catch {
        return {
            allowed: false,
            reason: `Não foi possível resolver o host "${host}"`,
            unresolved: true,
        }
    }

    if (addresses.length === 0) {
        return {
            allowed: false,
            reason: `Não foi possível resolver o host "${host}"`,
            unresolved: true,
        }
    }

    // Nega se QUALQUER endereço resolvido for inseguro — um DNS controlado
    // pelo atacante pode devolver um IP público "de fachada" junto de um IP
    // interno real; negar por padrão vale para o conjunto inteiro.
    let internal = true
    for (const address of addresses) {
        if (isAddressAllowlisted(address, allowlist)) continue
        internal = false
        if (!isPublicUnicast(address)) {
            return {
                allowed: false,
                reason: `Destino "${host}" resolve para um endereço interno ou reservado, não permitido`,
            }
        }
    }

    return { allowed: true, internal }
}

export interface ValidatedDestinationOptions {
    requireInternal?: boolean
    /** Outro motivo para recusar um destino que resolve e passa pela proteção. */
    refusal?: (host: string, addresses: string[]) => Promise<string | undefined>
}

/**
 * Diz se o destino depende de uma resolução de DNS que pode mudar depois de
 * validada. IP literal não muda, e nome listado pelo operador é confiado.
 *
 * @param host - Host configurado no medidor.
 * @param allowlistRaw - Valor de `IOT_ALLOWED_HOSTS`.
 * @returns `true` quando é preciso resolver e conferir antes de conectar.
 */
export function needsDnsValidation(host: string, allowlistRaw: string | undefined): boolean {
    return !ipaddr.isValid(host) && !isHostAllowlisted(host, parseAllowlist(allowlistRaw))
}

/**
 * Resolve o nome e recusa o conjunto se algum endereço for proibido. O
 * resultado é o que deve ser discado: resolver de novo na hora de conectar
 * abriria espaço para o nome passar a apontar para a rede interna.
 *
 * @param host - Nome que passa por {@link needsDnsValidation}.
 * @param allowlistRaw - Valor de `IOT_ALLOWED_HOSTS`.
 * @param resolveFn - Resolução de DNS.
 * @param options - `requireInternal` recusa endereço fora da allowlist, para
 * a conexão que não pode sair para a rede pública.
 * @param options.requireInternal - Recusa endereço fora da allowlist.
 * @param options.refusal - Conferência extra sobre o destino já aprovado; quando
 *   devolve um texto, a conexão é recusada com ele.
 * @returns Os endereços validados, na ordem da resolução.
 * @throws {Error} Destino proibido ou que não resolve.
 */
export async function resolveValidatedAddresses(
    host: string,
    allowlistRaw: string | undefined,
    resolveFn: (host: string) => Promise<string[]> = resolveHostAddresses,
    { requireInternal = false, refusal }: ValidatedDestinationOptions = {},
): Promise<[string, ...string[]]> {
    let addresses: string[] = []
    const result = await checkOutboundHost(host, null, allowlistRaw, async (name) => {
        addresses = await resolveFn(name)
        return addresses
    })

    const [first, ...others] = addresses
    if (!result.allowed || first === undefined) {
        throw new Error(result.reason ?? `Não foi possível resolver o host "${host}"`)
    }
    if (requireInternal && !result.internal) {
        throw new Error(`Destino "${host}" saiu da rede permitida para conexão sem TLS`)
    }
    const refused = await refusal?.(host, addresses)
    if (refused) throw new Error(refused)
    return [first, ...others]
}

/**
 * `lookup` para `net`/`tls` que só entrega endereço validado. O nome continua
 * sendo o da conexão, então o certificado segue conferido por ele.
 *
 * @param allowlistRaw - Valor de `IOT_ALLOWED_HOSTS`.
 * @param resolveFn - Resolução de DNS.
 * @param destination - As mesmas opções de {@link resolveValidatedAddresses}.
 * @returns A função a passar na opção `lookup` da conexão.
 */
export function createValidatedLookup(
    allowlistRaw: string | undefined,
    resolveFn: (host: string) => Promise<string[]> = resolveHostAddresses,
    destination: ValidatedDestinationOptions = {},
): LookupFunction {
    return (hostname, options, callback) => {
        resolveValidatedAddresses(hostname, allowlistRaw, resolveFn, destination).then(
            (addresses) => {
                const records = addresses.map((address) => ({
                    address,
                    family: ipaddr.parse(address).kind() === "ipv6" ? 6 : 4,
                }))
                const [first] = records
                if (options.all) callback(null, records)
                else callback(null, first!.address, first!.family)
            },
            // O client MQTT só repassa erro de socket que traga `code`; sem ele, o
            // motivo da recusa se perde.
            (error: Error) => callback(Object.assign(error, { code: "EOUTBOUND" }), ""),
        )
    }
}
