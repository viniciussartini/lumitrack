import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { csrfForRefresh } from "@/shared/test/refresh-csrf.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { UnauthorizedError } from "@/shared/errors/AppError.js"

const DAY_MS = 24 * 60 * 60 * 1000
const LOGIN_AT = new Date("2027-03-01T12:00:00.000Z")
const CEILING = new Date(LOGIN_AT.getTime() + 30 * DAY_MS)

const authService = new AuthService(new AuthRepository(prismaTest), vi.fn())
const credentials = { email: "joao@example.com", password: "SenhaForte@12345" }

function onDay(day: number): void {
    vi.setSystemTime(new Date(LOGIN_AT.getTime() + day * DAY_MS))
}

async function login(channel: "WEB" | "MOBILE" = "WEB") {
    const result = await authService.login({ ...credentials, channel })
    if (result.mfaRequired) throw new Error("sessão esperada")
    return result
}

async function renew(refreshToken: string | null) {
    if (!refreshToken) throw new Error("refreshToken ausente")
    const session = await authService.refresh(refreshToken, await csrfForRefresh(refreshToken))
    if (!session.refreshToken) throw new Error("refreshToken ausente")
    return { token: session.token, refreshToken: session.refreshToken }
}

// Usa a sessão a cada 6 dias, sempre dentro da validade do refresh token.
async function renewUntil(day: number) {
    let session = await renew((await login()).refreshToken)
    for (let current = 6; current <= day; current += 6) {
        onDay(current)
        session = await renew(session.refreshToken)
    }
    return session
}

const storedRefresh = (raw: string) =>
    prismaTest.refreshToken.findUniqueOrThrow({ where: { token: hashToken(raw) } })

const storedAccess = (raw: string) =>
    prismaTest.authToken.findUniqueOrThrow({ where: { token: hashToken(raw) } })

const jwtExpiry = (token: string): number =>
    (JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as { exp: number }).exp

beforeEach(async () => {
    await cleanDatabase()
    await new UserService(new UserRepository(prismaTest)).createUser({
        ...credentials,
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })
    vi.useFakeTimers({ toFake: ["Date"] })
    onDay(0)
})

afterEach(() => {
    vi.useRealTimers()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("teto absoluto da sessão web", () => {
    it("o uso contínuo é aceito antes do teto e a rotação herda o início", async () => {
        const session = await renewUntil(24)

        expect((await storedRefresh(session.refreshToken)).sessionStartedAt).toEqual(LOGIN_AT)
    })

    it("perto do teto, refresh token e token de acesso param nele", async () => {
        const session = await renewUntil(24)
        vi.setSystemTime(new Date(CEILING.getTime() - 10 * 60 * 1000))

        const last = await renew(session.refreshToken)

        expect((await storedRefresh(last.refreshToken)).expiresAt).toEqual(CEILING)
        expect((await storedAccess(last.token)).expiresAt).toEqual(CEILING)
        expect(jwtExpiry(last.token)).toBeLessThanOrEqual(CEILING.getTime() / 1000)
    })

    it("no teto, o refresh é recusado e a sessão é revogada", async () => {
        const session = await renewUntil(24)
        onDay(30)

        await expect(
            authService.refresh(session.refreshToken, await csrfForRefresh(session.refreshToken)),
        ).rejects.toThrow(UnauthorizedError)

        expect(await prismaTest.refreshToken.count({ where: { revokedAt: null } })).toBe(0)
        expect(await prismaTest.authToken.count({ where: { revokedAt: null } })).toBe(0)
    })

    it("o refresh token criado na janela de graça herda o início", async () => {
        const first = await login()
        onDay(3)
        await renew(first.refreshToken)

        const parallel = await renew(first.refreshToken)

        expect((await storedRefresh(parallel.refreshToken)).sessionStartedAt).toEqual(LOGIN_AT)
    })

    it("o teto não encurta a sessão mobile", async () => {
        const session = await login("MOBILE")

        expect((await storedAccess(session.token)).expiresAt).toEqual(
            new Date(LOGIN_AT.getTime() + 90 * DAY_MS),
        )
    })
})
