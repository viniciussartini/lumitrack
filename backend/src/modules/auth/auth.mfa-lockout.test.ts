import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest"
import { generate } from "otplib"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { TooManyRequestsError, UnauthorizedError } from "@/shared/errors/AppError.js"

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const START = new Date("2027-03-01T12:00:00.000Z")

const repository = new AuthRepository(prismaTest)
const authService = new AuthService(repository, vi.fn())
const credentials = { email: "joao@example.com", password: "SenhaForte@12345", channel: "WEB" }

let userId: string
let secret: string
let backupCodes: string[]

const advance = (ms: number): void => {
    vi.setSystemTime(Date.now() + ms)
}

async function mfaToken(): Promise<string> {
    const result = await authService.login(credentials)
    if (!result.mfaRequired) throw new Error("MFA esperado")
    return result.mfaToken
}

async function attempt(code: string) {
    return authService.completeMfaLogin({ mfaToken: await mfaToken(), code })
}

const rightCode = () => generate({ secret })

// Um código de seis dígitos que não vale em nenhum passo da janela aceita.
async function wrongCode(): Promise<string> {
    const now = Math.floor(Date.now() / 1000)
    const valid = await Promise.all(
        [-30, 0, 30].map((offset) => generate({ secret, epoch: now + offset })),
    )
    return ["000000", "111111", "222222", "333333"].find((code) => !valid.includes(code))!
}

async function failTimes(times: number): Promise<void> {
    for (let index = 0; index < times; index += 1) {
        await expect(attempt(await wrongCode())).rejects.toThrow(UnauthorizedError)
    }
}

// Depois do bloqueio, confere que o código certo só volta a valer passada a espera.
async function expectLockedFor(waitMs: number): Promise<void> {
    advance(waitMs - MINUTE_MS)
    await expect(attempt(await rightCode())).rejects.toThrow(TooManyRequestsError)
    advance(2 * MINUTE_MS)
}

beforeEach(async () => {
    await cleanDatabase()
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(START)
    const user = await new UserService(new UserRepository(prismaTest)).createUser({
        email: credentials.email,
        password: credentials.password,
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf: "529.982.247-25",
    })
    userId = user.id
    ;({ secret } = await authService.setupMfa(credentials.email))
    ;({ backupCodes } = await authService.verifyMfaSetup(userId, {
        secret,
        code: await rightCode(),
    }))
    advance(2 * MINUTE_MS)
})

afterEach(() => {
    vi.useRealTimers()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("código TOTP de uso único", () => {
    it("recusa o código já usado e aceita o do passo seguinte", async () => {
        const code = await rightCode()
        await attempt(code)

        await expect(attempt(code)).rejects.toThrow(UnauthorizedError)

        advance(MINUTE_MS)
        await expect(attempt(await rightCode())).resolves.toBeDefined()
    })

    it("o código que ativou o MFA não serve para entrar", async () => {
        advance(-2 * MINUTE_MS)

        await expect(attempt(await rightCode())).rejects.toThrow(UnauthorizedError)
    })

    it("dois pedidos simultâneos com o mesmo código: só um entra", async () => {
        const code = await rightCode()
        const tokens = [await mfaToken(), await mfaToken()]

        const results = await Promise.allSettled(
            tokens.map((token) => authService.completeMfaLogin({ mfaToken: token, code })),
        )

        expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1)
    })
})

describe("código de backup", () => {
    it("dois pedidos simultâneos com o mesmo código: só um entra", async () => {
        const tokens = [await mfaToken(), await mfaToken()]

        const results = await Promise.allSettled(
            tokens.map((token) =>
                authService.completeMfaLogin({ mfaToken: token, code: backupCodes[0]! }),
            ),
        )

        expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1)
    })
})

// Cada tentativa refaz o login, com bcrypt: os blocos passam do limite padrão.
describe("espera progressiva por conta", { timeout: 30_000 }, () => {
    it("o quinto erro bloqueia a etapa, mesmo com outro mfaToken e o código certo", async () => {
        await failTimes(5)

        await expect(attempt(await rightCode())).rejects.toThrow(TooManyRequestsError)
    })

    it("a espera sobe de 15 min para 1 h e 24 h, e fica em 24 h", async () => {
        for (const wait of [15 * MINUTE_MS, HOUR_MS, 24 * HOUR_MS, 24 * HOUR_MS]) {
            await failTimes(5)
            await expectLockedFor(wait)
        }
    })

    it("o acerto zera os erros e volta a espera ao começo", async () => {
        await failTimes(5)
        advance(16 * MINUTE_MS)
        await attempt(await rightCode())

        advance(MINUTE_MS)
        await failTimes(5)

        await expectLockedFor(15 * MINUTE_MS)
        await expect(attempt(await rightCode())).resolves.toBeDefined()
    })

    it("pedidos simultâneos não passam do limite de erros avaliados", async () => {
        const code = await wrongCode()
        const tokens: string[] = []
        for (let index = 0; index < 12; index += 1) tokens.push(await mfaToken())

        const results = await Promise.allSettled(
            tokens.map((token) => authService.completeMfaLogin({ mfaToken: token, code })),
        )

        const evaluated = results.filter(
            (result) => result.status === "rejected" && result.reason instanceof UnauthorizedError,
        )
        expect(evaluated.length).toBeLessThanOrEqual(5)
    })

    const resetPassword = async (): Promise<void> => {
        const user = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
        await repository.createPasswordReset({
            userId,
            email: user.email,
            token: "hash-de-teste",
            expiresAt: new Date(Date.now() + HOUR_MS),
        })
        const reset = await repository.findPasswordReset("hash-de-teste")

        await repository.resetPasswordAndRevokeSessions({
            userId,
            resetId: reset!.id,
            hashedPassword: user.password,
        })
    }

    it("redefinir a senha libera a etapa", async () => {
        await failTimes(5)

        await resetPassword()

        await expect(attempt(await rightCode())).resolves.toBeDefined()
    })

    it("redefinir a senha não devolve a espera ao começo", async () => {
        await failTimes(5)
        await resetPassword()

        await failTimes(5)

        await expectLockedFor(HOUR_MS)
    })

    it("desativar o MFA zera os erros, a espera e o nível", async () => {
        await failTimes(5)

        await authService.disableMfa(userId, {
            password: credentials.password,
            code: await rightCode(),
        })

        const user = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
        expect(user).toMatchObject({
            mfaFailedAttempts: 0,
            mfaLockoutLevel: 0,
            mfaLockedUntil: null,
        })
    })
})
