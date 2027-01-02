import type { Request, Response, NextFunction } from "express"
import type { AuthService } from "@/modules/auth/auth.service.js"
import type { EmailChangeService } from "@/modules/auth/email-change.service.js"
import type { UserService } from "@/modules/user/user.service.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import type { AuditService } from "@/shared/audit/audit.service.js"
import { getRequestContext } from "@/shared/audit/requestContext.js"
import { TooManyRequestsError, UnauthorizedError } from "@/shared/errors/AppError.js"
import { env } from "@/config/env.js"
import { generateBlindIndex } from "@/shared/crypto/blindIndex.js"
import { parseJwtExpiry } from "@/shared/time/parseJwtExpiry.js"
import {
    clearLegacyRefreshCsrfCookie,
    clearSessionCookies,
    SESSION_COOKIE_NAMES,
} from "@/shared/security/sessionCookies.js"
import {
    generateCsrfToken,
    getAuthCookieOptions,
    getCsrfCookieOptions,
    getRefreshCookieOptions,
    getRefreshCsrfCookieOptions,
    validateCsrf,
} from "@/shared/security/csrf.js"

// O que a resposta precisa da sessão emitida para gravar os cookies.
type IssuedSession = Awaited<ReturnType<AuthService["refresh"]>>

/** Camada HTTP de autenticação, sessão, MFA e recuperação de conta. */
export class AuthController {
    /**
     * @param authService - Regra de autenticação, sessão e MFA.
     * @param userService - Usado para ler o perfil do usuário autenticado.
     * @param auditService - Registra eventos de autenticação para trilha de auditoria.
     * @param emailChangeService - Regra de confirmação de troca de e-mail.
     */
    constructor(
        private readonly authService: AuthService,
        private readonly userService: UserService,
        private readonly auditService: AuditService,
        private readonly emailChangeService: EmailChangeService,
    ) {}

    /**
     * `POST /api/auth/login` — Público. Valida credenciais e, se a conta não
     * tiver MFA, estabelece a sessão; auditando sucesso e falha (esta
     * última só quando é de fato uma tentativa de credencial).
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async login(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const result = await this.authService.login(req.body, getRequestContext(req))

            if (result.mfaRequired) {
                // Senha já validada, mas a sessão real ainda não existe —
                // não audita LOGIN aqui (só quando a sessão é de fato
                // estabelecida, em completeMfaLogin ou abaixo).
                res.status(200).json({
                    status: "success",
                    data: { mfaRequired: true, mfaToken: result.mfaToken },
                })
                return
            }

            const { channel, userId } = result

            await this.auditService.record({
                userId,
                action: "LOGIN",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                metadata: { channel },
                ...getRequestContext(req),
            })

            this.respondWithSession(res, result)
        } catch (error) {
            // Só audita credenciais inválidas — não um corpo malformado
            // (ValidationError), que não é uma tentativa de login real.
            if (error instanceof UnauthorizedError) {
                const attemptedEmail = (req.body as { email?: unknown })?.email
                await this.auditService.record({
                    userId: null,
                    action: "LOGIN",
                    outcome: "FAILURE",
                    resourceType: "User",
                    metadata: {
                        // Blind index (não o e-mail em claro): preserva a correlação entre
                        // tentativas contra o mesmo alvo, inclusive de quem
                        // não é titular, sem reter o dado pessoal em si.
                        attemptedEmailHash:
                            typeof attemptedEmail === "string"
                                ? generateBlindIndex(attemptedEmail)
                                : null,
                    },
                    ...getRequestContext(req),
                })
            }
            next(error)
        }
    }

    /**
     * `POST /api/auth/demo-login` — Público (gated por DEMO_LOGIN_ENABLED).
     * Sem senha no corpo — só `profile` + `channel` — então não há
     * "tentativa de credencial" a auditar em caso de falha (o erro é
     * sempre configuração do ambiente: flag desligada ou seed ausente).
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async demoLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const result = await this.authService.demoLogin(req.body, getRequestContext(req))

            if (result.mfaRequired) {
                res.status(200).json({
                    status: "success",
                    data: { mfaRequired: true, mfaToken: result.mfaToken },
                })
                return
            }

            const { channel, userId } = result

            await this.auditService.record({
                userId,
                action: "LOGIN",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                metadata: { channel, demo: true },
                ...getRequestContext(req),
            })

            this.respondWithSession(res, result)
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/login/mfa` — Público (mas exige mfaToken válido).
     * Segunda etapa do login quando a conta tem MFA habilitado.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async verifyMfaLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const session = await this.authService.completeMfaLogin(
                req.body,
                getRequestContext(req),
            )
            const { channel, userId } = session

            await this.auditService.record({
                userId,
                action: "LOGIN",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                metadata: { channel, mfa: true },
                ...getRequestContext(req),
            })

            this.respondWithSession(res, session)
        } catch (error) {
            // A recusa durante a espera também é registrada: sem ela, um ataque
            // que insiste com a etapa bloqueada não deixaria rastro.
            const lockedOut = error instanceof TooManyRequestsError
            if (lockedOut || error instanceof UnauthorizedError) {
                await this.auditService.record({
                    userId: null,
                    action: "LOGIN",
                    outcome: "FAILURE",
                    resourceType: "User",
                    metadata: { mfaStep: true, ...(lockedOut && { lockedOut }) },
                    ...getRequestContext(req),
                })
            }
            next(error)
        }
    }

    /**
     * `GET /api/auth/me` — Protegido. Devolve o perfil do usuário
     * autenticado.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async me(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id } = (req as AuthenticatedRequest).user
            const user = await this.userService.findById(id)

            res.status(200).json({ status: "success", data: user })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/logout` — Protegido. Revoga a sessão (e o refresh
     * token, quando presente) e limpa os cookies de sessão no canal WEB.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { authToken, authSource, user } = req as AuthenticatedRequest
            const rawRefreshToken = req.cookies?.[SESSION_COOKIE_NAMES.refresh] as
                string | undefined
            await this.authService.logout(authToken, rawRefreshToken)

            await this.auditService.record({
                userId: user.id,
                action: "LOGOUT",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: user.id,
                ...getRequestContext(req),
            })

            if (authSource === "cookie") clearSessionCookies(res)

            res.status(200).json({ status: "success", message: "Logout realizado com sucesso" })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/refresh` — Público (JWT pode estar expirado). Valida o
     * refresh token e o CSRF de refresh via cookies, rotaciona a sessão e
     * limpa todos os cookies em qualquer falha, para forçar novo login.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const rawRefreshToken = req.cookies?.[SESSION_COOKIE_NAMES.refresh] as
                string | undefined

            if (!rawRefreshToken) {
                throw new UnauthorizedError("Refresh token ausente")
            }

            const csrfCookie = req.cookies?.[SESSION_COOKIE_NAMES.refreshCsrf] as string | undefined
            const csrfHeader = req.headers[env.REFRESH_CSRF_HEADER_NAME] as string | undefined

            if (!validateCsrf(csrfCookie, csrfHeader)) {
                // Limpa cookies inválidos antes de rejeitar — evita retry inútil.
                clearSessionCookies(res)
                throw new UnauthorizedError("Token CSRF de refresh inválido")
            }

            const session = await this.authService.refresh(
                rawRefreshToken,
                csrfCookie,
                async (affectedUserId, kind) => {
                    await this.auditService.record({
                        userId: affectedUserId,
                        action:
                            kind === "REUSE" ? "REFRESH_TOKEN_REUSE_DETECTED" : "REVOKED_TOKEN_USE",
                        outcome: "FAILURE",
                        resourceType: "User",
                        resourceId: affectedUserId,
                        ...getRequestContext(req),
                    })
                },
                getRequestContext(req),
            )

            this.respondWithSession(res, session)
        } catch (error) {
            // Em qualquer falha de refresh, limpa todos os cookies para forçar
            // novo login — evita loop de retentativas fadadas no frontend.
            clearSessionCookies(res)
            next(error)
        }
    }

    /**
     * `POST /api/auth/forgot-password` — Público. Sempre responde com
     * sucesso genérico, independente de o e-mail existir, para não revelar
     * quais endereços estão cadastrados.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            await this.authService.forgotPassword(req.body)

            res.status(200).json({
                status: "success",
                message:
                    "Se o e-mail estiver cadastrado, você receberá as instruções de redefinição.",
            })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/reset-password` — Público. Efetiva a nova senha a
     * partir do token de reset.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            await this.authService.resetPassword(req.body)

            res.status(200).json({
                status: "success",
                message: "Senha redefinida com sucesso",
            })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/confirm-email-change` — Público (mas exige token
     * válido). Efetiva a troca de e-mail e audita a atualização de dados
     * cadastrais do usuário.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async confirmEmailChange(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = await this.emailChangeService.confirmChange(req.body)

            await this.auditService.record({
                userId,
                action: "USER_UPDATE",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                metadata: { fields: ["email"] },
                ...getRequestContext(req),
            })

            res.status(200).json({
                status: "success",
                message: "E-mail atualizado com sucesso",
            })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/mfa/setup` — Protegido. Gera um secret+QR novo — nada
     * é persistido até verifyMfaSetup().
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async setupMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { email } = (req as AuthenticatedRequest).user
            const result = await this.authService.setupMfa(email)

            res.status(200).json({ status: "success", data: result })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/mfa/verify-setup` — Protegido. Confirma o secret
     * gerado em setupMfa e habilita o MFA, auditando a ativação.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async verifyMfaSetup(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id: userId } = (req as AuthenticatedRequest).user
            const result = await this.authService.verifyMfaSetup(userId, req.body)

            await this.auditService.record({
                userId,
                action: "MFA_ENABLED",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                ...getRequestContext(req),
            })

            res.status(200).json({ status: "success", data: result })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `POST /api/auth/mfa/disable` — Protegido. Desabilita o MFA da conta e
     * audita a desativação.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async disableMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id: userId } = (req as AuthenticatedRequest).user
            await this.authService.disableMfa(userId, req.body)

            await this.auditService.record({
                userId,
                action: "MFA_DISABLED",
                outcome: "SUCCESS",
                resourceType: "User",
                resourceId: userId,
                ...getRequestContext(req),
            })

            res.status(200).json({ status: "success", message: "MFA desabilitado com sucesso" })
        } catch (error) {
            next(error)
        }
    }

    // ─── Helpers privados ─────────────────────────────────────────────────────

    private respondWithSession(res: Response, session: IssuedSession): void {
        const { channel, token, refreshToken, sessionId } = session

        if (channel === "WEB") {
            const sessionMaxAge = parseJwtExpiry(env.JWT_WEB_EXPIRES_IN)
            const refreshMaxAge = parseJwtExpiry(env.JWT_REFRESH_EXPIRES_IN)

            res.cookie(
                SESSION_COOKIE_NAMES.access,
                token,
                getAuthCookieOptions(env.NODE_ENV, sessionMaxAge),
            )
            res.cookie(
                SESSION_COOKIE_NAMES.csrf,
                generateCsrfToken(sessionId, env.JWT_SECRET),
                getCsrfCookieOptions(env.NODE_ENV, sessionMaxAge),
            )

            if (refreshToken) {
                // Antes de gravar o novo: há cliente HTTP que compara o path por
                // prefixo e apagaria os dois se a remoção viesse depois.
                clearLegacyRefreshCsrfCookie(res)
                res.cookie(
                    SESSION_COOKIE_NAMES.refresh,
                    refreshToken,
                    getRefreshCookieOptions(env.NODE_ENV, refreshMaxAge),
                )
                res.cookie(
                    SESSION_COOKIE_NAMES.refreshCsrf,
                    generateCsrfToken(sessionId, env.JWT_SECRET),
                    getRefreshCsrfCookieOptions(env.NODE_ENV, refreshMaxAge),
                )
            }

            // O JWT nunca entra no body para WEB — ele só viaja pelo
            // cookie httpOnly.
            res.status(200).json({ status: "success", data: {} })
            return
        }

        // MOBILE — comportamento inalterado.
        res.status(200).json({ status: "success", data: { token } })
    }
}
