import rateLimit, {
    ipKeyGenerator,
    type Options,
    type RateLimitRequestHandler,
} from "express-rate-limit"
import type { RequestHandler } from "express"
import { env } from "@/config/env.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import { TooManyRequestsError } from "@/shared/errors/AppError.js"

// Em ambiente de teste o rate limit é desabilitado por padrão para não
// interferir nas suítes que disparam muitas requisições contra a mesma app.
// Pode ser forçado em um teste específico via override `skip: () => false`.
const skipInTest = () => env.NODE_ENV === "test"

// Opções compartilhadas: headers padronizados (RateLimit-*) e resposta no
// formato de erro padrão da aplicação, delegada ao errorHandler global via next().
const sharedOptions: Partial<Options> = {
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new TooManyRequestsError()),
}

// Limiter global moderado — rede de segurança por IP para toda a API.
export function createGlobalRateLimiter(overrides: Partial<Options> = {}): RateLimitRequestHandler {
    return rateLimit({
        windowMs: env.RATE_LIMIT_WINDOW_MS,
        limit: env.RATE_LIMIT_MAX,
        skip: skipInTest,
        ...sharedOptions,
        ...overrides,
    })
}

// Limiter estrito para os endpoints públicos de autenticação.
// Chave por IP + e-mail: mitiga brute force/credential stuffing contra um alvo
// específico sem penalizar todo um IP compartilhado (NAT corporativo, etc.).
// `ipKeyGenerator` normaliza o IP (inclusive IPv6) conforme exigido pela lib.
export function createAuthRateLimiter(overrides: Partial<Options> = {}): RateLimitRequestHandler {
    return rateLimit({
        windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
        limit: env.AUTH_RATE_LIMIT_MAX,
        skip: skipInTest,
        keyGenerator: (req) => {
            const ip = ipKeyGenerator(req.ip ?? "")
            const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase() : ""
            return `${ip}:${email}`
        },
        ...sharedOptions,
        ...overrides,
    })
}

// Teto por IP nas mesmas rotas. O limiter acima renova a cota a cada e-mail
// novo; este não, e contém quem testa muitas contas a partir de um endereço.
export function createAuthIpRateLimiter(overrides: Partial<Options> = {}): RateLimitRequestHandler {
    return rateLimit({
        windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
        limit: env.AUTH_IP_RATE_LIMIT_MAX,
        skip: skipInTest,
        ...sharedOptions,
        ...overrides,
    })
}

/**
 * Os dois limiters das rotas de autenticação, na ordem em que são aplicados.
 *
 * @param ip - Substituto do teto por IP (testes).
 * @param target - Substituto do limiter por IP e e-mail (testes).
 */
export function createAuthRateLimiters(
    ip: RequestHandler = createAuthIpRateLimiter(),
    target: RequestHandler = createAuthRateLimiter(),
): RequestHandler[] {
    return [ip, target]
}

const STREAM_TICKET_WINDOW_MS = 60_000
const STREAM_TICKET_LIMIT = 30

// Cada reconexão do tempo real pede um ticket novo; a chave é a sessão, para
// os visitantes da conta de demonstração não dividirem a mesma cota.
export function createStreamTicketRateLimiter(
    overrides: Partial<Options> = {},
): RateLimitRequestHandler {
    return rateLimit({
        windowMs: STREAM_TICKET_WINDOW_MS,
        limit: STREAM_TICKET_LIMIT,
        skip: skipInTest,
        keyGenerator: (req) => (req as AuthenticatedRequest).user.sessionId,
        ...sharedOptions,
        ...overrides,
    })
}
