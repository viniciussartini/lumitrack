import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import type { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import { env } from "@/config/env.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import {
    createAuthenticateMiddleware,
    type AuthenticatedRequest,
} from "@/shared/middlewares/authenticate.js"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { generateCsrfToken } from "@/shared/security/csrf.js"
import { UnauthorizedError, ForbiddenError } from "@/shared/errors/AppError.js"

// Testa `authenticate` diretamente (sem HTTP/supertest), invocando a função
// retornada por `createAuthenticateMiddleware` com req/res/next construídos
// à mão — mais rápido e isolado que um teste de rota, e cobre a lógica de
// extração de fonte (header vs cookie) + CSRF inline em um só lugar.
// Usuário e token são reais (banco `lumitrack_test`), seguindo o mesmo
// padrão de `auth.service.test.ts` (sem mock de Prisma neste projeto).

const mockSendResetEmail = vi.fn().mockResolvedValue(undefined)
const authRepository = new AuthRepository(prismaTest)
const userRepository = new UserRepository(prismaTest)
const authService = new AuthService(authRepository, mockSendResetEmail)
const userService = new UserService(userRepository)

const authenticate = createAuthenticateMiddleware(prismaTest)

const validUser = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL" as const,
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

function makeReq(overrides: {
    headers?: Record<string, string>
    cookies?: Record<string, string>
    method?: string
}): Request {
    return {
        headers: overrides.headers ?? {},
        cookies: overrides.cookies ?? {},
        method: overrides.method ?? "GET",
    } as unknown as Request
}

async function loginAndGetTokens(channel: "WEB" | "MOBILE" = "WEB") {
    await userService.createUser(validUser)
    const result = await authService.login({
        email: validUser.email,
        password: validUser.password,
        channel,
    })
    // validUser nunca tem MFA habilitado — login() sempre retorna a sessão
    // completa aqui, nunca o desafio {mfaRequired:true}.
    if (result.mfaRequired) {
        throw new Error("login inesperadamente exigiu MFA neste teste")
    }
    return result.token
}

// Token CSRF emitido para a sessão do JWT recebido.
async function csrfFor(token: string) {
    const stored = await prismaTest.authToken.findUniqueOrThrow({
        where: { token: hashToken(token) },
    })
    return generateCsrfToken(stored.sessionId, env.JWT_SECRET)
}

beforeEach(async () => {
    await cleanDatabase()
    vi.clearAllMocks()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("authenticate", () => {
    it("autentica via header Authorization (MOBILE) e seta authSource='header'", async () => {
        const token = await loginAndGetTokens("MOBILE")
        const req = makeReq({ headers: { authorization: `Bearer ${token}` } })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
        const authReq = req as AuthenticatedRequest
        expect(authReq.authSource).toBe("header")
        expect(authReq.user.email).toBe(validUser.email)
    })

    it("autentica via cookie de sessão (WEB) em GET sem exigir CSRF", async () => {
        const token = await loginAndGetTokens("WEB")
        const req = makeReq({
            cookies: { lumitrack_session: token },
            method: "GET",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
        expect((req as AuthenticatedRequest).authSource).toBe("cookie")
    })

    it("rejeita com 401 quando não há token (nem header, nem cookie)", async () => {
        const req = makeReq({})
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError))
    })

    it("rejeita com 403 requisição mutável via cookie sem header CSRF", async () => {
        const token = await loginAndGetTokens("WEB")
        const req = makeReq({
            cookies: { lumitrack_session: token, lumitrack_csrf: await csrfFor(token) },
            method: "POST",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
    })

    it("rejeita com 403 requisição mutável via cookie com header CSRF divergente do cookie", async () => {
        const token = await loginAndGetTokens("WEB")
        const req = makeReq({
            headers: { "x-csrf-token": await csrfFor(token) },
            cookies: { lumitrack_session: token, lumitrack_csrf: await csrfFor(token) },
            method: "POST",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
    })

    it("aceita requisição mutável via cookie quando header CSRF == cookie CSRF", async () => {
        const token = await loginAndGetTokens("WEB")
        const csrf = await csrfFor(token)
        const req = makeReq({
            headers: { "x-csrf-token": csrf },
            cookies: { lumitrack_session: token, lumitrack_csrf: csrf },
            method: "POST",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
    })

    it("rejeita com 403 o token CSRF de outra sessão, mesmo com header igual ao cookie", async () => {
        const token = await loginAndGetTokens("WEB")
        const planted = generateCsrfToken("11111111-1111-4111-8111-111111111111", env.JWT_SECRET)
        const req = makeReq({
            headers: { "x-csrf-token": planted },
            cookies: { lumitrack_session: token, lumitrack_csrf: planted },
            method: "POST",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
    })

    it("aceita requisição mutável via Bearer (MOBILE) mesmo sem CSRF — Bearer é CSRF-resistente por natureza", async () => {
        const token = await loginAndGetTokens("MOBILE")
        const req = makeReq({
            headers: { authorization: `Bearer ${token}` },
            method: "POST",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
    })

    it("header Authorization tem prioridade sobre cookie quando ambos estão presentes", async () => {
        const mobileToken = await loginAndGetTokens("MOBILE")
        const req = makeReq({
            headers: { authorization: `Bearer ${mobileToken}` },
            cookies: { lumitrack_session: "token-de-cookie-nao-deveria-ser-usado" },
            method: "GET",
        })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
        expect((req as AuthenticatedRequest).authSource).toBe("header")
    })

    it("rejeita com 401 token revogado vindo do cookie", async () => {
        const token = await loginAndGetTokens("WEB")
        await authService.logout(token)

        const req = makeReq({ cookies: { lumitrack_session: token }, method: "GET" })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError))
    })

    // RBAC mínimo — role sempre lida do banco, nunca um claim do JWT.
    it("popula req.user.role com o default USER para um usuário recém-criado", async () => {
        const token = await loginAndGetTokens("MOBILE")
        const req = makeReq({ headers: { authorization: `Bearer ${token}` } })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
        expect((req as AuthenticatedRequest).user.role).toBe("USER")
    })

    it("reflete uma promoção a ADMIN feita em pleno meio da sessão, sem exigir novo login", async () => {
        const token = await loginAndGetTokens("MOBILE")

        // Promove o usuário a ADMIN diretamente no banco — simula uma
        // mudança de role feita por outro admin enquanto a sessão já existe.
        await prismaTest.user.update({
            where: { email: validUser.email },
            data: { role: "ADMIN" },
        })

        // Mesmo token, ainda válido — reinvoca authenticate sem novo login.
        const req = makeReq({ headers: { authorization: `Bearer ${token}` } })
        const next = vi.fn() as NextFunction

        await authenticate(req, {} as Response, next)

        expect(next).toHaveBeenCalledWith()
        expect((req as AuthenticatedRequest).user.role).toBe("ADMIN")
    })
})

describe("authenticate — claims do token", () => {
    it.each([
        ["sem emissor nem audiência", {}],
        ["de outra audiência", { issuer: "lumitrack", audience: "lumitrack-mfa" }],
        ["de outro emissor", { issuer: "outro", audience: "lumitrack-api" }],
        ["com outro algoritmo", { algorithm: "HS512" as const }],
    ])("recusa token %s, mesmo registrado como sessão", async (_label, options) => {
        const user = await userService.createUser(validUser)
        const token = jwt.sign(
            { id: user.id, email: user.email, userType: user.userType },
            env.JWT_SECRET,
            options,
        )
        const { password } = await prismaTest.user.findUniqueOrThrow({ where: { id: user.id } })
        await authRepository.createMobileToken({
            proof: { kind: "login", email: user.email, passwordHash: password },
            userId: user.id,
            token: hashToken(token),
            expiresAt: new Date(Date.now() + 60_000),
            sessionId: "11111111-1111-4111-8111-111111111111",
            deviceLabel: null,
            origin: null,
        })
        const next = vi.fn()

        await authenticate(
            makeReq({ headers: { authorization: `Bearer ${token}` } }),
            {} as Response,
            next as NextFunction,
        )

        expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError))
    })
})
