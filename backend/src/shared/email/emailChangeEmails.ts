import { env } from "@/config/env.js"
import { transporter } from "@/shared/email/transport.js"
import type {
    SendEmailChangeConfirmationFn,
    SendEmailChangedNoticeFn,
} from "@/modules/auth/email-change.service.js"

const HTML_ENTITIES: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
}

/**
 * Escapa texto vindo do usuário antes de interpolá-lo no corpo HTML.
 *
 * @param value - Texto a interpolar.
 * @returns O texto com os caracteres especiais do HTML convertidos em entidades.
 */
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]!)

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
        subject: "Confirme seu novo e-mail — LumiTrack",
        text: `Foi solicitada a alteração do e-mail desta conta no LumiTrack para este endereço.\n\nAcesse o link abaixo para confirmar (válido por 1 hora):\n\n${confirmLink}\n\nSe você não solicitou isso, ignore este e-mail — nada muda até a confirmação.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #1a1a1a;">Confirme seu novo e-mail</h2>
                <p>Foi solicitada a alteração do e-mail de uma conta no <strong>LumiTrack</strong> para este endereço.</p>
                <p>Clique no botão abaixo para confirmar. O link é válido por <strong>1 hora</strong>.</p>
                <p style="margin: 32px 0;">
                    <a
                        href="${confirmLink}"
                        style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;"
                    >
                        Confirmar novo e-mail
                    </a>
                </p>
                <p style="color: #6b7280; font-size: 14px;">
                    Se o botão não funcionar, copie e cole este link no seu navegador:<br />
                    <a href="${confirmLink}" style="color: #2563eb;">${confirmLink}</a>
                </p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
                <p style="color: #9ca3af; font-size: 12px;">
                    Se você não solicitou essa alteração, ignore este e-mail — nada muda até a confirmação.
                </p>
            </div>
        `,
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
        subject: "Alteração de e-mail solicitada — LumiTrack",
        text: `Foi solicitada a troca do e-mail desta conta no LumiTrack para "${newEmail}". A troca só será efetivada após a confirmação pelo novo endereço.\n\nSe não foi você, redefina sua senha imediatamente:\n\n${forgotPasswordLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #1a1a1a;">Alteração de e-mail solicitada</h2>
                <p>Foi solicitada a troca do e-mail desta conta no <strong>LumiTrack</strong> para <strong>${escapeHtml(newEmail)}</strong>.</p>
                <p>A troca só será efetivada após a confirmação pelo novo endereço — este e-mail é apenas um aviso.</p>
                <p style="margin: 32px 0;">
                    <a
                        href="${forgotPasswordLink}"
                        style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;"
                    >
                        Não fui eu — redefinir senha
                    </a>
                </p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
                <p style="color: #9ca3af; font-size: 12px;">
                    Se foi você quem solicitou, nenhuma ação é necessária além de confirmar pelo novo endereço.
                </p>
            </div>
        `,
    })
}
