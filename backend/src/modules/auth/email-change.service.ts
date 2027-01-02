import { randomUUID } from "crypto"
import { hashToken } from "@/shared/crypto/hashToken.js"
import { logger } from "@/shared/logger/logger.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { confirmEmailChangeSchema } from "@/modules/auth/auth.schema.js"
import { BadRequestError, ConflictError, UnauthorizedError } from "@/shared/errors/AppError.js"
import { parseOrThrow } from "@/shared/validation/parseOrThrow.js"

export type SendEmailChangeConfirmationFn = (
    newEmail: string,
    confirmToken: string,
) => Promise<void>
export type SendEmailChangedNoticeFn = (oldEmail: string, newEmail: string) => Promise<void>

const EMAIL_CHANGE_EXPIRES_MS = 60 * 60 * 1000 // 1h, mesmo prazo do reset de senha

/**
 * Serviço pequeno e focado (2 métodos), separado de AuthService de propósito
 * — user.routes.ts precisa disparar o pedido de troca sem arrastar
 * sendPasswordResetEmail (dependência de AuthService que não usaria).
 */
export class EmailChangeService {
    /**
     * @param authRepository - Acesso a tokens de troca de e-mail e sessões persistidas.
     * @param sendEmailChangeConfirmation - Envia o e-mail de confirmação ao novo endereço.
     * @param sendEmailChangedNotice - Envia o aviso de alerta ao endereço antigo.
     */
    constructor(
        private readonly authRepository: AuthRepository,
        private readonly sendEmailChangeConfirmation: SendEmailChangeConfirmationFn,
        private readonly sendEmailChangedNotice: SendEmailChangedNoticeFn,
    ) {}

    /**
     * Inicia o pedido de troca de e-mail: persiste o token (hash) e dispara
     * o e-mail de confirmação ao novo endereço, mais um aviso best-effort ao
     * antigo.
     *
     * @param params - Dados do pedido de troca.
     * @param params.userId - Id do usuário que solicitou a troca.
     * @param params.oldEmail - Endereço atual da conta.
     * @param params.newEmail - Endereço para o qual a troca foi solicitada.
     * @param params.passwordHash - Hash da senha conferida na reautenticação.
     */
    async requestChange(params: {
        userId: string
        oldEmail: string
        newEmail: string
        passwordHash: string
    }): Promise<void> {
        const { userId, oldEmail, newEmail, passwordHash } = params
        const confirmToken = randomUUID()
        const expiresAt = new Date(Date.now() + EMAIL_CHANGE_EXPIRES_MS)

        // Só o hash é persistido — mesmo padrão de PasswordReset/AuthToken/
        // RefreshToken (A04). O valor puro sai apenas no e-mail.
        const created = await this.authRepository.createEmailChange({
            userId,
            newEmail,
            token: hashToken(confirmToken),
            expiresAt,
            current: { email: oldEmail, password: passwordHash },
        })
        if (!created) {
            throw new UnauthorizedError("Sessão encerrada. Faça login novamente")
        }

        await this.sendEmailChangeConfirmation(newEmail, confirmToken)

        // Best-effort: o aviso ao endereço antigo é um sinal de alerta
        // precoce, não a peça que carrega a funcionalidade — uma falha
        // aqui (SMTP fora do ar, endereço antigo inválido) não pode
        // derrubar o pedido, que já está persistido e o e-mail de
        // confirmação já foi enviado.
        try {
            await this.sendEmailChangedNotice(oldEmail, newEmail)
        } catch (error) {
            logger.error({ err: error, userId }, "Falha ao enviar aviso de troca de e-mail")
        }
    }

    /**
     * Efetiva a troca de e-mail: valida o token de confirmação, garante que
     * o novo endereço ainda está livre e revoga toda sessão vigente do
     * usuário.
     *
     * @param input - Corpo bruto da requisição (`token`), validado aqui.
     * @returns Id do usuário cujo e-mail foi efetivado.
     */
    async confirmChange(input: unknown): Promise<{ userId: string }> {
        const { token } = parseOrThrow(confirmEmailChangeSchema, input)

        const change = await this.authRepository.findEmailChange(hashToken(token))

        if (!change) {
            throw new BadRequestError("O link de confirmação é inválido ou expirou.")
        }

        if (change.usedAt !== null) {
            throw new BadRequestError("O link de confirmação é inválido ou expirou.")
        }

        if (change.expiresAt < new Date()) {
            throw new BadRequestError("O link de confirmação é inválido ou expirou.")
        }

        // Checagem otimista (mesmo padrão de UserService.updateUser — sem
        // catch de violação de constraint em nenhum lugar do repositório
        // deste projeto): outra conta pode ter tomado o endereço entre o
        // pedido e a confirmação.
        const emailTaken = await this.authRepository.findUserByEmailWithPassword(change.newEmail)
        if (emailTaken && emailTaken.id !== change.userId) {
            throw new ConflictError("E-mail já está em uso")
        }

        const changed = await this.authRepository.confirmEmailChangeAndRevokeSessions({
            userId: change.userId,
            changeId: change.id,
            newEmail: change.newEmail,
        })
        // Outra mudança de credencial invalidou o pedido depois da conferência.
        if (!changed) {
            throw new BadRequestError("O link de confirmação é inválido ou expirou.")
        }

        return { userId: change.userId }
    }
}
