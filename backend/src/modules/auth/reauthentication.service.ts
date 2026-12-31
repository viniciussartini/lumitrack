import bcrypt from "bcryptjs"
import type { AuthRepository } from "@/modules/auth/auth.repository.js"
import { decryptMfaSecret } from "@/shared/crypto/mfaEncryption.js"
import { matchTotpStep } from "@/shared/crypto/totp.js"
import { ForbiddenError, NotFoundError, ValidationError } from "@/shared/errors/AppError.js"

/**
 * Nova conferência de quem já está autenticado, antes de uma operação
 * sensível. A falha responde 403, e não 401: a sessão continua valendo, e o
 * cliente não deve encerrá-la.
 */
export class ReauthenticationService {
    /**
     * @param authRepository - Acesso à senha, ao segundo fator e aos códigos de backup.
     */
    constructor(private readonly authRepository: AuthRepository) {}

    /**
     * Confere a senha atual e, quando a conta tem MFA, o código do segundo
     * fator. O código só é consumido se a senha estiver certa.
     *
     * @param userId - Id do usuário autenticado.
     * @param proof - O que o usuário informou.
     * @param proof.password - Senha atual.
     * @param proof.code - Código do autenticador ou de backup, exigido com MFA ativo.
     */
    async confirm(userId: string, proof: { password: string; code?: string | undefined }) {
        const user = await this.authRepository.findUserByIdWithPassword(userId)
        if (!user) {
            throw new NotFoundError("Usuário não encontrado")
        }

        if (!(await bcrypt.compare(proof.password, user.password))) {
            throw new ForbiddenError("Senha atual incorreta")
        }

        if (!user.mfaEnabled || !user.mfaSecret) return

        if (!proof.code) {
            throw new ValidationError("Informe o código de autenticação")
        }

        if (!(await this.verifyMfaCode(userId, user.mfaSecret, proof.code))) {
            throw new ForbiddenError("Código inválido")
        }
    }

    /**
     * Verifica um código contra o secret TOTP e, se não bater, contra os
     * códigos de backup não usados. O código aceito fica consumido.
     *
     * @param userId - Id do dono do segundo fator.
     * @param encryptedSecret - Secret TOTP cifrado, como está no banco.
     * @param code - Código informado.
     * @returns `true` se o código valeu.
     */
    async verifyMfaCode(userId: string, encryptedSecret: string, code: string): Promise<boolean> {
        const secret = decryptMfaSecret(encryptedSecret)

        const step = await matchTotpStep(secret, code)
        if (step !== null) {
            return this.authRepository.claimTotpStep(userId, step)
        }

        // Um código de seis dígitos nunca é de backup (formato "XXXXX-XXXXX"),
        // e cada bcrypt.compare do laço custa centenas de milissegundos.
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
