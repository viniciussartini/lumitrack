import ipaddr from "ipaddr.js"
import { resolveHostAddresses } from "@/shared/security/outboundHost.js"
import { env } from "@/config/env.js"

export const SIMULATOR_REFUSED_MESSAGE =
    "Só as contas de demonstração podem ligar um medidor ao simulador"

type Resolve = (host: string) => Promise<string[]>

// Laço em vez de `/\.+$/`: a expressão custa o quadrado do tamanho, e o host
// vem do usuário.
function normalizeName(host: string): string {
    const name = host.trim().toLowerCase()
    let end = name.length
    while (name[end - 1] === ".") end -= 1
    return name.slice(0, end)
}

// Mesmo endereço escrito de formas diferentes, inclusive IPv4 mapeado em IPv6.
const normalizeAddress = (address: string): string => ipaddr.process(address).toString()

function simulatorNames(): string[] {
    return env.SIMULATOR_HOSTS.split(",")
        .map(normalizeName)
        .filter((name) => name.length > 0)
}

// Nome que não resolve não tem endereço a comparar: o simulador fora do ar não
// pode transformar toda conexão em erro.
async function addressesOf(host: string, resolve: Resolve): Promise<string[]> {
    try {
        return (await resolve(host)).map(normalizeAddress)
    } catch {
        return []
    }
}

/**
 * @param host - Host cujos endereços já foram resolvidos.
 * @param addresses - Os endereços validados para ele.
 * @param resolve - Resolução dos demais nomes.
 * @returns Uma resolução que não consulta o DNS de novo para `host`, escrito
 * de qualquer forma, para a decisão valer sobre o que será conectado.
 */
export function reusingAddresses(
    host: string,
    addresses: string[],
    resolve: Resolve = resolveHostAddresses,
): Resolve {
    const known = normalizeName(host)
    return async (name) => (normalizeName(name) === known ? addresses : resolve(name))
}

/**
 * @param host - Host configurado no medidor.
 * @param resolve - Resolução de DNS.
 * @returns `true` se o host é o simulador, pelo nome ou por apontar para um
 * dos endereços dele.
 */
export async function pointsToSimulator(
    host: string,
    resolve: Resolve = resolveHostAddresses,
): Promise<boolean> {
    const names = simulatorNames()
    const name = normalizeName(host)
    if (names.includes(name)) return true

    const addresses = await addressesOf(name, resolve)
    if (addresses.length === 0) return false

    const simulator = await Promise.all(names.map((entry) => addressesOf(entry, resolve)))
    return simulator.flat().some((address) => addresses.includes(address))
}

/**
 * @param demoAccount - O medidor é de uma conta de demonstração.
 * @returns `true` se o medidor dessa conta pode ser ligado ao simulador.
 */
export function mayUseSimulator(demoAccount: boolean): boolean {
    return demoAccount || env.SIMULATOR_ALLOW_REGULAR_ACCOUNTS
}
