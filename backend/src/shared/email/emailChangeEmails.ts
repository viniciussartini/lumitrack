import { env } from "@/config/env.js"
import { renderEmail } from "@/shared/email/layout.js"
import { transporter } from "@/shared/email/transport.js"
import type {
    SendEmailChangeConfirmationFn,
    SendEmailChangedNoticeFn,
} from "@/modules/auth/email-change.service.js"

/**
 * Enviado ao NOVO endereço — só quem tem acesso à caixa de entrada consegue
 * efetivar a troca. Link aponta pra ConfirmEmailChangePage no frontend,
 * mesmo padrão de query param que sendPasswordResetEmail já usa.
 *
 * @param newEmail - Endereço de destino, ainda não efetivado na conta.
 * @param confirmToken - Token de confirmação em texto claro (só existe neste e-mail).
 */
export const sendEmailChangeConfirmation: SendEmailChangeConfirmationFn = async (
    newEmail: string,
    confirmToken: string,
): Promise<void> => {
    const confirmLink = `${env.FRONTEND_URL}/confirmar-email?token=${confirmToken}`

    await transporter.sendMail({
        from: env.SMTP_FROM,
        to: newEmail,
        subject: "Confirme seu novo e-mail no LumiTrack",
        ...renderEmail({
            title: "Confirme seu novo e-mail",
            paragraphs: [
                [
                    "Foi solicitada a alteração do e-mail de uma conta no ",
                    { strong: "LumiTrack" },
                    " para este endereço.",
                ],
                [
                    "Clique no botão abaixo para confirmar. O link é válido por ",
                    { strong: "1 hora" },
                    ".",
                ],
            ],
            action: {
                label: "Confirmar novo e-mail",
                url: confirmLink,
                tone: "primary",
                showUrl: true,
            },
            note: "Se você não pediu essa alteração, ignore este e-mail. Nada muda até a confirmação.",
        }),
    })
}

/**
 * Enviado ao endereço ANTIGO, no momento do pedido — sinal de alerta precoce
 * para o dono legítimo agir (redefinir senha) antes mesmo de o pedido ser
 * confirmado, caso não tenha sido ele quem pediu a troca.
 *
 * @param oldEmail - Endereço atual da conta, que recebe o aviso.
 * @param newEmail - Endereço para o qual a troca foi solicitada.
 */
export const sendEmailChangedNotice: SendEmailChangedNoticeFn = async (
    oldEmail: string,
    newEmail: string,
): Promise<void> => {
    const forgotPasswordLink = `${env.FRONTEND_URL}/esqueci-senha`

    await transporter.sendMail({
        from: env.SMTP_FROM,
        to: oldEmail,
        subject: "Alteração de e-mail solicitada no LumiTrack",
        ...renderEmail({
            title: "Alteração de e-mail solicitada",
            paragraphs: [
                [
                    "Foi solicitada a troca do e-mail desta conta no ",
                    { strong: "LumiTrack" },
                    " para ",
                    { strong: newEmail },
                    ".",
                ],
                [
                    "A troca só vale depois da confirmação pelo novo endereço. Este e-mail é apenas um aviso.",
                ],
            ],
            action: {
                label: "Não fui eu, redefinir senha",
                url: forgotPasswordLink,
                tone: "danger",
            },
            note: "Se foi você quem pediu, basta confirmar pelo novo endereço.",
        }),
    })
}
