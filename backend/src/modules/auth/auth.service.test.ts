import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { env } from "@/config/env.js"
import { AuthService } from "@/modules/auth/auth.service.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { csrfForRefresh } from "@/shared/test/refresh-csrf.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import {
    UnauthorizedError,
    BadRequestError,
    ForbiddenError,
    ValidationError,
} from "@/shared/errors/AppError.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { DEMO_RESIDENTIAL_EMAIL, DEMO_COMMERCIAL_EMAIL } from "@/shared/config/demoAccounts.js"
import { generate } from "otplib"

// ─── Instâncias ───────────────────────────────────────────────────────────────
// O AuthService recebe duas dependências por injeção:
//   1. AuthRepository — para tokens e resets
//   2. EmailService   — para enviar e-mails (usaremos um mock aqui)
//
// O EmailService é mockado porque testes não devem disparar e-mails reais.
// Analogia: quando você testa o freio de um carro, não precisa sair na estrada
// — você usa uma bancada de testes. O mock é essa bancada para o e-mail.

const mockSendResetEmail = vi.fn().mockResolvedValue(undefined)

const authRepository = new AuthRepository(prismaTest)
const userRepository = new UserRepository(prismaTest)

// O AuthService será instanciado com o mock de e-mail — detalhes na criação do service.
let authService: AuthService

// Helper: chama login() e estreita o tipo do union para uma sessão completa
// (mfaRequired:false) — os usuários deste arquivo nunca têm MFA habilitado,
// então isso nunca deveria de fato lançar; o guard serve para o TypeScript
// (login() retorna `{mfaRequired:true,mfaToken}|{mfaRequired:false,...}`).
async function loginAsSession(input: unknown) {
    const result = await authService.login(input)
    if (result.mfaRequired) {
        throw new Error("login inesperadamente exigiu MFA neste teste")
    }
    return result
}

// ─── Dados de apoio ───────────────────────────────────────────────────────────

const validUser = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL" as const,
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

// ─── Setup e Teardown ─────────────────────────────────────────────────────────

beforeEach(async () => {
    await cleanDatabase()
    vi.clearAllMocks() // reseta contadores e retornos de todos os mocks
    authService = new AuthService(authRepository, mockSendResetEmail)
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE: login
// ─────────────────────────────────────────────────────────────────────────────

describe("AuthService", () => {
    describe("login", () => {
        it("deve retornar um token JWT ao fazer login com credenciais válidas (WEB)", async () => {
            // Arrange: criamos o usuário diretamente pelo repository (mais rápido que o service)
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            // Act
            const result = await loginAsSession({
                email: "joao@example.com",
                password: "SenhaForte@12345",
                channel: "WEB",
            })

            // Assert
            expect(result.token).toBeDefined()
            expect(typeof result.token).toBe("string")
            // Um JWT tem exatamente três partes separadas por ponto
            expect(result.token.split(".")).toHaveLength(3)
        })

        it("deve persistir o HASH do token (não o JWT puro) na tabela auth_tokens após login WEB", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            const result = await loginAsSession({
                email: "joao@example.com",
                password: "SenhaForte@12345",
                channel: "WEB",
            })

            // O JWT puro NUNCA é persistido — apenas seu hash
            const storedRaw = await prismaTest.authToken.findUnique({
                where: { token: result.token },
            })
            expect(storedRaw).toBeNull()

            // O token deve existir no banco pelo hash — não apenas na memória
            const storedToken = await prismaTest.authToken.findUnique({
                where: { token: hashToken(result.token) },
            })

            expect(storedToken).not.toBeNull()
            expect(storedToken?.channel).toBe("WEB")
            // Para WEB, expiresAt deve estar preenchido
            expect(storedToken?.expiresAt).not.toBeNull()
            // E ainda não foi revogado
            expect(storedToken?.revokedAt).toBeNull()
        })

        it("deve persistir token MOBILE com expiresAt preenchido (token vazado não dura para sempre)", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            const beforeLogin = Date.now()
            const result = await loginAsSession({
                email: "joao@example.com",
                password: "SenhaForte@12345",
                channel: "MOBILE",
            })

            const storedToken = await prismaTest.authToken.findUnique({
                where: { token: hashToken(result.token) },
            })

            expect(storedToken?.channel).toBe("MOBILE")
            // Para MOBILE, expiresAt agora é preenchido (default 90 dias) —
            // um token vazado não tem mais validade indefinida.
            expect(storedToken?.expiresAt).not.toBeNull()
            expect(storedToken!.expiresAt!.getTime()).toBeGreaterThan(beforeLogin)
        })

        it("deve lançar UnauthorizedError para e-mail inexistente", async () => {
            await expect(
                authService.login({
                    email: "naoexiste@example.com",
                    password: "SenhaForte@12345",
                    channel: "WEB",
                }),
            ).rejects.toThrow(UnauthorizedError)
        })

        it("deve lançar UnauthorizedError para senha incorreta", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            await expect(
                authService.login({
                    email: "joao@example.com",
                    password: "SenhaErrada@123",
                    channel: "WEB",
                }),
            ).rejects.toThrow(UnauthorizedError)
        })

        it("deve retornar a mesma mensagem de erro para e-mail inexistente e senha errada", async () => {
            // Este teste verifica uma propriedade de segurança importante:
            // o sistema não deve revelar se o e-mail existe ou não.
            // Analogia: um cofre bom não diz "número errado" nem "sequência errada"
            // — ele só diz "acesso negado".
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            let errorMessageWrongEmail: string | undefined
            let errorMessageWrongPassword: string | undefined

            try {
                await authService.login({
                    email: "naoexiste@example.com",
                    password: "SenhaForte@12345",
                    channel: "WEB",
                })
            } catch (e) {
                if (e instanceof UnauthorizedError) errorMessageWrongEmail = e.message
            }

            try {
                await authService.login({
                    email: "joao@example.com",
                    password: "SenhaErrada@123",
                    channel: "WEB",
                })
            } catch (e) {
                if (e instanceof UnauthorizedError) errorMessageWrongPassword = e.message
            }

            expect(errorMessageWrongEmail).toBe(errorMessageWrongPassword)
        })
    })

    // ─────────────────────────────────────────────────────────────────────────
    // SUITE: demoLogin (login de demonstração sem senha no cliente, gated
    // por DEMO_LOGIN_ENABLED injetado no construtor)
    // ─────────────────────────────────────────────────────────────────────────

    describe("demoLogin", () => {
        async function createDemoUsers(): Promise<void> {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser({
                ...validUser,
                email: DEMO_RESIDENTIAL_EMAIL,
                cpf: "912.345.678-73",
            })
            await userService.createUser({
                email: DEMO_COMMERCIAL_EMAIL,
                password: validUser.password,
                userType: "COMPANY",
                acceptedTerms: true,
                companyName: "Empresa Demo",
                cnpj: "11.222.333/0001-81",
            })
        }

        it("lança ForbiddenError quando DEMO_LOGIN_ENABLED está desligado (default)", async () => {
            await createDemoUsers()

            // `authService` (instanciado no beforeEach) usa o default
            // `demoLoginEnabled: false` — nenhum teste precisa mockar env.
            await expect(
                authService.demoLogin({ profile: "residential", channel: "WEB" }),
            ).rejects.toThrow(ForbiddenError)
        })

        it("autentica a conta demo residencial sem exigir senha quando a flag está ligada", async () => {
            await createDemoUsers()
            const demoAuthService = new AuthService(authRepository, mockSendResetEmail, true)

            const result = await demoAuthService.demoLogin({
                profile: "residential",
                channel: "WEB",
            })

            if (result.mfaRequired) throw new Error("esperava mfaRequired:false")
            expect(result.token).toBeDefined()
            expect(result.token.split(".")).toHaveLength(3)

            const storedToken = await prismaTest.authToken.findUnique({
                where: { token: hashToken(result.token) },
            })
            expect(storedToken).not.toBeNull()

            const user = await prismaTest.user.findUnique({ where: { id: result.userId } })
            expect(user?.email).toBe(DEMO_RESIDENTIAL_EMAIL)
        })

        it("autentica a conta demo comercial sem exigir senha", async () => {
            await createDemoUsers()
            const demoAuthService = new AuthService(authRepository, mockSendResetEmail, true)

            const result = await demoAuthService.demoLogin({
                profile: "commercial",
                channel: "WEB",
            })

            if (result.mfaRequired) throw new Error("esperava mfaRequired:false")
            const user = await prismaTest.user.findUnique({ where: { id: result.userId } })
            expect(user?.email).toBe(DEMO_COMMERCIAL_EMAIL)
        })

        it("lança UnauthorizedError se a conta demo não existir (seed não rodou)", async () => {
            const demoAuthService = new AuthService(authRepository, mockSendResetEmail, true)

            await expect(
                demoAuthService.demoLogin({ profile: "residential", channel: "WEB" }),
            ).rejects.toThrow(UnauthorizedError)
        })

        it("lança ValidationError para profile fora do enum", async () => {
            const demoAuthService = new AuthService(authRepository, mockSendResetEmail, true)

            await expect(
                demoAuthService.demoLogin({ profile: "admin", channel: "WEB" }),
            ).rejects.toThrow(ValidationError)
        })
    })

    // ─────────────────────────────────────────────────────────────────────────
    // SUITE: logout
    // ─────────────────────────────────────────────────────────────────────────

    describe("logout", () => {
        it("deve revogar o token preenchendo revokedAt", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            const { token } = await loginAsSession({
                email: "joao@example.com",
                password: "SenhaForte@12345",
                channel: "WEB",
            })

            await authService.logout(token)

            const storedToken = await prismaTest.authToken.findUnique({
                where: { token: hashToken(token) },
            })

            expect(storedToken?.revokedAt).not.toBeNull()
        })

        it("deve lançar UnauthorizedError ao tentar fazer logout com token inexistente", async () => {
            await expect(authService.logout("token.inexistente.qualquer")).rejects.toThrow(
                UnauthorizedError,
            )
        })

        it("deve lançar UnauthorizedError ao tentar revogar token já revogado", async () => {
            // Isso previne que o mesmo token seja "deslogado" duas vezes — embora
            // não seja um risco crítico, é uma boa prática de consistência.
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            const { token } = await loginAsSession({
                email: "joao@example.com",
                password: "SenhaForte@12345",
                channel: "WEB",
            })

            await authService.logout(token) // primeiro logout — ok

            await expect(
                authService.logout(token), // segundo logout — deve falhar
            ).rejects.toThrow(UnauthorizedError)
        })
    })

    // ─────────────────────────────────────────────────────────────────────────
    // SUITE: forgotPassword
    // ─────────────────────────────────────────────────────────────────────────

    describe("forgotPassword", () => {
        it("deve criar um PasswordReset e chamar o serviço de e-mail para e-mail existente", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            await authService.forgotPassword({ email: "joao@example.com" })

            // Verificamos que o registro foi criado no banco
            const reset = await prismaTest.passwordReset.findFirst({
                where: { user: { email: "joao@example.com" } },
            })

            expect(reset).not.toBeNull()
            expect(reset?.usedAt).toBeNull()
            expect(reset?.expiresAt.getTime()).toBeGreaterThan(Date.now())

            // E que o serviço de e-mail foi chamado uma vez com o e-mail correto
            expect(mockSendResetEmail).toHaveBeenCalledTimes(1)
            expect(mockSendResetEmail).toHaveBeenCalledWith(
                "joao@example.com",
                expect.any(String), // o token UUID — não sabemos o valor exato
            )
        })

        // OWASP A04: o token enviado por e-mail não pode aparecer em claro
        // na coluna do banco — regressão do vazamento já corrigido. Mesmo
        // padrão do teste de senha em user.service.test.ts:87-101.
        it("deve armazenar o token como hash SHA-256, nunca em texto puro", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            await authService.forgotPassword({ email: "joao@example.com" })

            const rawToken = mockSendResetEmail.mock.calls[0]?.[1] as string

            const reset = await prismaTest.passwordReset.findFirst({
                where: { user: { email: "joao@example.com" } },
            })

            expect(reset?.token).toBeDefined()
            // Hash SHA-256 em hex tem sempre 64 caracteres.
            expect(reset?.token).toMatch(/^[0-9a-f]{64}$/)
            expect(reset?.token).toBe(hashToken(rawToken))
            // E jamais o valor puro que foi enviado no e-mail.
            expect(reset?.token).not.toBe(rawToken)
        })

        it("deve retornar sem erro para e-mail inexistente (user enumeration prevention)", async () => {
            // O serviço NUNCA deve lançar erro para e-mail não cadastrado.
            // Isso é crítico: se retornasse erro, um atacante poderia testar
            // e-mails em massa para descobrir quais estão cadastrados.
            await expect(
                authService.forgotPassword({ email: "fantasma@example.com" }),
            ).resolves.not.toThrow()

            // E o serviço de e-mail NÃO deve ter sido chamado
            expect(mockSendResetEmail).not.toHaveBeenCalled()
        })

        it("não deve criar PasswordReset nem enviar e-mail para uma conta de demonstração", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser({
                ...validUser,
                email: DEMO_RESIDENTIAL_EMAIL,
                cpf: "912.345.678-73",
            })

            await expect(
                authService.forgotPassword({ email: DEMO_RESIDENTIAL_EMAIL }),
            ).resolves.not.toThrow()

            const reset = await prismaTest.passwordReset.findFirst({
                where: { user: { email: DEMO_RESIDENTIAL_EMAIL } },
            })
            expect(reset).toBeNull()
            expect(mockSendResetEmail).not.toHaveBeenCalled()
        })
    })

    // ─────────────────────────────────────────────────────────────────────────
    // SUITE: resetPassword
    // ─────────────────────────────────────────────────────────────────────────

    describe("resetPassword", () => {
        // Helper: executa o fluxo de forgot→reset para reutilizar nos testes
        async function setupReset() {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            await authService.forgotPassword({ email: "joao@example.com" })

            // Capturamos o token gerado pelo forgotPassword via mock
            const resetToken = mockSendResetEmail.mock.calls[0]?.[1] as string
            return resetToken
        }

        it("deve alterar a senha e marcar o token como usado", async () => {
            const resetToken = await setupReset()

            await authService.resetPassword({
                token: resetToken,
                newPassword: "NovaSenhaForte@456",
            })

            // O registro de reset deve estar marcado como usado — buscado
            // pelo hash, já que a coluna nunca guarda o valor puro.
            const reset = await prismaTest.passwordReset.findFirst({
                where: { token: hashToken(resetToken) },
            })
            expect(reset?.usedAt).not.toBeNull()

            // E o usuário deve conseguir fazer login com a nova senha
            const loginResult = await loginAsSession({
                email: "joao@example.com",
                password: "NovaSenhaForte@456",
                channel: "WEB",
            })
            expect(loginResult.token).toBeDefined()
        })

        it("deve lançar BadRequestError para token inexistente", async () => {
            await expect(
                authService.resetPassword({
                    token: "token-que-nao-existe",
                    newPassword: "NovaSenhaForte@456",
                }),
            ).rejects.toThrow(BadRequestError)
        })

        it("deve lançar BadRequestError para token já utilizado", async () => {
            const resetToken = await setupReset()

            // Primeiro uso — ok
            await authService.resetPassword({
                token: resetToken,
                newPassword: "NovaSenhaForte@456",
            })

            // Segundo uso — deve falhar
            await expect(
                authService.resetPassword({
                    token: resetToken,
                    newPassword: "OutraSenhaForte@789",
                }),
            ).rejects.toThrow(BadRequestError)
        })

        it("deve lançar BadRequestError para token expirado", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            // Criamos manualmente um token já expirado (expiresAt no passado)
            // — a coluna guarda o hash, exatamente como resetPassword grava
            // de verdade; senão o teste passaria pelo motivo errado (token
            // "não encontrado" em vez de "expirado").
            const expiredToken = "token-expirado-para-teste"
            const user = await prismaTest.user.findUnique({
                where: { email: "joao@example.com" },
            })

            await prismaTest.passwordReset.create({
                data: {
                    userId: user!.id,
                    token: hashToken(expiredToken),
                    expiresAt: new Date(Date.now() - 1000), // 1 segundo no passado
                },
            })

            await expect(
                authService.resetPassword({
                    token: expiredToken,
                    newPassword: "NovaSenhaForte@456",
                }),
            ).rejects.toThrow(BadRequestError)
        })

        it("não deve aceitar nova senha que não atenda aos requisitos de força", async () => {
            const resetToken = await setupReset()

            await expect(
                authService.resetPassword({
                    token: resetToken,
                    newPassword: "fraca",
                }),
            ).rejects.toThrow()
        })
    })

    // ─────────────────────────────────────────────────────────────────────────
    // SUITE: MFA (A06/A07)
    // ─────────────────────────────────────────────────────────────────────────

    // Timeout maior que o default (5000ms) para todo o bloco — habilitar o
    // MFA hasheia 10 backup codes via bcrypt (BCRYPT_ROUNDS=12, ~100-300ms
    // cada) e alguns testes ainda comparam contra eles na desabilitação/
    // segundo fator do login, o que facilmente passa de 2-3s mesmo em
    // hardware razoável.
    describe("MFA", { timeout: 15000 }, () => {
        async function createUserAndGetId(): Promise<string> {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            const user = await userService.createUser(validUser)
            return user.id
        }

        // Conta de demonstração (ADR-0008) — usada pelos testes de
        // somente-leitura em verifyMfaSetup/disableMfa abaixo.
        async function createDemoUserAndGetId(): Promise<string> {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            const user = await userService.createUser({
                ...validUser,
                email: DEMO_RESIDENTIAL_EMAIL,
                cpf: "912.345.678-73",
            })
            return user.id
        }

        // Habilita o MFA de ponta a ponta (setup → verify) e devolve o
        // secret em texto claro + os backup codes — reaproveitado pelos
        // testes de login/disable, que precisam gerar códigos válidos.
        async function enableMfaForUser(userId: string) {
            const { secret } = await authService.setupMfa(validUser.email)
            const code = await generate({ secret })
            const { backupCodes } = await authService.verifyMfaSetup(userId, { secret, code })
            // O código que ativou o MFA não vale de novo, e os testes entram no
            // mesmo passo de 30 s: libera o passo como se ele já tivesse passado.
            await prismaTest.user.updateMany({ data: { mfaLastUsedStep: null } })
            return { secret, backupCodes }
        }

        describe("setupMfa", () => {
            it("gera um secret e um QR code, sem persistir nada ainda", async () => {
                const userId = await createUserAndGetId()

                const result = await authService.setupMfa(validUser.email)

                expect(result.secret).toBeTruthy()
                expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/)

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(false)
                expect(user?.mfaSecret).toBeNull()
            })
        })

        describe("verifyMfaSetup", () => {
            it("habilita o MFA e retorna backup codes quando o código é válido", async () => {
                const userId = await createUserAndGetId()
                const { secret } = await authService.setupMfa(validUser.email)
                const code = await generate({ secret })

                const result = await authService.verifyMfaSetup(userId, { secret, code })

                expect(result.backupCodes).toHaveLength(10)
                // Cada backup code é único
                expect(new Set(result.backupCodes).size).toBe(10)

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(true)
                expect(user?.mfaSecret).not.toBeNull()
                // O secret nunca é persistido em texto claro
                expect(user?.mfaSecret).not.toBe(secret)

                const storedCodes = await prismaTest.mfaBackupCode.findMany({ where: { userId } })
                expect(storedCodes).toHaveLength(10)
                expect(storedCodes.every((c) => c.usedAt === null)).toBe(true)
            })

            it("lança UnauthorizedError e não persiste nada para código inválido", async () => {
                const userId = await createUserAndGetId()
                const { secret } = await authService.setupMfa(validUser.email)

                await expect(
                    authService.verifyMfaSetup(userId, { secret, code: "000000" }),
                ).rejects.toThrow(UnauthorizedError)

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(false)
            })

            // Sem este guard (ADR-0008), uma sessão na conta demo poderia
            // habilitar MFA e sequestrá-la permanentemente.
            it("lança ForbiddenError e não habilita MFA numa conta de demonstração", async () => {
                const demoUserId = await createDemoUserAndGetId()
                const { secret } = await authService.setupMfa(DEMO_RESIDENTIAL_EMAIL)
                const code = await generate({ secret })

                await expect(
                    authService.verifyMfaSetup(demoUserId, { secret, code }),
                ).rejects.toThrow(ForbiddenError)

                const user = await prismaTest.user.findUnique({ where: { id: demoUserId } })
                expect(user?.mfaEnabled).toBe(false)
                expect(user?.mfaSecret).toBeNull()
            })

            // OWASP A07: reinscrever o segundo fator dá o mesmo resultado
            // prático de desabilitá-lo (expulsa o dono legítimo), mas não
            // exigia nada além de uma sessão válida — diferente de
            // `disableMfa`, que já exige senha+código. Este teste reproduz
            // o cenário e falha se o step-up for removido (DoD do
            // 05-security-standards.md).
            it("recusa reinscrição com BadRequestError quando o MFA já está habilitado (step-up)", async () => {
                const userId = await createUserAndGetId()
                const { secret: oldSecret } = await enableMfaForUser(userId)

                // Um segundo secret válido (gerado do zero, como um
                // atacante com sessão roubada faria) — mesmo com um código
                // TOTP correto para ELE, a reinscrição direta é recusada.
                const { secret: newSecret } = await authService.setupMfa(validUser.email)
                const newCode = await generate({ secret: newSecret })

                await expect(
                    authService.verifyMfaSetup(userId, { secret: newSecret, code: newCode }),
                ).rejects.toThrow(BadRequestError)

                // O fator antigo continua intacto — nada foi sobrescrito.
                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(true)
                const oldCode = await generate({ secret: oldSecret })
                const loginResult = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })
                if (!loginResult.mfaRequired) throw new Error("esperava mfaRequired:true")
                const session = await authService.completeMfaLogin({
                    mfaToken: loginResult.mfaToken,
                    code: oldCode,
                })
                expect(session.token).toBeTruthy()
            })

            // Purga de backup codes (A07): reinscrever via o caminho
            // correto (disable → setup) não pode deixar os códigos do lote
            // anterior utilizáveis.
            it("purga os backup codes do lote anterior ao reinscrever via disable → setup", async () => {
                const userId = await createUserAndGetId()
                const { secret, backupCodes: oldBackupCodes } = await enableMfaForUser(userId)
                const disableCode = await generate({ secret })

                await authService.disableMfa(userId, {
                    password: validUser.password,
                    code: disableCode,
                })
                await enableMfaForUser(userId) // reinscreve — novo secret, novos backup codes

                const loginResult = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })
                if (!loginResult.mfaRequired) throw new Error("esperava mfaRequired:true")

                await expect(
                    authService.completeMfaLogin({
                        mfaToken: loginResult.mfaToken,
                        code: oldBackupCodes[0]!,
                    }),
                ).rejects.toThrow(UnauthorizedError)
            })
        })

        describe("login com MFA habilitado", () => {
            it("retorna mfaRequired:true em vez de uma sessão, sem persistir AuthToken", async () => {
                const userId = await createUserAndGetId()
                await enableMfaForUser(userId)

                const result = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })

                expect(result.mfaRequired).toBe(true)
                if (!result.mfaRequired) throw new Error("esperava mfaRequired:true")
                expect(result.mfaToken).toBeTruthy()

                const tokens = await prismaTest.authToken.findMany({ where: { userId } })
                expect(tokens).toHaveLength(0)
            })

            it("continua lançando UnauthorizedError para senha errada antes de chegar no MFA", async () => {
                const userId = await createUserAndGetId()
                await enableMfaForUser(userId)

                await expect(
                    authService.login({
                        email: validUser.email,
                        password: "SenhaErrada@123",
                        channel: "WEB",
                    }),
                ).rejects.toThrow(UnauthorizedError)
            })
        })

        describe("completeMfaLogin", () => {
            async function getMfaToken(): Promise<{
                userId: string
                mfaToken: string
                secret: string
                backupCodes: string[]
            }> {
                const userId = await createUserAndGetId()
                const { secret, backupCodes } = await enableMfaForUser(userId)

                const result = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })
                if (!result.mfaRequired) throw new Error("esperava mfaRequired:true")

                return { userId, mfaToken: result.mfaToken, secret, backupCodes }
            }

            it("completa o login com um código TOTP válido e persiste a sessão", async () => {
                const { userId, mfaToken, secret } = await getMfaToken()
                const code = await generate({ secret })

                const session = await authService.completeMfaLogin({ mfaToken, code })

                expect(session.token).toBeTruthy()
                expect(session.channel).toBe("WEB")
                expect(session.userId).toBe(userId)

                const tokens = await prismaTest.authToken.findMany({ where: { userId } })
                expect(tokens).toHaveLength(1)
            })

            it("completa o login com um backup code válido e o marca como usado", async () => {
                const { userId, mfaToken, backupCodes } = await getMfaToken()
                const backupCode = backupCodes[0]!

                const session = await authService.completeMfaLogin({ mfaToken, code: backupCode })

                expect(session.token).toBeTruthy()

                // Exatamente 1 dos 10 backup codes foi consumido — os
                // outros 9 continuam disponíveis para uso futuro.
                const allCodes = await prismaTest.mfaBackupCode.findMany({ where: { userId } })
                const usedCodes = allCodes.filter((c) => c.usedAt !== null)
                expect(usedCodes).toHaveLength(1)
                expect(allCodes).toHaveLength(10)
            })

            it("lança UnauthorizedError para código inválido", async () => {
                const { mfaToken } = await getMfaToken()

                await expect(
                    authService.completeMfaLogin({ mfaToken, code: "000000" }),
                ).rejects.toThrow(UnauthorizedError)
            })

            it("lança UnauthorizedError para mfaToken inválido", async () => {
                await expect(
                    authService.completeMfaLogin({
                        mfaToken: "token.invalido.aqui",
                        code: "123456",
                    }),
                ).rejects.toThrow(UnauthorizedError)
            })

            it("não permite reutilizar o mesmo backup code duas vezes", async () => {
                const { mfaToken, backupCodes } = await getMfaToken()
                const backupCode = backupCodes[0]!

                await authService.completeMfaLogin({ mfaToken, code: backupCode })

                // Mesmo backup code, novo mfaToken (simula uma segunda tentativa de login)
                const secondLogin = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })
                if (!secondLogin.mfaRequired) throw new Error("esperava mfaRequired:true")

                await expect(
                    authService.completeMfaLogin({
                        mfaToken: secondLogin.mfaToken,
                        code: backupCode,
                    }),
                ).rejects.toThrow(UnauthorizedError)
            })
        })

        describe("disableMfa", () => {
            it("desabilita o MFA e remove os backup codes com senha+código corretos", async () => {
                const userId = await createUserAndGetId()
                const { secret } = await enableMfaForUser(userId)
                const code = await generate({ secret })

                await authService.disableMfa(userId, { password: validUser.password, code })

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(false)
                expect(user?.mfaSecret).toBeNull()

                const remainingCodes = await prismaTest.mfaBackupCode.findMany({
                    where: { userId },
                })
                expect(remainingCodes).toHaveLength(0)

                // Login deixa de exigir MFA
                const result = await authService.login({
                    email: validUser.email,
                    password: validUser.password,
                    channel: "WEB",
                })
                expect(result.mfaRequired).toBe(false)
            })

            it("também aceita um backup code válido para desabilitar", async () => {
                const userId = await createUserAndGetId()
                const { backupCodes } = await enableMfaForUser(userId)

                await authService.disableMfa(userId, {
                    password: validUser.password,
                    code: backupCodes[0]!,
                })

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(false)
            })

            // Defesa em profundidade (ADR-0008): mesmo que uma conta demo
            // chegue com MFA habilitado por fora do fluxo normal
            // (verifyMfaSetup já bloqueia a conta demo; isto simula um
            // estado legado/manual), disableMfa continua recusando.
            it("lança ForbiddenError ao tentar desabilitar MFA de uma conta de demonstração", async () => {
                const demoUserId = await createDemoUserAndGetId()
                const { secret } = await authService.setupMfa(DEMO_RESIDENTIAL_EMAIL)
                const { encryptMfaSecret } = await import("@/shared/crypto/mfaEncryption.js")
                await authRepository.setMfaSecret(demoUserId, encryptMfaSecret(secret))
                const code = await generate({ secret })

                await expect(
                    authService.disableMfa(demoUserId, { password: validUser.password, code }),
                ).rejects.toThrow(ForbiddenError)

                const user = await prismaTest.user.findUnique({ where: { id: demoUserId } })
                expect(user?.mfaEnabled).toBe(true)
            })

            it("lança ForbiddenError para senha incorreta, sem desabilitar o MFA", async () => {
                const userId = await createUserAndGetId()
                const { secret } = await enableMfaForUser(userId)
                const code = await generate({ secret })

                await expect(
                    authService.disableMfa(userId, { password: "SenhaErrada@123", code }),
                ).rejects.toThrow(ForbiddenError)

                const user = await prismaTest.user.findUnique({ where: { id: userId } })
                expect(user?.mfaEnabled).toBe(true)
            })

            it("lança ForbiddenError para código incorreto", async () => {
                const userId = await createUserAndGetId()
                await enableMfaForUser(userId)

                await expect(
                    authService.disableMfa(userId, {
                        password: validUser.password,
                        code: "000000",
                    }),
                ).rejects.toThrow(ForbiddenError)
            })

            it("lança BadRequestError quando o MFA não está habilitado", async () => {
                const userId = await createUserAndGetId()

                await expect(
                    authService.disableMfa(userId, {
                        password: validUser.password,
                        code: "123456",
                    }),
                ).rejects.toThrow(BadRequestError)
            })
        })
    })

    // ─── refresh (A06) ────────────────────────────────────────────────────────
    describe("refresh", () => {
        async function createUserAndLogin() {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)
            const result = await loginAsSession({
                email: validUser.email,
                password: validUser.password,
                channel: "WEB",
            })
            if (!result.refreshToken) throw new Error("refreshToken ausente no login WEB")
            return { sessionToken: result.token, rawRefreshToken: result.refreshToken }
        }

        it("emite novo JWT e novo refresh token, revogando o antigo", async () => {
            const { rawRefreshToken } = await createUserAndLogin()

            const renewed = await authService.refresh(
                rawRefreshToken,
                await csrfForRefresh(rawRefreshToken),
            )

            expect(renewed.token).toBeDefined()
            expect(renewed.refreshToken).toBeDefined()
            expect(renewed.channel).toBe("WEB")

            // Token antigo deve estar revogado e linkado ao novo
            const oldStored = await prismaTest.refreshToken.findUnique({
                where: { token: hashToken(rawRefreshToken) },
            })
            expect(oldStored?.revokedAt).not.toBeNull()
            expect(oldStored?.replacedByTokenId).not.toBeNull()
        })

        it("token rotacionado não pode ser usado novamente (fora da janela de graça)", async () => {
            const { rawRefreshToken } = await createUserAndLogin()

            // Primeira renovação (válida)
            await authService.refresh(rawRefreshToken, await csrfForRefresh(rawRefreshToken))

            // Força revokedAt para muito antes para sair da janela de graça
            await prismaTest.refreshToken.updateMany({
                where: { token: hashToken(rawRefreshToken) },
                data: { revokedAt: new Date(Date.now() - 60_000) },
            })

            // Reuso real: deve revogar tudo e lançar erro
            const auditSpy = vi.fn()
            await expect(
                authService.refresh(
                    rawRefreshToken,
                    await csrfForRefresh(rawRefreshToken),
                    auditSpy,
                ),
            ).rejects.toThrow(UnauthorizedError)
            // Todas as sessões revogadas
            const all = await prismaTest.refreshToken.findMany()
            expect(all.every((t) => t.revokedAt !== null)).toBe(true)
            // Função de auditoria chamada
            expect(auditSpy).toHaveBeenCalledOnce()
        })

        it.each([
            ["ligado", true, 1],
            ["desligado", false, 0],
        ])(
            "reuso na conta demo com o login de demonstração %s deixa %d outra(s) sessão(ões) de pé",
            async (_estado, demoLoginEnabled, sessoesDePe) => {
                const service = new AuthService(
                    authRepository,
                    mockSendResetEmail,
                    demoLoginEnabled,
                )
                const { UserService } = await import("@/modules/user/user.service.js")
                await new UserService(userRepository).createUser({
                    ...validUser,
                    email: DEMO_RESIDENTIAL_EMAIL,
                })
                const credentials = {
                    email: DEMO_RESIDENTIAL_EMAIL,
                    password: validUser.password,
                    channel: "WEB",
                }
                const stolen = await service.login(credentials)
                await service.login(credentials)
                if (stolen.mfaRequired || !stolen.refreshToken) throw new Error("sessão esperada")
                await service.refresh(
                    stolen.refreshToken,
                    await csrfForRefresh(stolen.refreshToken),
                )
                await prismaTest.refreshToken.update({
                    where: { token: hashToken(stolen.refreshToken) },
                    data: { revokedAt: new Date(Date.now() - 60_000) },
                })

                await expect(
                    service.refresh(stolen.refreshToken, await csrfForRefresh(stolen.refreshToken)),
                ).rejects.toThrow(UnauthorizedError)

                expect(await prismaTest.refreshToken.count({ where: { revokedAt: null } })).toBe(
                    sessoesDePe,
                )
                expect(await prismaTest.authToken.count({ where: { revokedAt: null } })).toBe(
                    sessoesDePe,
                )
            },
        )

        it("dentro da janela de graça (multi-aba), aceita token recentemente rotacionado sem segunda rotação", async () => {
            const { rawRefreshToken } = await createUserAndLogin()

            // Primeira renovação (normal)
            await authService.refresh(rawRefreshToken, await csrfForRefresh(rawRefreshToken))

            // Não move o revokedAt — permanece dentro da janela de graça
            const auditSpy = vi.fn()
            const renewed2 = await authService.refresh(
                rawRefreshToken,
                await csrfForRefresh(rawRefreshToken),
                auditSpy,
            )

            expect(renewed2.token).toBeDefined()
            // Auditoria de reuso NÃO deve ter sido chamada
            expect(auditSpy).not.toHaveBeenCalled()
        })

        it("token revogado sem substituto (logout, encerramento de sessão) dá 401 sem derrubar as outras sessões", async () => {
            const { rawRefreshToken } = await createUserAndLogin()
            const other = await loginAsSession({
                email: validUser.email,
                password: validUser.password,
                channel: "WEB",
            })
            await prismaTest.refreshToken.updateMany({
                where: { token: hashToken(rawRefreshToken) },
                data: { revokedAt: new Date(Date.now() - 60_000) },
            })

            const auditSpy = vi.fn()
            await expect(
                authService.refresh(
                    rawRefreshToken,
                    await csrfForRefresh(rawRefreshToken),
                    auditSpy,
                ),
            ).rejects.toThrow(UnauthorizedError)

            expect(auditSpy).toHaveBeenCalledOnce()
            expect(auditSpy).toHaveBeenCalledWith(expect.any(String), "REVOKED")
            const otherRefresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(other.refreshToken!) },
            })
            expect(otherRefresh.revokedAt).toBeNull()
        })

        it("depois do logout, o token rotacionado há instantes não reabre a sessão (janela de graça)", async () => {
            const { rawRefreshToken } = await createUserAndLogin()
            const renewed = await authService.refresh(
                rawRefreshToken,
                await csrfForRefresh(rawRefreshToken),
            )
            await authService.logout(renewed.token, renewed.refreshToken!)

            const auditSpy = vi.fn()
            await expect(
                authService.refresh(
                    rawRefreshToken,
                    await csrfForRefresh(rawRefreshToken),
                    auditSpy,
                ),
            ).rejects.toThrow(UnauthorizedError)

            expect(
                await prismaTest.refreshToken.count({
                    where: { revokedAt: null, expiresAt: { gt: new Date() } },
                }),
            ).toBe(0)
            expect(auditSpy).toHaveBeenCalledOnce()
            expect(auditSpy).toHaveBeenCalledWith(expect.any(String), "REVOKED")
        })

        it("lança UnauthorizedError para token inexistente", async () => {
            await expect(
                authService.refresh("token-invalido", await csrfForRefresh("token-invalido")),
            ).rejects.toThrow(UnauthorizedError)
        })

        it("lança UnauthorizedError para token expirado (sem revogação em cascata)", async () => {
            const { rawRefreshToken } = await createUserAndLogin()

            // Move expiresAt para o passado
            await prismaTest.refreshToken.updateMany({
                where: { token: hashToken(rawRefreshToken) },
                data: { expiresAt: new Date(Date.now() - 1000) },
            })

            const auditSpy = vi.fn()
            await expect(
                authService.refresh(
                    rawRefreshToken,
                    await csrfForRefresh(rawRefreshToken),
                    auditSpy,
                ),
            ).rejects.toThrow(UnauthorizedError)
            // Expiração natural não dispara revogação em cascata
            expect(auditSpy).not.toHaveBeenCalled()
        })

        it("logout revoga também o refresh token quando presente", async () => {
            const { sessionToken, rawRefreshToken } = await createUserAndLogin()

            await authService.logout(sessionToken, rawRefreshToken)

            const refreshStored = await prismaTest.refreshToken.findUnique({
                where: { token: hashToken(rawRefreshToken) },
            })
            expect(refreshStored?.revokedAt).not.toBeNull()
        })

        it("login WEB retorna refreshToken; login MOBILE retorna null", async () => {
            const { UserService } = await import("@/modules/user/user.service.js")
            const userService = new UserService(userRepository)
            await userService.createUser(validUser)

            const webResult = await loginAsSession({
                email: validUser.email,
                password: validUser.password,
                channel: "WEB",
            })
            const mobileResult = await loginAsSession({
                email: validUser.email,
                password: validUser.password,
                channel: "MOBILE",
            })

            expect(webResult.refreshToken).not.toBeNull()
            expect(mobileResult.refreshToken).toBeNull()
        })
    })

    // ─── sessão: id, dispositivo e origem ─────────────────────────────────────
    describe("sessão (sessionId, dispositivo e origem)", () => {
        const chromeWindows =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        const firefoxMac =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0"
        const contextA = { ipAddress: "203.0.113.34", userAgent: chromeWindows }
        const contextB = { ipAddress: "198.51.100.9", userAgent: firefoxMac }

        async function createUser() {
            const { UserService } = await import("@/modules/user/user.service.js")
            await new UserService(userRepository).createUser(validUser)
        }

        const credentials = (channel: "WEB" | "MOBILE") => ({
            email: validUser.email,
            password: validUser.password,
            channel,
        })

        it("login WEB liga o JWT de acesso e o refresh token pelo mesmo sessionId", async () => {
            await createUser()
            const result = await loginAsSession(credentials("WEB"))
            if (!result.refreshToken) throw new Error("refreshToken ausente")

            const auth = await prismaTest.authToken.findUniqueOrThrow({
                where: { token: hashToken(result.token) },
            })
            const refresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(result.refreshToken) },
            })

            expect(auth.sessionId).toBe(refresh.sessionId)
            expect(auth.sessionId).toMatch(/^[0-9a-f-]{36}$/)
        })

        it("guarda só o rótulo reduzido e o IP mascarado, nunca o user-agent nem o IP brutos", async () => {
            await createUser()
            const result = await authService.login(credentials("WEB"), contextA)
            if (result.mfaRequired || !result.refreshToken) throw new Error("sessão esperada")

            const refresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(result.refreshToken) },
            })

            expect(refresh.deviceLabel).toBe("Chrome · Windows")
            expect(refresh.origin).toBe("203.0.xx.xx")
            const stored = JSON.stringify(refresh)
            expect(stored).not.toContain("203.0.113.34")
            expect(stored).not.toContain("AppleWebKit")
        })

        it("login MOBILE guarda dispositivo e origem no AuthToken", async () => {
            await createUser()
            const result = await authService.login(credentials("MOBILE"), contextB)
            if (result.mfaRequired) throw new Error("sessão esperada")

            const auth = await prismaTest.authToken.findUniqueOrThrow({
                where: { token: hashToken(result.token) },
            })

            expect(auth.deviceLabel).toBe("Firefox · macOS")
            expect(auth.origin).toBe("198.51.xx.xx")
        })

        it("sem contexto da requisição, dispositivo e origem ficam nulos (nunca inventados)", async () => {
            await createUser()
            const result = await loginAsSession(credentials("WEB"))
            if (!result.refreshToken) throw new Error("refreshToken ausente")

            const refresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(result.refreshToken) },
            })

            expect(refresh.deviceLabel).toBe("Navegador")
            expect(refresh.origin).toBeNull()
        })

        it("cada login abre uma sessão diferente", async () => {
            await createUser()
            await loginAsSession(credentials("WEB"))
            await loginAsSession(credentials("WEB"))

            const sessionIds = (await prismaTest.refreshToken.findMany()).map((t) => t.sessionId)

            expect(new Set(sessionIds).size).toBe(2)
        })

        it("o refresh mantém o sessionId e atualiza dispositivo e origem para os do último acesso", async () => {
            await createUser()
            const login = await authService.login(credentials("WEB"), contextA)
            if (login.mfaRequired || !login.refreshToken) throw new Error("sessão esperada")

            const renewed = await authService.refresh(
                login.refreshToken,
                await csrfForRefresh(login.refreshToken),
                undefined,
                contextB,
            )
            if (!renewed.refreshToken) throw new Error("refreshToken ausente")

            const before = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(login.refreshToken) },
            })
            const after = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(renewed.refreshToken) },
            })
            const newAuth = await prismaTest.authToken.findUniqueOrThrow({
                where: { token: hashToken(renewed.token) },
            })

            expect(after.sessionId).toBe(before.sessionId)
            expect(newAuth.sessionId).toBe(before.sessionId)
            expect(after.deviceLabel).toBe("Firefox · macOS")
            expect(after.origin).toBe("198.51.xx.xx")
        })

        it("dentro da janela de graça, o token emitido continua na mesma sessão", async () => {
            await createUser()
            const login = await authService.login(credentials("WEB"), contextA)
            if (login.mfaRequired || !login.refreshToken) throw new Error("sessão esperada")

            await authService.refresh(login.refreshToken, await csrfForRefresh(login.refreshToken))
            const graced = await authService.refresh(
                login.refreshToken,
                await csrfForRefresh(login.refreshToken),
            )
            if (!graced.refreshToken) throw new Error("refreshToken ausente")

            const original = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(login.refreshToken) },
            })
            const parallel = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(graced.refreshToken) },
            })

            expect(parallel.sessionId).toBe(original.sessionId)
        })

        it("o token substituído na rotação deixa de guardar dispositivo e origem", async () => {
            await createUser()
            const login = await authService.login(credentials("WEB"), contextA)
            if (login.mfaRequired || !login.refreshToken) throw new Error("sessão esperada")

            await authService.refresh(
                login.refreshToken,
                await csrfForRefresh(login.refreshToken),
                undefined,
                contextB,
            )

            const replaced = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(login.refreshToken) },
            })
            const current = await prismaTest.refreshToken.findFirstOrThrow({
                where: { revokedAt: null },
            })
            expect(replaced.deviceLabel).toBeNull()
            expect(replaced.origin).toBeNull()
            expect(current.deviceLabel).toBe("Firefox · macOS")
            expect(current.origin).toBe("198.51.xx.xx")
        })

        it("o logout revoga todos os refresh tokens vigentes da sessão, inclusive o da janela de graça", async () => {
            await createUser()
            const login = await authService.login(credentials("WEB"), contextA)
            if (login.mfaRequired || !login.refreshToken) throw new Error("sessão esperada")
            const first = await authService.refresh(
                login.refreshToken,
                await csrfForRefresh(login.refreshToken),
            )
            // Segunda renovação com o mesmo token, dentro da graça: cria um refresh paralelo.
            await authService.refresh(login.refreshToken, await csrfForRefresh(login.refreshToken))
            if (!first.refreshToken) throw new Error("refreshToken ausente")

            await authService.logout(first.token, first.refreshToken)

            expect(
                await prismaTest.refreshToken.count({
                    where: { revokedAt: null, expiresAt: { gt: new Date() } },
                }),
            ).toBe(0)
        })

        it("o logout não revoga refresh tokens de outra sessão do mesmo usuário", async () => {
            await createUser()
            const mine = await authService.login(credentials("WEB"), contextA)
            const other = await authService.login(credentials("WEB"), contextB)
            if (mine.mfaRequired || other.mfaRequired || !mine.refreshToken || !other.refreshToken)
                throw new Error("sessões esperadas")

            await authService.logout(mine.token, mine.refreshToken)

            const otherRefresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { token: hashToken(other.refreshToken) },
            })
            expect(otherRefresh.revokedAt).toBeNull()
        })

        it("o banco gera o sessionId quando o insert não o informa (backend da versão anterior)", async () => {
            await createUser()
            const user = await prismaTest.user.findFirstOrThrow()

            await prismaTest.$executeRaw`INSERT INTO "auth_tokens" ("id", "userId", "token", "channel", "expiresAt")
                VALUES ('legacy-auth', ${user.id}, 'legacy-auth-hash', 'WEB', NOW() + interval '1 hour')`
            await prismaTest.$executeRaw`INSERT INTO "refresh_tokens" ("id", "userId", "token", "expiresAt")
                VALUES ('legacy-refresh', ${user.id}, 'legacy-refresh-hash', NOW() + interval '1 day')`

            const auth = await prismaTest.authToken.findUniqueOrThrow({
                where: { id: "legacy-auth" },
            })
            const refresh = await prismaTest.refreshToken.findUniqueOrThrow({
                where: { id: "legacy-refresh" },
            })
            expect(auth.sessionId).toMatch(/^[0-9a-f-]{36}$/)
            expect(refresh.sessionId).toMatch(/^[0-9a-f-]{36}$/)
            expect(auth.deviceLabel).toBeNull()
            expect(refresh.origin).toBeNull()
        })
    })
})

describe("AuthService — resposta não revela se a conta existe", () => {
    it("compara a senha contra um hash mesmo sem conta para o e-mail", async () => {
        const compare = vi.spyOn(bcrypt, "compare")

        await expect(
            authService.login({ email: "fantasma@example.com", password: "x", channel: "WEB" }),
        ).rejects.toThrow(UnauthorizedError)

        expect(compare).toHaveBeenCalledOnce()
        compare.mockRestore()
    })

    it("forgotPassword não espera o envio do e-mail", async () => {
        await new UserService(userRepository).createUser(validUser)
        const neverSends = vi.fn(() => new Promise<void>(() => {}))
        const service = new AuthService(authRepository, neverSends)

        await service.forgotPassword({ email: validUser.email })

        expect(neverSends).toHaveBeenCalledOnce()
    })

    it("forgotPassword não falha quando o envio do e-mail falha", async () => {
        await new UserService(userRepository).createUser(validUser)
        const fails = vi.fn().mockRejectedValue(new Error("smtp fora"))
        const service = new AuthService(authRepository, fails)

        await expect(service.forgotPassword({ email: validUser.email })).resolves.toBeUndefined()
    })
})

describe("AuthService — token intermediário do MFA", () => {
    it("recusa um mfaToken assinado sem emissor e audiência", async () => {
        const forged = jwt.sign(
            { purpose: "mfa-pending", userId: "qualquer", channel: "WEB" },
            env.JWT_SECRET,
        )
        const findUser = vi.spyOn(authRepository, "findUserByIdWithPassword")

        await expect(
            authService.completeMfaLogin({ mfaToken: forged, code: "000000" }),
        ).rejects.toThrow("Sessão de MFA inválida ou expirada")

        expect(findUser).not.toHaveBeenCalled()
        findUser.mockRestore()
    })
})
