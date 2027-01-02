import rateLimit, {
    ipKeyGenerator,
    type Options,
    type RateLimitRequestHandler,
} from "express-rate-limit"
import type { RequestHandler } from "express"
import { env } from "@/config/env.js"
import { TooManyRequestsError } from "@/shared/errors/AppError.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"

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

/**
 * Limiter global moderado — rede de segurança por IP para toda a API.
 *
 * @param overrides - Opções que substituem o padrão (testes).
 * @returns O middleware.
 */
export function createGlobalRateLimiter(overrides: Partial<Options> = {}): RateLimitRequestHandler {
    return rateLimit({
        windowMs: env.RATE_LIMIT_WINDOW_MS,
        limit: env.RATE_LIMIT_MAX,
        skip: skipInTest,
        ...sharedOptions,
        ...overrides,
    })
}

/**
 * Limiter estrito para os endpoints públicos de autenticação. Chave por IP + e-mail:
 * mitiga brute force/credential stuffing contra um alvo específico sem penalizar todo um
 * IP compartilhado (NAT corporativo, etc.). `ipKeyGenerator` normaliza o IP (inclusive
 * IPv6) conforme exigido pela lib.
 *
 * @param overrides - Opções que substituem o padrão (testes).
 * @returns O middleware.
 */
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

/**
 * Teto por IP nas mesmas rotas. O limiter acima renova a cota a cada e-mail novo; este
 * não, e contém quem testa muitas contas a partir de um endereço.
 *
 * @param overrides - Opções que substituem o padrão (testes).
 * @returns O middleware.
 */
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
 * Limiter das rotas autenticadas que conferem a senha atual. A chave é o
 * usuário: trocar de endereço não renova a cota de quem tem a sessão. Vai
 * depois do middleware `authenticate`.
 *
 * @param overrides - Ajustes para testes.
 * @returns O middleware.
 */
export function createPasswordCheckRateLimiter(
    overrides: Partial<Options> = {},
): RateLimitRequestHandler {
    return rateLimit({
        windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
        limit: env.AUTH_RATE_LIMIT_MAX,
        skip: skipInTest,
        keyGenerator: (req) => (req as AuthenticatedRequest).user.id,
        ...sharedOptions,
        ...overrides,
    })
}

/**
 * Os dois limiters das rotas de autenticação, na ordem em que são aplicados.
 *
 * @param ip - Substituto do teto por IP (testes).
 * @param target - Substituto do limiter por IP e e-mail (testes).
 * @returns Os dois middlewares.
 */
export function createAuthRateLimiters(
    ip: RequestHandler = createAuthIpRateLimiter(),
    target: RequestHandler = createAuthRateLimiter(),
): RequestHandler[] {
    return [ip, target]
}
