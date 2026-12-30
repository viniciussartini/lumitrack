import bcrypt from "bcryptjs"
import { randomUUID, randomBytes } from "crypto"
import { env } from "@/config/env.js"
import { signToken, verifyToken, TOKEN_AUDIENCE } from "@/shared/security/jwt.js"
import { logger } from "@/shared/logger/logger.js"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { parseJwtExpiry } from "@/shared/time/parseJwtExpiry.js"
import { encryptMfaSecret, decryptMfaSecret } from "@/shared/crypto/mfaEncryption.js"
import { generateTotpSecret, generateTotpUri, matchTotpStep } from "@/shared/crypto/totp.js"
import { generateQrCodeDataUrl } from "@/shared/crypto/qrcode.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import {
    DEMO_ACCOUNT_EMAILS,
    DEMO_RESIDENTIAL_EMAIL,
    DEMO_COMMERCIAL_EMAIL,
} from "@/shared/config/demoAccounts.js"
import {
    loginSchema,
    demoLoginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    mfaLoginVerifySchema,
    mfaSetupVerifySchema,
    mfaDisableSchema,
} from "@/modules/auth/auth.schema.js"
import {
    UnauthorizedError,
    BadRequestError,
    ForbiddenError,
    TooManyRequestsError,
} from "@/shared/errors/AppError.js"
import { parseOrThrow } from "@/shared/validation/parseOrThrow.js"
import type { RequestContext } from "@/shared/audit/requestContext.js"
import { describeDevice, maskIp } from "@/shared/session/sessionOrigin.js"
import type { StringValue } from "ms"

// Tipo do EmailService
export type SendPasswordResetEmailFn = (email: string, resetToken: string) => Promise<void>

const BCRYPT_ROUNDS = 12

// Hash sem senha correspondente, comparado quando o e-mail não tem conta: o
// login leva o mesmo tempo exista ou não o usuário.
const ABSENT_USER_HASH = bcrypt.hashSync(randomUUID(), BCRYPT_ROUNDS)

// Tempo de expiração do token de reset em milissegundos (1 hora)
const PASSWORD_RESET_EXPIRES_MS = 60 * 60 * 1000

// MFA opcional via TOTP (A06/A07)
// mfaToken é um JWT separado da sessão real — stateless (nunca persistido
// em auth_tokens), de curta duração, com um claim `purpose` que o
// distingue de um JWT de sessão de verdade (defesa em profundidade: mesmo
// que alguém tentasse usá-lo como Bearer, `authenticate.ts` o rejeitaria
// de qualquer forma, pois nunca existe um auth_tokens correspondente).
const MFA_TOKEN_EXPIRES_IN: StringValue = "5m"
const MFA_TOKEN_PURPOSE = "mfa-pending"
const BACKUP_CODE_COUNT = 10

// Erros seguidos no segundo fator que iniciam uma espera, e a duração de cada
// uma. Passada a última, as seguintes repetem o maior valor.
const MFA_MAX_ATTEMPTS = 5
const MFA_LOCKOUT_MS = [15 * 60 * 1000, 60 * 60 * 1000, 24 * 60 * 60 * 1000] as const

type SessionResult = {
    token: string
    refreshToken: string | null // preenchido apenas para WEB
    channel: "WEB" | "MOBILE"
    userId: string
}
type LoginResult =
    (SessionResult & { mfaRequired: false }) | { mfaRequired: true; mfaToken: string }

// Sessão de um token que está sendo emitido: o id e o início (novos no login,
// herdados no refresh), a requisição de onde veio e, na rotação, o refresh token que ele
// substitui.
type SessionIssue = {
    sessionId: string
    startedAt: Date
    context: RequestContext
    replacesRefreshTokenId?: string
}

const NO_CONTEXT: RequestContext = { ipAddress: null, userAgent: null }

/** O que o refresh encontrou: reuso de token rotacionado, ou uso de um token já cortado. */
export type RefreshAuditKind = "REUSE" | "REVOKED"

/** Callback de auditoria do refresh; recebe o dono do token e o tipo da ocorrência. */
export type RefreshAuditFn = (userId: string, kind: RefreshAuditKind) => Promise<void>

// Instante em que a sessão WEB termina, por mais que seja usada.
const sessionCeiling = (startedAt: Date): number =>
    startedAt.getTime() + parseJwtExpiry(env.SESSION_ABSOLUTE_MAX)

const mfaLockedError = (): TooManyRequestsError =>
    new TooManyRequestsError("Muitos códigos errados. Aguarde antes de tentar de novo.")

type StoredRefreshToken = NonNullable<Awaited<ReturnType<AuthRepository["findRefreshToken"]>>>

/**
 * Autenticação, sessão, MFA e recuperação de conta — login, refresh
 * rotacionado, TOTP com backup codes e o ciclo de esqueci-minha-senha.
 */
export class AuthService {
    /**
     * `demoLoginEnabled` é injetado (não lido de `env` direto no método) —
     * mesmo padrão de DI usado em `UserService.registrationEnabled`: deixa
     * o guard testável sem mockar módulo. Default `false` preserva o
     * comportamento de todo chamador existente.
     *
     * @param authRepository - Acesso a dados de autenticação, sessão e MFA persistidos.
     * @param sendPasswordResetEmail - Envia o e-mail com o link de redefinição de senha.
     * @param demoLoginEnabled - Libera o endpoint de login de demonstração.
     */
    constructor(
        private readonly authRepository: AuthRepository,
        private readonly sendPasswordResetEmail: SendPasswordResetEmailFn,
        private readonly demoLoginEnabled: boolean = false,
    ) {}

    /**
     * Valida e-mail e senha; se a conta tiver MFA habilitado, devolve um
     * `mfaToken` de curta duração em vez da sessão (segunda etapa em
     * {@link completeMfaLogin}).
     *
     * @param input - Corpo bruto da requisição (`email`, `password`, `channel`), validado aqui.
     * @param context - IP e user-agent da requisição; só o rótulo do dispositivo e o IP mascarado são guardados.
     * @returns A sessão emitida, ou um `mfaToken` pendente quando MFA está habilitado.
     */
    async login(input: unknown, context: RequestContext = NO_CONTEXT): Promise<LoginResult> {
        const { email, password, channel } = parseOrThrow(loginSchema, input)

        const user = await this.authRepository.findUserByEmailWithPassword(email)

        const isValidPassword = await bcrypt.compare(password, user?.password ?? ABSENT_USER_HASH)

        if (!user || !isValidPassword) {
            throw new UnauthorizedError("Credenciais inválidas")
        }

        if (user.mfaEnabled) {
            return { mfaRequired: true, mfaToken: this.issueMfaToken(user.id, channel) }
        }

        const session = await this.issueSessionToken(user.id, user.email, user.userType, channel, {
            sessionId: randomUUID(),
            startedAt: new Date(),
            context,
        })
        return { ...session, mfaRequired: false }
    }

    /**
     * Login de demonstração: sem senha do cliente — o e-mail
     * resolve internamente a partir do `profile` escolhido, nunca chega ao
     * frontend. Gated por DEMO_LOGIN_ENABLED (falha fechada, antes de
     * validar o payload) para o endpoint não existir funcionalmente em
     * ambientes que não optaram por expor login de demonstração.
     *
     * @param input - Corpo bruto da requisição (`profile`, `channel`), validado aqui.
     * @param context - IP e user-agent da requisição; só o rótulo do dispositivo e o IP mascarado são guardados.
     * @returns A sessão emitida, ou um `mfaToken` pendente quando MFA está habilitado.
     */
    async demoLogin(input: unknown, context: RequestContext = NO_CONTEXT): Promise<LoginResult> {
        if (!this.demoLoginEnabled) {
            throw new ForbiddenError("Login de demonstração desabilitado neste ambiente")
        }

        const { profile, channel } = parseOrThrow(demoLoginSchema, input)
        const email = profile === "residential" ? DEMO_RESIDENTIAL_EMAIL : DEMO_COMMERCIAL_EMAIL

        const user = await this.authRepository.findUserByEmailWithPassword(email)

        if (!user) {
            throw new UnauthorizedError("Login de demonstração indisponível")
        }

        // Contas demo não podem ter MFA habilitado através da API (guard em
        // verifyMfaSetup) — este branch é mantido só por simetria/defesa em
        // profundidade com login(), não porque é esperado ser exercitado.
        if (user.mfaEnabled) {
            return { mfaRequired: true, mfaToken: this.issueMfaToken(user.id, channel) }
        }

        const session = await this.issueSessionToken(user.id, user.email, user.userType, channel, {
            sessionId: randomUUID(),
            startedAt: new Date(),
            context,
        })
        return { ...session, mfaRequired: false }
    }

    private issueMfaToken(userId: string, channel: "WEB" | "MOBILE"): string {
        return signToken(
            { purpose: MFA_TOKEN_PURPOSE, userId, channel },
            TOKEN_AUDIENCE.mfa,
            MFA_TOKEN_EXPIRES_IN,
        )
    }

    /**
     * Completa o login depois que login() retornou mfaRequired:true — exige
     * o mfaToken de curta duração (provando que a senha já foi validada)
     * mais um código válido (TOTP ou backup code).
     *
     * @param input - Corpo bruto da requisição (`mfaToken`, `code`), validado aqui.
     * @param context - IP e user-agent da requisição que conclui o login (a do segundo passo).
     * @returns A sessão emitida.
     */
    async completeMfaLogin(
        input: unknown,
        context: RequestContext = NO_CONTEXT,
    ): Promise<SessionResult> {
        const { mfaToken, code } = parseOrThrow(mfaLoginVerifySchema, input)

        let payload: { purpose: string; userId: string; channel: "WEB" | "MOBILE" }
        try {
            payload = verifyToken(mfaToken, TOKEN_AUDIENCE.mfa) as typeof payload
        } catch {
            throw new UnauthorizedError("Sessão de MFA inválida ou expirada")
        }

        if (payload.purpose !== MFA_TOKEN_PURPOSE) {
            throw new UnauthorizedError("Sessão de MFA inválida ou expirada")
        }

        const user = await this.authRepository.findUserByIdWithPassword(payload.userId)

        if (!user || !user.mfaEnabled || !user.mfaSecret) {
            throw new UnauthorizedError("Sessão de MFA inválida ou expirada")
        }

        await this.verifySecondFactorWithBackoff(user.id, user.mfaSecret, code)

        return this.issueSessionToken(user.id, user.email, user.userType, payload.channel, {
            sessionId: randomUUID(),
            startedAt: new Date(),
            context,
        })
    }

    /**
     * Gera um novo secret TOTP + QR code — nada é persistido ainda. O
     * cliente precisa confirmar com verifyMfaSetup() (re-submetendo o
     * secret junto com um código válido) antes de habilitar de fato.
     *
     * @param email - E-mail do usuário, usado no label do QR code TOTP.
     * @returns O secret gerado e o QR code (data URL) para escanear no app autenticador.
     */
    async setupMfa(email: string): Promise<{ secret: string; qrCodeDataUrl: string }> {
        const secret = generateTotpSecret()
        const uri = generateTotpUri(email, secret)
        const qrCodeDataUrl = await generateQrCodeDataUrl(uri)

        return { secret, qrCodeDataUrl }
    }

    /**
     * Confirma a configuração de MFA: exige um código TOTP válido para o
     * secret gerado em {@link setupMfa}, então persiste o secret (cifrado)
     * e emite os backup codes.
     *
     * @param userId - Id do usuário que está habilitando o MFA.
     * @param input - Corpo bruto da requisição (`secret`, `code`), validado aqui.
     * @returns Os backup codes em texto claro (única vez que ficam visíveis).
     */
    async verifyMfaSetup(userId: string, input: unknown): Promise<{ backupCodes: string[] }> {
        const { secret, code } = parseOrThrow(mfaSetupVerifySchema, input)

        const user = await this.authRepository.findUserByIdWithPassword(userId)

        // Contas de demonstração são somente leitura (ADR-0008): as
        // credenciais são fixas e conhecidas publicamente — sem essa
        // restrição, quem loga na conta demo poderia habilitar MFA e
        // sequestrá-la permanentemente.
        if (user && DEMO_ACCOUNT_EMAILS.has(user.email)) {
            throw new ForbiddenError("Conta de demonstração é somente leitura")
        }

        // Step-up (A07): reinscrever o segundo fator de uma conta que
        // já tem MFA dá o mesmo resultado prático de desabilitá-lo — com o
        // bônus de expulsar o dono legítimo (`createBackupCodes` purga os
        // códigos antigos) — mas, ao contrário de `disableMfa`, não exigia
        // nada além de uma sessão válida. Recusa e obriga o caminho já
        // hardened `disable` → `setup`, em vez de duplicar a exigência de
        // senha+código aqui. Primeira inscrição (sem MFA) não passa por
        // aqui — não há fator vigente para provar.
        if (user?.mfaEnabled) {
            throw new BadRequestError(
                "MFA já está habilitado nesta conta — desabilite o fator atual antes de configurar um novo",
            )
        }

        const step = await matchTotpStep(secret, code)
        if (step === null || !(await this.authRepository.claimTotpStep(userId, step))) {
            throw new UnauthorizedError("Código inválido")
        }

        const backupCodes = Array.from({ length: BACKUP_CODE_COUNT }, () => generateBackupCode())
        const codeHashes = await Promise.all(
            backupCodes.map((backupCode) => bcrypt.hash(backupCode, BCRYPT_ROUNDS)),
        )

        await this.authRepository.setMfaSecret(userId, encryptMfaSecret(secret))
        await this.authRepository.createBackupCodes(userId, codeHashes)

        return { backupCodes }
    }

    /**
     * Exige senha + código válido — uma sessão sozinha (ex.: roubada via
     * XSS) não deve ser suficiente para desligar o segundo fator de outra
     * conta.
     *
     * @param userId - Id do usuário que está desabilitando o MFA.
     * @param input - Corpo bruto da requisição (`password`, `code`), validado aqui.
     */
    async disableMfa(userId: string, input: unknown): Promise<void> {
        const { password, code } = parseOrThrow(mfaDisableSchema, input)

        const user = await this.authRepository.findUserByIdWithPassword(userId)

        if (!user || !user.mfaEnabled || !user.mfaSecret) {
            throw new BadRequestError("MFA não está habilitado para esta conta")
        }

        // Contas de demonstração são somente leitura — ver mesmo guard em
        // verifyMfaSetup acima.
        if (DEMO_ACCOUNT_EMAILS.has(user.email)) {
            throw new ForbiddenError("Conta de demonstração é somente leitura")
        }

        const isValidPassword = await bcrypt.compare(password, user.password)
        if (!isValidPassword) {
            throw new UnauthorizedError("Credenciais inválidas")
        }

        if (!(await this.verifyMfaCode(user.id, user.mfaSecret, code))) {
            throw new UnauthorizedError("Código inválido")
        }

        await this.authRepository.disableMfa(userId)
    }

    /**
     * Inicia o ciclo de "esqueci minha senha": se o e-mail existir e não for
     * de uma conta de demonstração, cria um token de reset (hash) e envia o
     * e-mail com o link — silencioso nos demais casos, para não revelar se
     * um e-mail está cadastrado.
     *
     * @param input - Corpo bruto da requisição (`email`), validado aqui.
     */
    async forgotPassword(input: unknown): Promise<void> {
        const { email } = parseOrThrow(forgotPasswordSchema, input)

        const user = await this.authRepository.findUserByEmailWithPassword(email)

        if (!user) {
            return
        }

        // Contas de demonstração: nenhum token é criado nem e-mail enviado,
        // mesmo padrão de retorno silencioso usado acima para e-mail
        // inexistente — a resposta HTTP é idêntica nos dois casos, sem o
        // visitante conseguir distinguir.
        if (DEMO_ACCOUNT_EMAILS.has(user.email)) {
            return
        }

        const resetToken = randomUUID()
        const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRES_MS)

        // Só o hash é persistido — mesmo padrão já usado para AuthToken/
        // RefreshToken (A04): em caso de vazamento do dump do banco, o
        // hash não permite reconstruir um token de reset válido. O valor
        // puro sai apenas no e-mail, nunca é gravado em lugar nenhum.
        await this.authRepository.createPasswordReset({
            userId: user.id,
            token: hashToken(resetToken),
            expiresAt,
        })

        // Sem esperar o SMTP: a demora do envio só existe quando a conta
        // existe, e a entregaria pelo tempo de resposta.
        void this.sendPasswordResetEmail(email, resetToken).catch((error: unknown) => {
            logger.error(
                { userId: user.id, error: error instanceof Error ? error.name : "unknown" },
                "Falha ao enviar o e-mail de redefinição de senha",
            )
        })
    }

    /**
     * Efetiva a redefinição de senha a partir de um token de reset válido e
     * ainda não usado, revogando toda sessão vigente do usuário.
     *
     * @param input - Corpo bruto da requisição (`token`, `newPassword`), validado aqui.
     */
    async resetPassword(input: unknown): Promise<void> {
        const { token, newPassword } = parseOrThrow(resetPasswordSchema, input)

        const reset = await this.authRepository.findPasswordReset(hashToken(token))

        if (!reset) {
            throw new BadRequestError("Token de redefinição inválido ou expirado")
        }

        if (reset.usedAt !== null) {
            throw new BadRequestError("Token de redefinição inválido ou expirado")
        }

        if (reset.expiresAt < new Date()) {
            throw new BadRequestError("Token de redefinição inválido ou expirado")
        }

        const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)

        // A07: o cenário-alvo do "esqueci minha senha" é recuperar uma
        // conta comprometida — revoga toda sessão (AuthToken) e refresh
        // token existente na mesma transação da troca de senha, para que um
        // atacante não sobreviva ao reset com uma sessão ainda válida.
        await this.authRepository.resetPasswordAndRevokeSessions({
            userId: reset.userId,
            resetId: reset.id,
            hashedPassword,
        })
    }

    /**
     * Encerra a sessão atual (revoga o token de sessão) e, se um refresh
     * token ainda ativo foi informado, revoga-o também.
     *
     * @param sessionToken - JWT de sessão em claro, do usuário autenticado.
     * @param rawRefreshToken - Refresh token em claro, quando o canal é WEB.
     */
    async logout(sessionToken: string, rawRefreshToken?: string): Promise<void> {
        const hashedToken = hashToken(sessionToken)
        const stored = await this.authRepository.findActiveToken(hashedToken)

        if (!stored) {
            throw new UnauthorizedError("Token inválido")
        }

        if (stored.revokedAt !== null) {
            throw new UnauthorizedError("Token já foi revogado")
        }

        await this.authRepository.revokeSessionTokens(stored.userId, stored.sessionId)

        if (rawRefreshToken) {
            const hashedRefresh = hashToken(rawRefreshToken)
            const storedRefresh = await this.authRepository.findRefreshToken(hashedRefresh)
            if (storedRefresh && storedRefresh.revokedAt === null) {
                await this.authRepository.revokeRefreshToken(storedRefresh.id)
            }
        }
    }

    /**
     * Renova a sessão WEB: valida o refresh token, rotaciona-o e emite um
     * novo JWT + novo refresh token. Detecta reuso de tokens já rotacionados
     * (sinal de roubo) e revoga todas as sessões do usuário nesse caso, ou só a
     * do token quando a conta é de demonstração compartilhada; token cortado sem
     * rotação (logout, sessão encerrada) só é recusado.
     *
     * @param rawRefreshToken - Refresh token em claro, recebido do cookie.
     * @param auditFn - Callback opcional acionado quando um token já revogado é apresentado.
     * @param context - IP e user-agent da requisição; a sessão passa a mostrar a origem do último acesso.
     * @returns A nova sessão emitida.
     */
    async refresh(
        rawRefreshToken: string,
        auditFn?: RefreshAuditFn,
        context: RequestContext = NO_CONTEXT,
    ): Promise<SessionResult> {
        const hashedToken = hashToken(rawRefreshToken)
        const stored = await this.authRepository.findRefreshToken(hashedToken)

        if (!stored) {
            throw new UnauthorizedError("Refresh token inválido")
        }

        if (stored.revokedAt !== null) {
            return this.refreshWithRevokedToken(stored, stored.revokedAt, auditFn, context)
        }

        // Antes da expiração: o refresh token também para no teto, e só este
        // caminho revoga o resto da sessão.
        await this.assertWithinCeiling(stored)

        if (stored.expiresAt < new Date()) {
            throw new UnauthorizedError("Refresh token expirado")
        }

        const user = await this.authRepository.findUserById(stored.userId)
        if (!user) throw new UnauthorizedError("Refresh token inválido")

        return this.issueSessionToken(user.id, user.email, user.userType, "WEB", {
            sessionId: stored.sessionId,
            startedAt: stored.sessionStartedAt,
            context,
            replacesRefreshTokenId: stored.id,
        })
    }

    // Token já revogado: ou foi rotacionado (dentro da graça é uma corrida entre
    // abas; fora dela é reuso, possível roubo), ou foi cortado sem substituto
    // (logout, sessão encerrada, reset de senha).
    private async refreshWithRevokedToken(
        stored: StoredRefreshToken,
        revokedAt: Date,
        auditFn: RefreshAuditFn | undefined,
        context: RequestContext,
    ): Promise<SessionResult> {
        const rotated = stored.replacedByTokenId !== null

        // Só recusa: tratar como roubo derrubaria as outras sessões, e o
        // aparelho encerrado por outra sessão ainda tem este token no cookie.
        // O registro deixa rastro de um token cortado que segue em uso.
        if (!rotated) {
            if (auditFn) await auditFn(stored.userId, "REVOKED")
            throw new UnauthorizedError("Refresh token inválido")
        }

        const withinGrace = Date.now() - revokedAt.getTime() <= env.REFRESH_TOKEN_GRACE_PERIOD_MS
        if (withinGrace) {
            await this.assertWithinCeiling(stored)

            // Corrida entre abas: o token foi rotacionado há instantes, mas a
            // sessão só é reemitida se ainda estiver de pé. Se foi encerrada
            // depois da rotação (o sucessor também foi revogado), a graça
            // devolveria a sessão a quem guardou o token anterior.
            const alive = await this.authRepository.hasLiveRefreshTokenInSession(
                stored.userId,
                stored.sessionId,
                new Date(),
            )
            if (!alive) {
                if (auditFn) await auditFn(stored.userId, "REVOKED")
                throw new UnauthorizedError("Refresh token inválido")
            }

            const user = await this.authRepository.findUserById(stored.userId)
            if (!user) throw new UnauthorizedError("Refresh token inválido")
            return this.issueSessionToken(user.id, user.email, user.userType, "WEB", {
                sessionId: stored.sessionId,
                startedAt: stored.sessionStartedAt,
                context,
            })
        }

        // Reuso real (token rotacionado usado fora da janela de graça).
        await this.revokeAfterReuse(stored)
        if (auditFn) await auditFn(stored.userId, "REUSE")
        throw new UnauthorizedError("Refresh token inválido")
    }

    // ─── Helpers privados ───────────────────────────────────────────────────

    // Passado o teto, a sessão termina por inteiro, mesmo em uso contínuo.
    private async assertWithinCeiling(stored: StoredRefreshToken): Promise<void> {
        if (Date.now() < sessionCeiling(stored.sessionStartedAt)) return
        await this.authRepository.revokeSessionTokens(stored.userId, stored.sessionId)
        throw new UnauthorizedError("Sessão expirada")
    }

    // O reuso indica roubo, e o padrão é encerrar todas as sessões do usuário.
    // A exceção existe só por causa das contas de demonstração: com o login de
    // demonstração ligado, a mesma conta é usada por visitantes que não se
    // conhecem, e um deles derrubaria os outros quando quisesse. Ali cai apenas
    // a sessão do token reapresentado. Desligado o login de demonstração, a
    // exceção deixa de valer.
    private async revokeAfterReuse(stored: StoredRefreshToken): Promise<void> {
        const user = await this.authRepository.findUserById(stored.userId)
        const sharedByVisitors =
            this.demoLoginEnabled && user !== null && DEMO_ACCOUNT_EMAILS.has(user.email)

        if (sharedByVisitors) {
            await this.authRepository.revokeSessionTokens(stored.userId, stored.sessionId)
            return
        }
        await this.authRepository.revokeAllTokensForUser(stored.userId)
    }

    // Emite a sessão real (JWT assinado + persistência do hash em
    // auth_tokens) — extraído para ser reaproveitado tanto pelo login
    // direto (sem MFA) quanto pela conclusão do login com MFA.
    private async issueSessionToken(
        userId: string,
        email: string,
        userType: string,
        channel: "WEB" | "MOBILE",
        session: SessionIssue,
    ): Promise<SessionResult> {
        // jti (JWT ID) é um UUID aleatório que garante unicidade mesmo quando
        // dois tokens são emitidos no mesmo segundo para o mesmo usuário —
        // sem ele, o mesmo `iat`+`exp`+payload produziria o mesmo JWT e
        // violaria o unique constraint de auth_tokens.token.
        const jwtPayload = { id: userId, email, userType, jti: randomUUID() }

        // Web expira rápido (sessão curta); mobile expira mais tarde, mas
        // SEMPRE expira — um token vazado não pode ter validade indefinida.
        const expiresInByChannel: Record<typeof channel, StringValue> = {
            WEB: env.JWT_WEB_EXPIRES_IN as StringValue,
            MOBILE: env.MOBILE_TOKEN_EXPIRES_IN as StringValue,
        }
        // O token de acesso WEB também não passa do teto da sessão.
        const lifetimeMs = parseJwtExpiry(expiresInByChannel[channel])
        const expiresAt = new Date(
            channel === "WEB"
                ? Math.min(Date.now() + lifetimeMs, sessionCeiling(session.startedAt))
                : Date.now() + lifetimeMs,
        )
        const token = signToken(
            jwtPayload,
            TOKEN_AUDIENCE.session,
            Math.floor((expiresAt.getTime() - Date.now()) / 1000),
        )

        // O JWT em si nunca é persistido — apenas seu hash (SHA-256). Em caso
        // de vazamento do dump do banco, o hash não permite reconstruir um
        // token de sessão válido.
        // Só o rótulo reduzido e o IP mascarado são guardados, nunca o
        // user-agent nem o IP. A sessão web os mostra pelo refresh token; o
        // mobile não tem refresh, então os guarda no próprio AuthToken.
        const deviceLabel = describeDevice(session.context.userAgent, channel)
        const origin = maskIp(session.context.ipAddress)
        const isMobile = channel === "MOBILE"

        await this.authRepository.createAuthToken({
            userId,
            token: hashToken(token),
            channel,
            expiresAt,
            sessionId: session.sessionId,
            deviceLabel: isMobile ? deviceLabel : null,
            origin: isMobile ? origin : null,
        })

        const refreshToken =
            channel === "WEB"
                ? await this.issueRefreshToken(userId, session, { deviceLabel, origin })
                : null

        return { token, refreshToken, channel, userId }
    }

    // Gera um token opaco de alta entropia, persiste apenas o hash.
    private async issueRefreshToken(
        userId: string,
        session: SessionIssue,
        origin: { deviceLabel: string; origin: string | null },
    ): Promise<string> {
        const raw = randomBytes(32).toString("hex")
        const expiresAt = new Date(
            Math.min(
                Date.now() + parseJwtExpiry(env.JWT_REFRESH_EXPIRES_IN as StringValue),
                sessionCeiling(session.startedAt),
            ),
        )
        await this.authRepository.createRefreshToken({
            userId,
            token: hashToken(raw),
            expiresAt,
            sessionId: session.sessionId,
            sessionStartedAt: session.startedAt,
            deviceLabel: origin.deviceLabel,
            origin: origin.origin,
            ...(session.replacesRefreshTokenId !== undefined && {
                replacesTokenId: session.replacesRefreshTokenId,
            }),
        })
        return raw
    }

    // Segundo fator do login, com espera por conta. O limite por IP não segura
    // quem já tem a senha e tenta de muitos endereços; e só quem acertou a
    // senha chega aqui, então ninguém segura a conta alheia sabendo o e-mail.
    private async verifySecondFactorWithBackoff(
        userId: string,
        encryptedSecret: string,
        code: string,
    ): Promise<void> {
        const attempt = await this.authRepository.reserveMfaAttempt(userId, new Date())
        if (!attempt) throw mfaLockedError()

        const lockOut = (): Promise<void> => {
            const level = Math.min(attempt.mfaLockoutLevel, MFA_LOCKOUT_MS.length - 1)
            return this.authRepository.startMfaLockout(
                userId,
                MFA_MAX_ATTEMPTS,
                new Date(Date.now() + MFA_LOCKOUT_MS[level]!),
            )
        }

        // Acima do limite só chega um pedido simultâneo, ou o que sobrou de uma
        // tentativa interrompida antes de iniciar a espera.
        if (attempt.mfaFailedAttempts > MFA_MAX_ATTEMPTS) {
            await lockOut()
            throw mfaLockedError()
        }

        if (await this.verifyMfaCode(userId, encryptedSecret, code)) {
            await this.authRepository.clearMfaLockout(userId)
            return
        }

        if (attempt.mfaFailedAttempts === MFA_MAX_ATTEMPTS) await lockOut()
        throw new UnauthorizedError("Código inválido")
    }

    // Verifica um código contra o secret TOTP do usuário; se não bater,
    // tenta contra os backup codes não-usados (bcrypt.compare em cada um —
    // são poucos, no máximo BACKUP_CODE_COUNT). Marca o backup code como
    // usado em caso de acerto, para que não possa ser reutilizado.
    private async verifyMfaCode(
        userId: string,
        encryptedSecret: string,
        code: string,
    ): Promise<boolean> {
        const secret = decryptMfaSecret(encryptedSecret)

        const step = await matchTotpStep(secret, code)
        if (step !== null) {
            return this.authRepository.claimTotpStep(userId, step)
        }

        // Otimização: backup codes sempre têm o formato "XXXXX-XXXXX" (hex
        // com hífen) — um código puramente numérico de 6 dígitos nunca é um
        // backup code válido. Pula o loop de bcrypt.compare nesse caso (cada
        // comparação custa ~100-300ms com BCRYPT_ROUNDS=12; até
        // BACKUP_CODE_COUNT delas em sequência seria latência desnecessária
        // para o caso mais comum de erro: um TOTP digitado errado).
        if (/^\d{6}$/.test(code)) {
            return false
        }

        const unusedCodes = await this.authRepository.findUnusedBackupCodes(userId)

        for (const backupCode of unusedCodes) {
            if (await bcrypt.compare(code, backupCode.codeHash)) {
                return this.authRepository.markBackupCodeUsed(backupCode.id)
            }
        }

        return false
    }
}

// Código de backup legível: 10 caracteres hex em maiúsculo, formatados em
// dois grupos de 5 (ex.: "A1B2C-D3E4F") — ~40 bits de entropia, suficiente
// para um código de uso único consumido sob rate limit.
function generateBackupCode(): string {
    const raw = randomBytes(5).toString("hex").toUpperCase()
    return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`
}
