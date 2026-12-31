import { lockUserSessions } from "@/shared/database/lockUserSessions.js"
import { Prisma, PrismaClient, Role } from "@/generated/prisma/client.js"
import { withPurgeTimeout } from "@/shared/database/withPurgeTimeout.js"

// Retornado pelo findActiveToken — usado tanto no middleware de autenticação
// quanto no service de logout para verificar se o token é válido.
// `user.role` (RBAC) é lido junto nesta mesma query — o middleware
// authenticate já fazia este lookup por requisição para validar o token;
// alargar o select evita uma segunda query só para saber a role, e garante
// que ela é sempre lida fresca do banco (nunca um claim do JWT).
export type ActiveToken = {
    id: string
    userId: string
    sessionId: string
    revokedAt: Date | null
    expiresAt: Date | null
    user: { role: Role }
}

const NO_MFA_LOCKOUT = { mfaFailedAttempts: 0, mfaLockoutLevel: 0, mfaLockedUntil: null }

/** As credenciais que um login conferiu e que precisam continuar valendo na emissão. */
export type LoginProof = { kind: "login"; email: string; passwordHash: string }

/**
 * O que autoriza emitir tokens, conferido de novo na transação que os grava:
 * no login, a senha e o e-mail não mudaram; na rotação e na janela de graça
 * (duas abas renovando quase juntas, sem token a trocar), a sessão continua
 * viva.
 */
export type SessionProof =
    LoginProof | { kind: "rotation"; replacesTokenId: string } | { kind: "grace" }

/** Acesso a dados de autenticação, sessão, MFA e recuperação de conta persistidos. */
export class AuthRepository {
    /**
     * @param prisma - Cliente Prisma usado para todas as queries do módulo.
     * @param onSessionsRevoked - Aviso, já com a revogação gravada, de que o
     * usuário perdeu uma ou mais sessões; sem a lista, todas.
     */
    constructor(
        private readonly prisma: PrismaClient,
        private readonly onSessionsRevoked: (
            userId: string,
            sessionIds?: string[],
        ) => void = () => {},
    ) {}

    /**
     * Grava o token de um login mobile, se as credenciais conferidas ainda
     * valem.
     *
     * @param data - Dados da sessão a persistir.
     * @param data.userId - Id do usuário dono da sessão.
     * @param data.token - Hash do JWT emitido (nunca o token em claro).
     * @param data.expiresAt - Expiração do token.
     * @param data.sessionId - Sessão a que o token pertence.
     * @param data.deviceLabel - Rótulo reduzido do dispositivo.
     * @param data.origin - IP mascarado.
     * @param data.proof - Credenciais conferidas no login.
     * @returns `false` se a senha ou o e-mail mudaram, e nada é criado.
     */
    async createMobileToken(data: {
        userId: string
        token: string
        expiresAt: Date
        sessionId: string
        deviceLabel: string | null
        origin: string | null
        proof: LoginProof
    }): Promise<boolean> {
        const { proof, ...token } = data
        return this.prisma.$transaction(async (tx) => {
            if (!(await this.isStillAllowed(tx, token, proof, new Date()))) return false
            await tx.authToken.create({ data: { ...token, channel: "MOBILE" } })
            return true
        })
    }

    // Bloqueia o usuário antes de conferir, para uma revogação não passar entre
    // a conferência e a gravação.
    private async isStillAllowed(
        tx: Prisma.TransactionClient,
        { userId, sessionId }: { userId: string; sessionId: string },
        proof: SessionProof,
        now: Date,
    ): Promise<boolean> {
        await lockUserSessions(tx, userId)
        const matches =
            proof.kind === "login"
                ? await tx.user.count({
                      where: { id: userId, email: proof.email, password: proof.passwordHash },
                  })
                : await tx.refreshToken.count({
                      where: { userId, sessionId, revokedAt: null, expiresAt: { gt: now } },
                  })
        return matches > 0
    }

    /**
     * Busca uma sessão pelo hash do token, junto com a role atual do
     * usuário (RBAC lido sempre fresco do banco, nunca de um claim do JWT).
     *
     * @param token - Hash do JWT de sessão.
     * @returns A sessão encontrada, ou `null` se o token não existe.
     */
    async findActiveToken(token: string): Promise<ActiveToken | null> {
        return this.prisma.authToken.findUnique({
            where: { token },
            select: {
                id: true,
                userId: true,
                sessionId: true,
                revokedAt: true,
                expiresAt: true,
                user: { select: { role: true } },
            },
        })
    }

    /**
     * Persiste um pedido de redefinição de senha, se o e-mail informado ainda
     * é o da conta.
     *
     * @param data - Dados do pedido de reset.
     * @param data.userId - Id do usuário que solicitou o reset.
     * @param data.email - Endereço para o qual o link será enviado.
     * @param data.token - Hash do token de reset (nunca o valor em claro).
     * @param data.expiresAt - Expiração do pedido de reset.
     * @returns `false` se o e-mail da conta mudou, e nada é criado.
     */
    async createPasswordReset(data: {
        userId: string
        email: string
        token: string
        expiresAt: Date
    }): Promise<boolean> {
        const { email, ...reset } = data
        return this.prisma.$transaction(async (tx) => {
            if (!(await this.lockUserAndMatch(tx, reset.userId, { email }))) return false
            await tx.passwordReset.create({ data: reset })
            return true
        })
    }

    // Um pedido gravado depois de a credencial mudar escaparia da invalidação:
    // o bloqueio faz a gravação e a mudança acontecerem uma depois da outra.
    private async lockUserAndMatch(
        tx: Prisma.TransactionClient,
        userId: string,
        credential: { email: string; password?: string },
    ): Promise<boolean> {
        await lockUserSessions(tx, userId)
        return (await tx.user.count({ where: { id: userId, ...credential } })) > 0
    }

    /**
     * Busca um pedido de redefinição de senha pelo hash do token.
     *
     * @param token - Hash do token de reset.
     * @returns O pedido encontrado, ou `null` se o token não existe.
     */
    async findPasswordReset(token: string) {
        return this.prisma.passwordReset.findUnique({
            where: { token },
            select: {
                id: true,
                userId: true,
                expiresAt: true,
                usedAt: true,
            },
        })
    }

    /**
     * Troca a senha, encerra TODAS as sessões (AuthToken e refresh tokens) e
     * invalida os pedidos pendentes de recuperação e de troca de e-mail, tudo
     * na mesma transação — o cenário-alvo do "esqueci minha senha" é recuperar
     * uma conta comprometida, e nada obtido antes pode sobreviver à troca.
     *
     * @param params - Dados da troca de senha.
     * @param params.userId - Id do usuário que está redefinindo a senha.
     * @param params.resetId - Id do pedido de reset a consumir.
     * @param params.hashedPassword - Hash bcrypt da nova senha.
     * @returns `false` se o pedido já não valia, e nada muda.
     */
    async resetPasswordAndRevokeSessions(params: {
        userId: string
        resetId: string
        hashedPassword: string
    }): Promise<boolean> {
        const now = new Date()
        const changed = await this.prisma.$transaction(async (tx) => {
            await lockUserSessions(tx, params.userId)
            const consumed = await tx.passwordReset.updateMany({
                where: { id: params.resetId, usedAt: null },
                data: { usedAt: now },
            })
            if (consumed.count === 0) return false

            await tx.user.update({
                where: { id: params.userId },
                // Quem redefine a senha provou posse do e-mail e libera a etapa.
                // O nível da espera fica: senão, quem controla o e-mail ganharia
                // a cada redefinição as tentativas e a espera mais curta.
                data: {
                    password: params.hashedPassword,
                    mfaFailedAttempts: 0,
                    mfaLockedUntil: null,
                },
            })
            await this.discardPreviousAccess(tx, params.userId, now)
            return true
        })
        if (changed) this.onSessionsRevoked(params.userId)
        return changed
    }

    // Encerra o que foi obtido com a credencial anterior: sessões e pedidos
    // de recuperação ou de troca de e-mail ainda não usados.
    private async discardPreviousAccess(
        tx: Prisma.TransactionClient,
        userId: string,
        now: Date,
    ): Promise<void> {
        const pending = { where: { userId, usedAt: null }, data: { usedAt: now } }
        const active = { where: { userId, revokedAt: null }, data: { revokedAt: now } }
        await tx.passwordReset.updateMany(pending)
        await tx.emailChange.updateMany(pending)
        await tx.authToken.updateMany(active)
        await tx.refreshToken.updateMany(active)
    }

    /**
     * Persiste um pedido de troca de e-mail, se a senha e o e-mail conferidos
     * na reautenticação ainda são os da conta.
     *
     * @param data - Dados do pedido de troca.
     * @param data.userId - Id do usuário que solicitou a troca.
     * @param data.newEmail - Endereço para o qual a troca foi solicitada.
     * @param data.token - Hash do token de confirmação (nunca o valor em claro).
     * @param data.expiresAt - Expiração do pedido de troca.
     * @param data.current - Credencial conferida na reautenticação.
     * @param data.current.email - E-mail da conta na reautenticação.
     * @param data.current.password - Hash da senha conferida.
     * @returns `false` se a senha ou o e-mail mudaram, e nada é criado.
     */
    async createEmailChange(data: {
        userId: string
        newEmail: string
        token: string
        expiresAt: Date
        current: { email: string; password: string }
    }): Promise<boolean> {
        const { current, ...change } = data
        return this.prisma.$transaction(async (tx) => {
            if (!(await this.lockUserAndMatch(tx, change.userId, current))) return false
            await tx.emailChange.create({ data: change })
            return true
        })
    }

    /**
     * Busca um pedido de troca de e-mail pelo hash do token.
     *
     * @param token - Hash do token de confirmação.
     * @returns O pedido encontrado, ou `null` se o token não existe.
     */
    async findEmailChange(token: string) {
        return this.prisma.emailChange.findUnique({
            where: { token },
            select: {
                id: true,
                userId: true,
                newEmail: true,
                expiresAt: true,
                usedAt: true,
            },
        })
    }

    /**
     * Mesmo raciocínio de resetPasswordAndRevokeSessions: efetiva o novo
     * e-mail, encerra toda sessão e invalida os pedidos pendentes, tudo na
     * mesma transação — quem confirma a troca prova posse do novo endereço, e
     * nada obtido com o anterior deve sobreviver a isso.
     *
     * @param params - Dados da confirmação de troca.
     * @param params.userId - Id do usuário dono da conta.
     * @param params.changeId - Id do pedido de troca a consumir.
     * @param params.newEmail - Endereço a efetivar na conta.
     * @returns `false` se o pedido já não valia, e nada muda.
     */
    async confirmEmailChangeAndRevokeSessions(params: {
        userId: string
        changeId: string
        newEmail: string
    }): Promise<boolean> {
        const now = new Date()
        const changed = await this.prisma.$transaction(async (tx) => {
            await lockUserSessions(tx, params.userId)
            const consumed = await tx.emailChange.updateMany({
                where: { id: params.changeId, usedAt: null },
                data: { usedAt: now },
            })
            if (consumed.count === 0) return false

            await tx.user.update({
                where: { id: params.userId },
                data: { email: params.newEmail },
            })
            await this.discardPreviousAccess(tx, params.userId, now)
            return true
        })
        if (changed) this.onSessionsRevoked(params.userId)
        return changed
    }

    /**
     * Retenção e expurgo (Art. 15/16 LGPD): tokens que já não servem
     * para nada (expirados ou revogados) ficam guardados por um período de
     * graça (DATA_RETENTION_AUTH_TOKEN_DAYS) só para alguma investigação
     * técnica pontual, depois são removidos. `threshold` é a data de corte
     * (now - retentionDays) — qualquer token cuja revogação/expiração seja
     * anterior a ela é candidato ao expurgo. Tokens nunca revogados E sem
     * expiresAt (defensivo — não deveria mais existir) nunca
     * são expurgados por este método.
     *
     * @param threshold - Data de corte: tokens revogados/expirados antes dela são removidos.
     * @returns Quantidade de tokens removidos.
     */
    async deleteExpiredOrRevokedTokens(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.authToken.deleteMany({
                where: {
                    OR: [
                        { revokedAt: { lt: threshold } },
                        { revokedAt: null, expiresAt: { lt: threshold } },
                    ],
                },
            })
            return result.count
        })
    }

    /**
     * Mesma lógica do método acima, para PasswordReset: usado ou expirado
     * há mais de DATA_RETENTION_PASSWORD_RESET_DAYS dias é removido.
     *
     * @param threshold - Data de corte: resets usados/expirados antes dela são removidos.
     * @returns Quantidade de resets removidos.
     */
    async deleteExpiredPasswordResets(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.passwordReset.deleteMany({
                where: {
                    OR: [
                        { usedAt: { lt: threshold } },
                        { usedAt: null, expiresAt: { lt: threshold } },
                    ],
                },
            })
            return result.count
        })
    }

    /**
     * Expurgo por retenção dos pedidos de troca de e-mail: o pedido guarda o
     * endereço novo, que não precisa ficar depois de usado ou expirado.
     *
     * @param threshold - Data de corte: pedidos usados/expirados antes dela são removidos.
     * @returns Quantidade de pedidos removidos.
     */
    async deleteExpiredEmailChanges(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.emailChange.deleteMany({
                where: {
                    OR: [
                        { usedAt: { lt: threshold } },
                        { usedAt: null, expiresAt: { lt: threshold } },
                    ],
                },
            })
            return result.count
        })
    }

    /**
     * Expurgo por retenção — DIFERENTE dos dois acima de propósito: só
     * expurga código JÁ USADO há mais de `threshold`
     * (`usedAt: { lt: threshold }` já exclui `usedAt: null` por semântica do
     * Prisma). Um código ainda não usado (`usedAt: null`) nunca é candidato,
     * mesmo muito antigo — continua válido para recuperação de conta até o
     * usuário regerar o conjunto (createBackupCodes já apaga o conjunto
     * anterior inteiro nesse momento). Expurgar por `createdAt` apagaria
     * recovery codes válidos, quebrando a recuperação de MFA.
     *
     * @param threshold - Data de corte: backup codes usados antes dela são removidos.
     * @returns Quantidade de backup codes removidos.
     */
    async deleteUsedMfaBackupCodes(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.mfaBackupCode.deleteMany({
                where: { usedAt: { lt: threshold } },
            })
            return result.count
        })
    }

    /**
     * Busca um usuário pelo e-mail, incluindo a senha hasheada — usado no
     * fluxo de login para validar credenciais.
     *
     * @param email - E-mail do usuário.
     * @returns O usuário encontrado (com senha), ou `null` se não existe.
     */
    async findUserByEmailWithPassword(email: string) {
        return this.prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                email: true,
                password: true,
                userType: true,
                mfaEnabled: true,
                mfaSecret: true,
            },
        })
    }

    /**
     * Usado pelo fluxo de desabilitar MFA — a requisição chega
     * autenticada (só tem o userId do JWT), precisa da senha hasheada para
     * re-confirmar antes de desligar o segundo fator.
     *
     * @param userId - Id do usuário autenticado.
     * @returns O usuário encontrado (com senha), ou `null` se não existe.
     */
    async findUserByIdWithPassword(userId: string) {
        return this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                password: true,
                userType: true,
                mfaEnabled: true,
                mfaSecret: true,
            },
        })
    }

    // ─── MFA ────────────────────────────────────────────────────────────────

    /**
     * `encryptedSecret` já vem cifrado (shared/crypto/mfaEncryption.ts) —
     * este repository nunca lida com o segredo em texto claro.
     *
     * @param userId - Id do usuário que está habilitando o MFA.
     * @param encryptedSecret - Secret TOTP já cifrado.
     */
    async setMfaSecret(userId: string, encryptedSecret: string): Promise<void> {
        await this.prisma.user.update({
            where: { id: userId },
            data: { mfaSecret: encryptedSecret, mfaEnabled: true },
        })
    }

    /**
     * Desabilita o MFA e limpa os backup codes na mesma transação — não
     * deixa códigos órfãos de uma configuração anterior caso o usuário
     * reabilite o MFA depois (evita reaproveitar hashes antigos).
     *
     * @param userId - Id do usuário que está desabilitando o MFA.
     */
    async disableMfa(userId: string): Promise<void> {
        await this.prisma.$transaction([
            this.prisma.user.update({
                where: { id: userId },
                // O passo usado e a espera pertencem ao segredo descartado.
                data: {
                    mfaSecret: null,
                    mfaEnabled: false,
                    mfaLastUsedStep: null,
                    ...NO_MFA_LOCKOUT,
                },
            }),
            this.prisma.mfaBackupCode.deleteMany({ where: { userId } }),
        ])
    }

    /**
     * `codeHashes` já vêm hasheados (bcrypt, mesmo padrão da senha) — o
     * código em texto claro nunca é persistido, só devolvido ao cliente
     * uma única vez na resposta do setup. Apaga qualquer lote anterior antes
     * de criar o novo: defesa em profundidade — o método fica
     * seguro por si só contra códigos órfãos de uma configuração anterior,
     * independente de o caminho até aqui já ter passado ou não por
     * `disableMfa` (que também purga, mas não é o único chamador possível).
     *
     * @param userId - Id do usuário dono dos backup codes.
     * @param codeHashes - Hashes bcrypt dos novos backup codes.
     */
    async createBackupCodes(userId: string, codeHashes: string[]): Promise<void> {
        await this.prisma.$transaction([
            this.prisma.mfaBackupCode.deleteMany({ where: { userId } }),
            this.prisma.mfaBackupCode.createMany({
                data: codeHashes.map((codeHash) => ({ userId, codeHash })),
            }),
        ])
    }

    /**
     * Backup codes são hasheados com salt aleatório (bcrypt) — não há como
     * indexar/buscar por igualdade direta. Busca todos os não-usados do
     * usuário e o caller compara um a um via bcrypt.compare.
     *
     * @param userId - Id do usuário dono dos backup codes.
     * @returns Backup codes ainda não usados (id + hash).
     */
    async findUnusedBackupCodes(userId: string): Promise<{ id: string; codeHash: string }[]> {
        return this.prisma.mfaBackupCode.findMany({
            where: { userId, usedAt: null },
            select: { id: true, codeHash: true },
        })
    }

    /**
     * Marca um backup code como usado, para que não possa ser reutilizado.
     *
     * @param id - Id do backup code consumido.
     * @returns `false` se o código já tinha sido usado.
     */
    async markBackupCodeUsed(id: string): Promise<boolean> {
        const { count } = await this.prisma.mfaBackupCode.updateMany({
            where: { id, usedAt: null },
            data: { usedAt: new Date() },
        })
        return count === 1
    }

    /**
     * Registra o passo de um código TOTP aceito. A condição vai na própria
     * escrita: de dois pedidos simultâneos com o mesmo código, só um grava.
     *
     * @param userId - Dono do código.
     * @param step - Passo de tempo do código.
     * @returns `false` se esse passo, ou um posterior, já foi usado.
     */
    async claimTotpStep(userId: string, step: number): Promise<boolean> {
        const { count } = await this.prisma.user.updateMany({
            where: {
                id: userId,
                OR: [{ mfaLastUsedStep: null }, { mfaLastUsedStep: { lt: step } }],
            },
            data: { mfaLastUsedStep: step },
        })
        return count === 1
    }

    /**
     * Conta uma tentativa do segundo fator antes de o código ser conferido,
     * para que pedidos simultâneos não passem do limite.
     *
     * @param userId - Conta que está entrando.
     * @param now - Instante de referência para a espera.
     * @returns As tentativas contadas, com esta, e o nível da espera, ou `null`
     *     se a conta está em espera.
     */
    async reserveMfaAttempt(
        userId: string,
        now: Date,
    ): Promise<{ mfaFailedAttempts: number; mfaLockoutLevel: number } | null> {
        const [reserved] = await this.prisma.user.updateManyAndReturn({
            where: {
                id: userId,
                OR: [{ mfaLockedUntil: null }, { mfaLockedUntil: { lte: now } }],
            },
            data: { mfaFailedAttempts: { increment: 1 } },
            select: { mfaFailedAttempts: true, mfaLockoutLevel: true },
        })
        return reserved ?? null
    }

    /**
     * Começa a espera e sobe o nível. Só age enquanto as tentativas estão no
     * limite, então pedidos simultâneos não sobem o nível duas vezes.
     *
     * @param userId - Conta a segurar.
     * @param maxAttempts - Limite de tentativas que dispara a espera.
     * @param lockedUntil - Fim da espera.
     */
    async startMfaLockout(userId: string, maxAttempts: number, lockedUntil: Date): Promise<void> {
        await this.prisma.user.updateMany({
            where: { id: userId, mfaFailedAttempts: { gte: maxAttempts } },
            data: {
                mfaFailedAttempts: 0,
                mfaLockoutLevel: { increment: 1 },
                mfaLockedUntil: lockedUntil,
            },
        })
    }

    /**
     * Zera os erros e a espera do segundo fator.
     *
     * @param userId - Conta que acertou o código.
     */
    async clearMfaLockout(userId: string): Promise<void> {
        await this.prisma.user.update({
            where: { id: userId },
            data: NO_MFA_LOCKOUT,
        })
    }

    // ─── Refresh token (canal WEB) ──────────────────────────────────────────

    /**
     * Grava o par de tokens de uma sessão web, se o que autorizou a emissão
     * ainda vale. Na rotação, troca o refresh token anterior na mesma
     * transação.
     *
     * @param data - Refresh token novo e os dados da sessão.
     * @param data.userId - Dono da sessão.
     * @param data.token - Hash do refresh token.
     * @param data.expiresAt - Expiração do refresh token.
     * @param data.sessionId - Sessão a que os tokens pertencem, mantida na troca.
     * @param data.sessionStartedAt - Início da sessão, base do teto de duração.
     * @param data.deviceLabel - Rótulo reduzido do dispositivo.
     * @param data.origin - IP mascarado.
     * @param data.accessToken - Token de acesso da mesma emissão.
     * @param data.accessToken.token - Hash do token de acesso.
     * @param data.accessToken.expiresAt - Expiração do token de acesso.
     * @param data.proof - O que autoriza a emissão.
     * @returns `false` se deixou de valer antes da gravação, e nada é criado.
     */
    async createWebSessionTokens(data: {
        userId: string
        token: string
        expiresAt: Date
        sessionId: string
        sessionStartedAt: Date
        deviceLabel: string | null
        origin: string | null
        accessToken: { token: string; expiresAt: Date }
        proof: SessionProof
    }): Promise<boolean> {
        const now = new Date()
        const { userId, sessionId, proof, accessToken } = data
        return this.prisma.$transaction(async (tx) => {
            if (!(await this.isStillAllowed(tx, data, proof, now))) return false
            const created = await tx.refreshToken.create({
                data: {
                    userId: data.userId,
                    token: data.token,
                    expiresAt: data.expiresAt,
                    sessionId: data.sessionId,
                    sessionStartedAt: data.sessionStartedAt,
                    deviceLabel: data.deviceLabel,
                    origin: data.origin,
                },
                select: { id: true },
            })
            if (proof.kind === "rotation") {
                // O token substituído deixa de guardar dispositivo e origem: a
                // sessão só mostra os do token vigente, e mantê-los nos
                // anteriores deixaria uma trilha de IPs além da vida da sessão.
                // A aba vizinha pode ter trocado este token primeiro.
                await tx.refreshToken.updateMany({
                    where: { id: proof.replacesTokenId, revokedAt: null },
                    data: {
                        revokedAt: now,
                        replacedByTokenId: created.id,
                        deviceLabel: null,
                        origin: null,
                    },
                })
            }
            await tx.authToken.create({
                data: {
                    userId,
                    sessionId,
                    channel: "WEB",
                    token: accessToken.token,
                    expiresAt: accessToken.expiresAt,
                },
            })
            return true
        })
    }

    /**
     * Busca um refresh token pelo hash.
     *
     * @param token - Hash do refresh token.
     * @returns O refresh token encontrado, ou `null` se não existe.
     */
    async findRefreshToken(token: string): Promise<{
        id: string
        userId: string
        sessionId: string
        sessionStartedAt: Date
        revokedAt: Date | null
        expiresAt: Date
        replacedByTokenId: string | null
        createdAt: Date
    } | null> {
        return this.prisma.refreshToken.findUnique({
            where: { token },
            select: {
                id: true,
                userId: true,
                sessionId: true,
                sessionStartedAt: true,
                revokedAt: true,
                expiresAt: true,
                replacedByTokenId: true,
                createdAt: true,
            },
        })
    }

    /**
     * Se a sessão ainda tem algum refresh token vigente (não revogado e não
     * expirado). Sem nenhum, a sessão terminou: logout, encerramento ou reset
     * de senha.
     *
     * @param userId - Dono da sessão.
     * @param sessionId - Sessão consultada.
     * @param now - Instante de referência para a expiração.
     * @returns `true` se há pelo menos um refresh token vigente.
     */
    async hasLiveRefreshTokenInSession(
        userId: string,
        sessionId: string,
        now: Date,
    ): Promise<boolean> {
        const live = await this.prisma.refreshToken.count({
            where: { userId, sessionId, revokedAt: null, expiresAt: { gt: now } },
        })
        return live > 0
    }

    /**
     * Encerra uma sessão: os refresh tokens e os JWTs de acesso dela, inclusive
     * os emitidos antes das renovações, deixam de valer juntos. A rotação e a
     * janela de graça podem deixar mais de um token vigente na mesma sessão.
     *
     * @param userId - Dono da sessão.
     * @param sessionId - Sessão a encerrar.
     */
    async revokeSessionTokens(userId: string, sessionId: string): Promise<void> {
        await this.revokeTokens({ userId, sessionId })
    }

    /**
     * Encerra todas as sessões do usuário, web e mobile.
     *
     * @param userId - Dono das sessões.
     */
    async revokeAllTokensForUser(userId: string): Promise<void> {
        await this.revokeTokens({ userId })
    }

    // Numa transação: revogar só um dos dois tipos deixaria a sessão de pé.
    private async revokeTokens(owner: { userId: string; sessionId?: string }): Promise<void> {
        const where = { ...owner, revokedAt: null }
        const data = { revokedAt: new Date() }
        await this.prisma.$transaction([
            lockUserSessions(this.prisma, owner.userId),
            this.prisma.authToken.updateMany({ where, data }),
            this.prisma.refreshToken.updateMany({ where, data }),
        ])
        this.onSessionsRevoked(owner.userId, owner.sessionId ? [owner.sessionId] : undefined)
    }

    /**
     * Expurgo por retenção dos refresh tokens expirados ou revogados antes
     * do corte informado.
     *
     * @param threshold - Data de corte: tokens revogados/expirados antes dela são removidos.
     * @returns Quantidade de refresh tokens removidos.
     */
    async deleteExpiredOrRevokedRefreshTokens(threshold: Date): Promise<number> {
        return withPurgeTimeout(this.prisma, async (tx) => {
            const result = await tx.refreshToken.deleteMany({
                where: {
                    OR: [
                        { revokedAt: { lt: threshold } },
                        { revokedAt: null, expiresAt: { lt: threshold } },
                    ],
                },
            })
            return result.count
        })
    }

    /**
     * Enxuto — só o necessário para remontar o JWT payload no refresh.
     *
     * @param id - Id do usuário.
     * @returns Os dados mínimos do usuário, ou `null` se não existe.
     */
    async findUserById(id: string): Promise<{
        id: string
        email: string
        userType: string
    } | null> {
        return this.prisma.user.findUnique({
            where: { id },
            select: { id: true, email: true, userType: true },
        })
    }
}
