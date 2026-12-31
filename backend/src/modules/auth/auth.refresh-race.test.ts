import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { SessionRepository } from "@/modules/session/session.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { generateCsrfToken } from "@/shared/security/csrf.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { UnauthorizedError } from "@/shared/errors/AppError.js"
import { env } from "@/config/env.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { generate } from "otplib"

const repository = new AuthRepository(prismaTest)
const authService = new AuthService(repository, vi.fn())
const credentials = { email: "joao@example.com", password: "Senha@123", channel: "WEB" }

async function loginWeb(email = credentials.email) {
    const result = await authService.login({ ...credentials, email })
    if (result.mfaRequired) throw new Error("login sem MFA esperado")
    const csrf = generateCsrfToken(result.sessionId, env.JWT_SECRET)
    return { ...result, refresh: () => authService.refresh(result.refreshToken!, csrf) }
}

// Encerra a sessão depois de o refresh token já ter sido lido e aceito.
function revokeDuringRefresh(userId: string, sessionId: string): void {
    const findUserById = repository.findUserById.bind(repository)
    vi.spyOn(repository, "findUserById").mockImplementationOnce(async (id) => {
        const user = await findUserById(id)
        await repository.revokeSessionTokens(userId, sessionId)
        return user
    })
}

async function liveTokens(userId: string) {
    const where = { userId, revokedAt: null }
    return {
        access: await prismaTest.authToken.count({ where }),
        refresh: await prismaTest.refreshToken.count({ where }),
    }
}

// Os dois outros caminhos que encerram todas as sessões.
async function resetPassword(userId: string, hashedPassword?: string): Promise<void> {
    const token = hashToken(`reset-${userId}-${Math.random()}`)
    const { email } = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
    await repository.createPasswordReset({
        userId,
        email,
        token,
        expiresAt: new Date(Date.now() + 60_000),
    })
    const reset = await repository.findPasswordReset(token)
    const user = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
    await repository.resetPasswordAndRevokeSessions({
        userId,
        resetId: reset!.id,
        hashedPassword: hashedPassword ?? user.password,
    })
}

async function changeEmail(userId: string): Promise<void> {
    const token = hashToken(`email-${userId}-${Math.random()}`)
    const current = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
    await repository.createEmailChange({
        userId,
        current: { email: current.email, password: current.password },
        newEmail: `novo-${Math.random().toString(36).slice(2)}@example.com`,
        token,
        expiresAt: new Date(Date.now() + 60_000),
    })
    const change = await repository.findEmailChange(token)
    await repository.confirmEmailChangeAndRevokeSessions({
        userId,
        changeId: change!.id,
        newEmail: change!.newEmail,
    })
}

// Troca a senha depois de o login já ter lido a anterior.
function changePasswordDuringLogin(): void {
    const find = repository.findUserByEmailWithPassword.bind(repository)
    vi.spyOn(repository, "findUserByEmailWithPassword").mockImplementationOnce((async (
        email: string,
    ) => {
        const user = await find(email)
        await resetPassword(user!.id, "outro-hash")
        return user
    }) as typeof find)
}

beforeEach(async () => {
    vi.restoreAllMocks()
    await cleanDatabase()
    await new UserService(new UserRepository(prismaTest)).createUser({
        email: credentials.email,
        password: credentials.password,
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("refresh contra revogação da sessão", () => {
    it("não emite tokens se a sessão é encerrada antes da rotação", async () => {
        const session = await loginWeb()
        revokeDuringRefresh(session.userId, session.sessionId)

        await expect(session.refresh()).rejects.toThrow(UnauthorizedError)

        expect(await liveTokens(session.userId)).toEqual({ access: 0, refresh: 0 })
    })

    it("não emite tokens na janela de graça se a sessão é encerrada no meio", async () => {
        const session = await loginWeb()
        await session.refresh()
        revokeDuringRefresh(session.userId, session.sessionId)

        await expect(session.refresh()).rejects.toThrow(UnauthorizedError)

        expect(await liveTokens(session.userId)).toEqual({ access: 0, refresh: 0 })
    })

    it.each([
        ["logout", (u: string, s: string) => repository.revokeSessionTokens(u, s)],
        [
            "tela de sessões",
            (u: string, s: string) =>
                new SessionRepository(prismaTest).revokeSession(u, s, new Date()),
        ],
        ["reuso", (u: string) => repository.revokeAllTokensForUser(u)],
        ["redefinição de senha", (u: string) => resetPassword(u)],
        ["troca de e-mail", (u: string) => changeEmail(u)],
    ])(
        "nada fica vigente quando o encerramento (%s) corre junto com o refresh",
        async (_, revoke) => {
            for (let round = 0; round < 15; round += 1) {
                const { email } = await prismaTest.user.findFirstOrThrow()
                const session = await loginWeb(email)

                await Promise.allSettled([
                    session.refresh(),
                    revoke(session.userId, session.sessionId),
                ])

                expect(await liveTokens(session.userId)).toEqual({ access: 0, refresh: 0 })
            }
        },
        60_000,
    )

    it("duas abas renovando ao mesmo tempo mantêm a sessão", async () => {
        const session = await loginWeb()

        const results = await Promise.allSettled([session.refresh(), session.refresh()])

        expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"])
    })
})

describe("logout com o refresh de outra sessão no cookie", () => {
    it("encerra também o token de acesso dessa outra sessão", async () => {
        const bearer = await loginWeb()
        const cookie = await loginWeb()

        await authService.logout(bearer.token, cookie.refreshToken!)

        expect(await liveTokens(bearer.userId)).toEqual({ access: 0, refresh: 0 })
    })
})

describe("login contra a redefinição de senha", () => {
    it.each(["WEB", "MOBILE"])(
        "não emite sessão %s se a senha muda durante o login",
        async (channel) => {
            const { id } = await prismaTest.user.findFirstOrThrow()
            changePasswordDuringLogin()

            await expect(authService.login({ ...credentials, channel })).rejects.toThrow(
                UnauthorizedError,
            )

            expect(await liveTokens(id)).toEqual({ access: 0, refresh: 0 })
        },
    )

    it("recusa o mfaToken emitido com a senha anterior", async () => {
        const { id } = await prismaTest.user.findFirstOrThrow()
        const { secret } = await authService.setupMfa(credentials.email)
        const { backupCodes } = await authService.verifyMfaSetup(id, {
            secret,
            code: await generate({ secret }),
        })
        const pending = await authService.login(credentials)
        if (!pending.mfaRequired) throw new Error("MFA esperado")
        await resetPassword(id, "outro-hash")

        await expect(
            authService.completeMfaLogin({ mfaToken: pending.mfaToken, code: backupCodes[0]! }),
        ).rejects.toThrow(UnauthorizedError)
    }, 30_000)
})
