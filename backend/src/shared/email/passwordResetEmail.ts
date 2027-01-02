import { env } from "@/config/env.js"
import { renderEmail } from "@/shared/email/layout.js"
import { transporter } from "@/shared/email/transport.js"
import type { SendPasswordResetEmailFn } from "@/modules/auth/auth.service.js"

/**
 * Implementação real da função que o AuthService injeta em produção.
 * O link aponta para o frontend — o token vai como query param para que
 * a página de reset possa capturá-lo do URL ao carregar.
 *
 * @param email - Endereço do destinatário (titular da conta).
 * @param resetToken - Token de redefinição em texto claro (só existe neste e-mail).
 */
export const sendPasswordResetEmail: SendPasswordResetEmailFn = async (
    email: string,
    resetToken: string,
): Promise<void> => {
    const resetLink = `${env.FRONTEND_URL}/reset-password?token=${resetToken}`

    await transporter.sendMail({
        from: env.SMTP_FROM,
        to: email,
        subject: "Redefinição de senha no LumiTrack",
        ...renderEmail({
            title: "Redefinição de senha",
            paragraphs: [
                [
                    "Você solicitou a redefinição de senha da sua conta no ",
                    { strong: "LumiTrack" },
                    ".",
                ],
                [
                    "Clique no botão abaixo para criar uma nova senha. O link é válido por ",
                    { strong: "1 hora" },
                    ".",
                ],
            ],
            action: { label: "Redefinir senha", url: resetLink, tone: "primary", showUrl: true },
            note: "Se você não solicitou a redefinição de senha, ignore este e-mail. Sua senha permanece a mesma.",
        }),
    })
}
