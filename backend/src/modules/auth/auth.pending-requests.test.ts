import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import bcrypt from "bcryptjs"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { EmailChangeService } from "@/modules/auth/email-change.service.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { BadRequestError, UnauthorizedError } from "@/shared/errors/AppError.js"

const sendResetEmail = vi.fn()
const sendConfirmation = vi.fn()
const authRepository = new AuthRepository(prismaTest)
const userRepository = new UserRepository(prismaTest)
const authService = new AuthService(authRepository, sendResetEmail)
const emailChangeService = new EmailChangeService(authRepository, sendConfirmation, vi.fn())
const userService = new UserService(userRepository, true, (params) =>
    emailChangeService.requestChange(params),
)

const password = "SenhaForte@12345"
const newPassword = "OutraSenhaForte@456"

async function createUser(email: string, cpf: string): Promise<string> {
    const user = await userService.createUser({
        email,
        password,
        userType: "INDIVIDUAL",
        acceptedTerms: true,
        firstName: "João",
        lastName: "Silva",
        cpf,
    })
    return user.id
}

async function requestReset(email: string): Promise<string> {
    await authService.forgotPassword({ email })
    return sendResetEmail.mock.lastCall![1] as string
}

async function requestEmailChange(userId: string, newEmail: string): Promise<string> {
    await userService.updateUser(userId, { email: newEmail, currentPassword: password })
    return sendConfirmation.mock.lastCall![1] as string
}

const resetPassword = (token: string) => authService.resetPassword({ token, newPassword })
const confirmEmailChange = (token: string) => emailChangeService.confirmChange({ token })

async function credentialsOf(userId: string) {
    const user = await prismaTest.user.findUniqueOrThrow({ where: { id: userId } })
    return { email: user.email, changedPassword: await bcrypt.compare(newPassword, user.password) }
}

// Executa `change` logo depois da próxima leitura de `method`, simulando a
// mudança de credencial que chega no meio de outro fluxo.
function changeAfterRead<T extends object>(
    target: T,
    method: keyof T & string,
    change: () => Promise<unknown>,
): void {
    const read = (target[method] as (...args: unknown[]) => Promise<unknown>).bind(target)
    vi.spyOn(target, method as never).mockImplementationOnce((async (...args: unknown[]) => {
        const result = await read(...args)
        await change()
        return result
    }) as never)
}

let userId: string

beforeEach(async () => {
    vi.restoreAllMocks()
    sendResetEmail.mockReset().mockResolvedValue(undefined)
    sendConfirmation.mockReset().mockResolvedValue(undefined)
    await cleanDatabase()
    userId = await createUser("joao@example.com", "529.982.247-25")
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

describe("pedidos pendentes quando a credencial muda", () => {
    it("a redefinição de senha invalida a troca de e-mail pendente", async () => {
        const change = await requestEmailChange(userId, "novo@example.com")

        await resetPassword(await requestReset("joao@example.com"))

        await expect(confirmEmailChange(change)).rejects.toThrow(BadRequestError)
        expect((await credentialsOf(userId)).email).toBe("joao@example.com")
    })

    it("a redefinição de senha invalida os outros links de redefinição", async () => {
        const older = await requestReset("joao@example.com")
        const newer = await requestReset("joao@example.com")

        await resetPassword(newer)

        await expect(resetPassword(older)).rejects.toThrow(BadRequestError)
    })

    it("a troca de e-mail invalida a redefinição pendente", async () => {
        const reset = await requestReset("joao@example.com")

        await confirmEmailChange(await requestEmailChange(userId, "novo@example.com"))

        await expect(resetPassword(reset)).rejects.toThrow(BadRequestError)
        expect((await credentialsOf(userId)).changedPassword).toBe(false)
    })

    it("a troca de e-mail invalida as outras trocas pendentes", async () => {
        const older = await requestEmailChange(userId, "um@example.com")
        const newer = await requestEmailChange(userId, "dois@example.com")

        await confirmEmailChange(newer)

        await expect(confirmEmailChange(older)).rejects.toThrow(BadRequestError)
        expect((await credentialsOf(userId)).email).toBe("dois@example.com")
    })

    it("não afeta os pedidos de outra conta", async () => {
        const otherId = await createUser("maria@example.com", "111.444.777-35")
        const otherReset = await requestReset("maria@example.com")
        const otherChange = await requestEmailChange(otherId, "maria.nova@example.com")

        await resetPassword(await requestReset("joao@example.com"))

        await expect(confirmEmailChange(otherChange)).resolves.toBeDefined()
        expect(await prismaTest.passwordReset.count({ where: { usedAt: null } })).toBe(0)
        await expect(resetPassword(otherReset)).rejects.toThrow(BadRequestError)
    })
})

describe("mudança de credencial no meio de outro fluxo", () => {
    it("recusa a troca de e-mail se a senha é redefinida durante a confirmação", async () => {
        const change = await requestEmailChange(userId, "novo@example.com")
        const reset = await requestReset("joao@example.com")
        changeAfterRead(authRepository, "findEmailChange", () => resetPassword(reset))

        await expect(confirmEmailChange(change)).rejects.toThrow(BadRequestError)

        expect((await credentialsOf(userId)).email).toBe("joao@example.com")
    })

    it("recusa a redefinição se o e-mail é trocado durante ela", async () => {
        const reset = await requestReset("joao@example.com")
        const change = await requestEmailChange(userId, "novo@example.com")
        changeAfterRead(authRepository, "findPasswordReset", () => confirmEmailChange(change))

        await expect(resetPassword(reset)).rejects.toThrow(BadRequestError)

        expect((await credentialsOf(userId)).changedPassword).toBe(false)
    })

    it("o mesmo link de redefinição não vale duas vezes em paralelo", async () => {
        const reset = await requestReset("joao@example.com")

        const results = await Promise.allSettled([resetPassword(reset), resetPassword(reset)])

        expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"])
    })

    it("não cria link de redefinição para o e-mail que deixou de ser o da conta", async () => {
        const change = await requestEmailChange(userId, "novo@example.com")
        changeAfterRead(authRepository, "findUserByEmailWithPassword", () =>
            confirmEmailChange(change),
        )

        await authService.forgotPassword({ email: "joao@example.com" })

        expect(sendResetEmail).not.toHaveBeenCalled()
        expect(await prismaTest.passwordReset.count({ where: { usedAt: null } })).toBe(0)
    })

    it("não cria pedido de troca de e-mail se a senha é redefinida durante ele", async () => {
        const reset = await requestReset("joao@example.com")
        changeAfterRead(userRepository, "findByIdWithPassword", () => resetPassword(reset))

        await expect(requestEmailChange(userId, "novo@example.com")).rejects.toThrow(
            UnauthorizedError,
        )

        expect(await prismaTest.emailChange.count({ where: { usedAt: null } })).toBe(0)
        expect(sendConfirmation).not.toHaveBeenCalled()
    })
})
