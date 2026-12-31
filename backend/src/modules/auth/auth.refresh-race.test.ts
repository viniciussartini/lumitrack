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

const repository = new AuthRepository(prismaTest)
const authService = new AuthService(repository, vi.fn())
const credentials = { email: "joao@example.com", password: "Senha@123", channel: "WEB" }

async function loginWeb() {
    const result = await authService.login(credentials)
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
    ])(
        "nada fica vigente quando o encerramento (%s) corre junto com o refresh",
        async (_, revoke) => {
            for (let round = 0; round < 15; round += 1) {
                const session = await loginWeb()

                await Promise.allSettled([
                    session.refresh(),
                    revoke(session.userId, session.sessionId),
                ])

                expect(await liveTokens(session.userId)).toEqual({ access: 0, refresh: 0 })
            }
        },
        30_000,
    )

    it("duas abas renovando ao mesmo tempo mantêm a sessão", async () => {
        const session = await loginWeb()

        const results = await Promise.allSettled([session.refresh(), session.refresh()])

        expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"])
    })
})
