import { describe, it, expect, beforeEach, afterAll, vi } from "vitest"
import request from "supertest"
import { createApp } from "@/app.js"
import { prismaHttpTest } from "@/shared/test/prisma-http-test.js"
import { cleanHttpDatabase } from "@/shared/test/clean-http-database.js"
import { CURRENT_CONSENT_VERSION } from "@/shared/legal/consentVersion.js"

// Nota: generateTestToken foi REMOVIDO propositalmente.
// O novo middleware authenticate consulta o banco para verificar se o token
// foi emitido via login real. Tokens gerados artificialmente nao existem na
// tabela auth_tokens e sao rejeitados com 401.
// Usar login real via POST /api/auth/login melhora a qualidade dos testes:
// eles agora cobrem o fluxo completo de autenticacao, nao um atalho artificial.

// Mocks de e-mail — sem isso, PUT /api/users/:id com troca de e-mail
// tentaria enviar e-mail de verdade via nodemailer (SMTP_HOST fake do .env
// de dev) durante os testes HTTP.
const mockSendEmailChangeConfirmation = vi.fn().mockResolvedValue(undefined)
const mockSendEmailChangedNotice = vi.fn().mockResolvedValue(undefined)

const app = createApp({
    prismaClient: prismaHttpTest,
    sendEmailChangeConfirmation: mockSendEmailChangeConfirmation,
    sendEmailChangedNotice: mockSendEmailChangedNotice,
})

// --- Dados de apoio ---

const validIndividualBody = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL",
    acceptedTerms: true,
    firstName: "Joao",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

const validCompanyBody = {
    email: "contato@empresa.com",
    password: "SenhaForte@12345",
    userType: "COMPANY",
    acceptedTerms: true,
    companyName: "Empresa Ltda",
    cnpj: "11.222.333/0001-81",
}

// --- Helper de autenticacao ---

// Cria um usuario e faz login, retornando o userId e o token JWT real.
// Substituiu generateTestToken: o token agora existe na tabela auth_tokens.
// channel: "MOBILE" porque este teste só precisa de um Bearer token para
// autenticar via header — WEB não devolve token no body (cookie httpOnly).
async function registerAndLogin(body = validIndividualBody) {
    const createRes = await request(app).post("/api/users").send(body)
    const userId = createRes.body.data.id as string

    const loginRes = await request(app).post("/api/auth/login").send({
        email: body.email,
        password: body.password,
        channel: "MOBILE",
    })
    const token = loginRes.body.data.token as string

    return { userId, token }
}

// --- Setup e Teardown ---

beforeEach(async () => {
    await cleanHttpDatabase()
    vi.clearAllMocks()
})

afterAll(async () => {
    await prismaHttpTest.$disconnect()
})

// ---
// POST /api/users
// ---

describe("POST /api/users", () => {
    it("deve criar um usuario pessoa fisica e retornar 201", async () => {
        const response = await request(app).post("/api/users").send(validIndividualBody)

        expect(response.status).toBe(201)
        expect(response.body.status).toBe("success")
        expect(response.body.data.email).toBe("joao@example.com")
        expect(response.body.data.userType).toBe("INDIVIDUAL")
        expect(response.body.data).not.toHaveProperty("password")
    })

    it("deve registrar consentedAt e consentVersion ao criar o usuario (LGPD Art. 7º/8º)", async () => {
        const response = await request(app).post("/api/users").send(validIndividualBody)

        expect(response.status).toBe(201)
        expect(response.body.data.consentedAt).not.toBeNull()
        expect(new Date(response.body.data.consentedAt).getTime()).toBeLessThanOrEqual(Date.now())
        // Comparado com a constante, não com um literal: o que importa é que
        // a versão VIGENTE foi registrada. Fixar "1.0" aqui faria o teste
        // quebrar a cada publicação de nova versão dos documentos legais.
        expect(response.body.data.consentVersion).toBe(CURRENT_CONSENT_VERSION)
    })

    it("deve retornar 422 quando acceptedTerms nao for enviado", async () => {
        const { acceptedTerms: _acceptedTerms, ...bodyWithoutConsent } = validIndividualBody

        const response = await request(app).post("/api/users").send(bodyWithoutConsent)

        expect(response.status).toBe(422)
        expect(response.body.status).toBe("error")
    })

    it("deve retornar 422 quando acceptedTerms for false", async () => {
        const response = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, acceptedTerms: false })

        expect(response.status).toBe(422)
    })

    it("deve criar um usuario pessoa juridica e retornar 201", async () => {
        const response = await request(app).post("/api/users").send(validCompanyBody)

        expect(response.status).toBe(201)
        expect(response.body.data.userType).toBe("COMPANY")
        expect(response.body.data.companyName).toBe("Empresa Ltda")
        expect(response.body.data).not.toHaveProperty("password")
    })

    it("deve retornar 422 para dados invalidos (e-mail malformado)", async () => {
        const response = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, email: "nao-e-um-email" })

        expect(response.status).toBe(422)
        expect(response.body.status).toBe("error")
    })

    it("deve retornar 422 quando CPF for invalido", async () => {
        const response = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, cpf: "111.111.111-11" })

        expect(response.status).toBe(422)
    })

    it("deve retornar 422 quando senha nao atender os requisitos minimos", async () => {
        const response = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, password: "123" })

        expect(response.status).toBe(422)
    })

    it("deve retornar 409 ao tentar cadastrar e-mail ja existente", async () => {
        await request(app).post("/api/users").send(validIndividualBody)

        const response = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, cpf: "310.037.856-38" })

        expect(response.status).toBe(409)
        expect(response.body.status).toBe("error")
    })

    // Mensagem genérica: a resposta não deve indicar qual documento colidiu
    // (e-mail x CPF), senão um visitante consegue sondar um CPF alheio
    // específico por tentativa e erro via 409.
    it("deve retornar a mesma mensagem genérica para conflito de e-mail e de CPF", async () => {
        await request(app).post("/api/users").send(validIndividualBody)

        const emailConflict = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, cpf: "310.037.856-38" })
        const cpfConflict = await request(app)
            .post("/api/users")
            .send({ ...validIndividualBody, email: "outro@example.com" })

        expect(emailConflict.body.message).toBeDefined()
        expect(emailConflict.body.message).toBe(cpfConflict.body.message)
    })

    it("deve retornar 422 quando pessoa fisica nao informar CPF", async () => {
        const { cpf: _cpf, ...bodyWithoutCpf } = validIndividualBody

        const response = await request(app).post("/api/users").send(bodyWithoutCpf)

        expect(response.status).toBe(422)
    })
})

// ---
// GET /api/users/:id
// ---

describe("GET /api/users/:id", () => {
    it("deve retornar 200 com os dados do usuario autenticado", async () => {
        const { userId, token } = await registerAndLogin()

        const response = await request(app)
            .get(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(200)
        expect(response.body.data.id).toBe(userId)
        expect(response.body.data).not.toHaveProperty("password")
    })

    it("deve retornar 401 quando nao houver token", async () => {
        const response = await request(app).get("/api/users/00000000-0000-0000-0000-000000000000")

        expect(response.status).toBe(401)
    })

    it("deve retornar 403 quando tentar acessar perfil de outro usuario", async () => {
        const { token } = await registerAndLogin()

        const response = await request(app)
            .get("/api/users/00000000-0000-0000-0000-000000000002")
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(403)
    })

    it("deve retornar 401 quando o usuario foi deletado e o token foi cascateado", async () => {
        // Este teste verifica um comportamento de seguranca importante:
        // o schema define onDelete: Cascade em AuthToken -> User, entao ao deletar
        // um usuario todos os seus tokens sao removidos do banco automaticamente.
        // Qualquer requisicao subsequente com esse token recebe 401 -- o middleware
        // nao encontra o registro em auth_tokens e rejeita a requisicao.
        //
        // Analogia: ao encerrar uma conta bancaria, todos os cartoes vinculados sao
        // cancelados automaticamente. Usar o cartao depois disso resulta em recusa
        // imediata -- o cartao pode ser fisicamente valido, mas o sistema ja nao o reconhece.
        //
        // O cenario "token valido mas usuario ausente no service resultando em 404"
        // ja e coberto pelos testes de servico (user.service.test.ts), onde controlamos
        // o banco diretamente sem o middleware no caminho.
        const { userId, token } = await registerAndLogin()

        await prismaHttpTest.user.delete({ where: { id: userId } })

        const response = await request(app)
            .get(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).toBe(401)
    })
})

// ---
// PUT /api/users/:id
// ---

describe("PUT /api/users/:id", () => {
    it("deve atualizar os dados do usuario e retornar 200", async () => {
        const { userId, token } = await registerAndLogin()

        const response = await request(app)
            .put(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ firstName: "Carlos", lastName: "Souza" })

        expect(response.status).toBe(200)
        expect(response.body.data.firstName).toBe("Carlos")
        expect(response.body.data.lastName).toBe("Souza")
    })

    it("deve retornar 401 quando nao houver token", async () => {
        const response = await request(app)
            .put("/api/users/00000000-0000-0000-0000-000000000000")
            .send({ firstName: "Carlos" })

        expect(response.status).toBe(401)
    })

    it("deve retornar 409 ao tentar atualizar para um e-mail ja existente", async () => {
        const { userId: firstId, token } = await registerAndLogin()

        await request(app)
            .post("/api/users")
            .send({ ...validCompanyBody, email: "segundo@example.com" })

        const response = await request(app)
            .put(`/api/users/${firstId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                email: "segundo@example.com",
                currentPassword: validIndividualBody.password,
            })

        expect(response.status).toBe(409)
    })

    // Troca de e-mail exige senha atual + confirmação — não é mais
    // efetivada na hora.
    describe("troca de e-mail", () => {
        it("deve retornar 422 quando o e-mail muda sem currentPassword", async () => {
            const { userId, token } = await registerAndLogin()

            const response = await request(app)
                .put(`/api/users/${userId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ email: "novo@example.com" })

            expect(response.status).toBe(422)
        })

        it("deve retornar 403 para currentPassword incorreto", async () => {
            const { userId, token } = await registerAndLogin()

            const response = await request(app)
                .put(`/api/users/${userId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ email: "novo@example.com", currentPassword: "SenhaErrada@123" })

            expect(response.status).toBe(403)
        })

        it("com senha correta: 200, e-mail no banco continua o antigo, e existe um pedido pendente", async () => {
            const { userId, token } = await registerAndLogin()

            const response = await request(app)
                .put(`/api/users/${userId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({
                    email: "novo@example.com",
                    currentPassword: validIndividualBody.password,
                })

            expect(response.status).toBe(200)
            // A resposta não deve trazer o e-mail novo — só é efetivado após
            // confirmação (POST /api/auth/confirm-email-change).
            expect(response.body.data.email).toBe(validIndividualBody.email)

            const userInDb = await prismaHttpTest.user.findUnique({ where: { id: userId } })
            expect(userInDb?.email).toBe(validIndividualBody.email)

            const pendingChange = await prismaHttpTest.emailChange.findFirst({
                where: { userId, newEmail: "novo@example.com" },
            })
            expect(pendingChange).not.toBeNull()
            expect(mockSendEmailChangeConfirmation).toHaveBeenCalledWith(
                "novo@example.com",
                expect.any(String),
            )
            expect(mockSendEmailChangedNotice).toHaveBeenCalledWith(
                validIndividualBody.email,
                "novo@example.com",
            )
        })
    })
})

// ---
// DELETE /api/users/:id
// ---

describe("DELETE /api/users/:id", () => {
    it("deve deletar o usuario e retornar 204", async () => {
        const { userId, token } = await registerAndLogin()

        const response = await request(app)
            .delete(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ password: validIndividualBody.password })

        expect(response.status).toBe(204)

        // Confirmamos que o usuario foi removido tentando fazer login com suas credenciais.
        // Apos o delete, o usuario nao existe mais no banco -- as credenciais sao invalidas.
        // Esta abordagem e mais correta do que tentar reutilizar o token, porque o
        // onDelete: Cascade remove o token junto com o usuario, resultando em 401 ao inves
        // de 404 se tentassemos usar o token antigo. O login testa o que realmente importa:
        // o usuario de fato deixou de existir no sistema.
        const loginResponse = await request(app).post("/api/auth/login").send({
            email: validIndividualBody.email,
            password: validIndividualBody.password,
            channel: "WEB",
        })

        expect(loginResponse.status).toBe(401)
    })

    it("deve retornar 401 quando nao houver token", async () => {
        const response = await request(app).delete(
            "/api/users/00000000-0000-0000-0000-000000000000",
        )

        expect(response.status).toBe(401)
    })
})

// ---
// Audit log (A09): USER_CREATE/UPDATE/DELETE + ACCESS_DENIED
// ---

describe("Audit log", () => {
    it("registra USER_CREATE/SUCCESS ao cadastrar", async () => {
        const response = await request(app).post("/api/users").send(validIndividualBody)

        const logs = await prismaHttpTest.auditLog.findMany({ where: { action: "USER_CREATE" } })
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({
            action: "USER_CREATE",
            outcome: "SUCCESS",
            resourceType: "User",
            resourceId: response.body.data.id,
            userId: response.body.data.id,
        })
    })

    it("registra USER_UPDATE/SUCCESS com os nomes dos campos alterados (não os valores)", async () => {
        const { userId, token } = await registerAndLogin()

        await request(app)
            .put(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ firstName: "Carlos", lastName: "Souza" })

        const logs = await prismaHttpTest.auditLog.findMany({ where: { action: "USER_UPDATE" } })
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({
            outcome: "SUCCESS",
            resourceType: "User",
            resourceId: userId,
        })
        expect((logs[0]?.metadata as { fields?: string[] } | null)?.fields).toEqual(
            expect.arrayContaining(["firstName", "lastName"]),
        )
    })

    it("registra USER_DELETE/SUCCESS com userId null (a conta já não existe)", async () => {
        const { userId, token } = await registerAndLogin()

        await request(app)
            .delete(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ password: validIndividualBody.password })

        const logs = await prismaHttpTest.auditLog.findMany({ where: { action: "USER_DELETE" } })
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({
            outcome: "SUCCESS",
            resourceType: "User",
            resourceId: userId,
            userId: null,
        })
    })

    it("registra ACCESS_DENIED ao tentar acessar perfil de outro usuário (403)", async () => {
        const { userId, token } = await registerAndLogin()

        await request(app)
            .get("/api/users/00000000-0000-0000-0000-000000000002")
            .set("Authorization", `Bearer ${token}`)

        const logs = await prismaHttpTest.auditLog.findMany({ where: { action: "ACCESS_DENIED" } })
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({
            action: "ACCESS_DENIED",
            outcome: "FAILURE",
            userId,
            resourceType: "users",
        })
    })
})
