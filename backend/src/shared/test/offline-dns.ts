import callbackDns, { promises as dns } from "node:dns"
import { isIP } from "node:net"

// Os hosts dos testes são inventados. Consultados de verdade, o tempo de
// resposta dependeria do resolvedor da máquina, que pode levar segundos para
// dizer que o nome não existe e, nisso, ocupar as threads que resolvem os demais.
const isLocal = (host: string): boolean => host === "localhost" || isIP(host) !== 0

const notFound = (host: string): Error =>
    Object.assign(new Error(`ENOTFOUND ${host} (fora do DNS dos testes)`), { code: "ENOTFOUND" })

// `Proxy` preserva as sobrecargas de `lookup` sem conversão de tipo.
dns.lookup = new Proxy(dns.lookup, {
    apply: (lookup, self, args: [string, ...unknown[]]) => {
        const [host] = args
        if (isLocal(host)) return Reflect.apply(lookup, self, args)

        return Promise.reject(notFound(host))
    },
})

// `net.connect` e os clientes HTTP resolvem nomes pela forma com callback.
callbackDns.lookup = new Proxy(callbackDns.lookup, {
    apply: (lookup, self, args: [string, ...unknown[]]) => {
        const [host] = args
        const callback = args.at(-1)
        if (isLocal(host) || typeof callback !== "function") {
            return Reflect.apply(lookup, self, args)
        }

        process.nextTick(() => Reflect.apply(callback, undefined, [notFound(host)]))
        return {}
    },
})
