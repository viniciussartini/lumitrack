import nodemailer from "nodemailer"
import { env } from "@/config/env.js"
import type { SendPasswordResetEmailFn } from "@/modules/auth/auth.service.js"
import type {
    SendEmailChangeConfirmationFn,
    SendEmailChangedNoticeFn,
} from "@/modules/auth/email-change.service.js"
import type {
    ScheduledReportEmail,
    SendScheduledReportEmailFn,
} from "@/modules/report-schedule/ReportScheduleRunner.js"

// Transporter
// O transporter é criado uma única vez e reutilizado em todos os envios.
// Em desenvolvimento/testes, usar o Mailtrap (mailtrap.io) ou
// Ethereal (ethereal.email) — serviços que capturam e-mails sem entregá-los.
const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    // Sem TLS desde o início, o envio só segue se o STARTTLS funcionar: as
    // credenciais e os links de redefinição nunca trafegam em texto claro.
    requireTLS: true,
    auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
    },
})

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
        subject: "Redefinição de senha — LumiTrack",
        // Versão texto puro para clientes que não renderizam HTML
        text: `Você solicitou a redefinição de senha do LumiTrack.\n\nAcesse o link abaixo para criar uma nova senha (válido por 1 hora):\n\n${resetLink}\n\nSe você não solicitou isso, ignore este e-mail.`,
        // Versão HTML para clientes modernos
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #1a1a1a;">Redefinição de senha</h2>
                <p>Você solicitou a redefinição de senha da sua conta no <strong>LumiTrack</strong>.</p>
                <p>Clique no botão abaixo para criar uma nova senha. O link é válido por <strong>1 hora</strong>.</p>
                <p style="margin: 32px 0;">
                    <a
                        href="${resetLink}"
                        style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;"
                    >
                        Redefinir senha
                    </a>
                </p>
                <p style="color: #6b7280; font-size: 14px;">
                    Se o botão não funcionar, copie e cole este link no seu navegador:<br />
                    <a href="${resetLink}" style="color: #2563eb;">${resetLink}</a>
                </p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
                <p style="color: #9ca3af; font-size: 12px;">
                    Se você não solicitou a redefinição de senha, ignore este e-mail.
                    Sua senha permanece a mesma.
                </p>
            </div>
        `,
    })
}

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

const SCHEDULED_REPORT_LABELS: Record<ScheduledReportEmail["reportType"], string> = {
    MONTHLY: "mensal de consumo",
    CONSUMPTION: "de consumo",
    ALERTS: "de alertas",
    POWER_QUALITY: "de qualidade de energia",
    DEMAND: "de demanda",
}

/**
 * Envia um relatório agendado como anexo. Os destinatários vão em cópia
 * oculta, para um não ver o endereço dos outros (podem ser de terceiros); o
 * campo "Para" leva o próprio remetente. Endereços nunca vão para log.
 *
 * @param email - Destinatários, período e arquivo a anexar.
 * @throws {Error} Se nenhum destinatário foi aceito pelo servidor SMTP.
 */
export const sendScheduledReportEmail: SendScheduledReportEmailFn = async (
    email: ScheduledReportEmail,
): Promise<void> => {
    const label = SCHEDULED_REPORT_LABELS[email.reportType]

    const info = await transporter.sendMail({
        from: env.SMTP_FROM,
        to: env.SMTP_FROM,
        bcc: email.recipients,
        subject: `Relatório ${label} — LumiTrack`,
        text: `Segue em anexo o relatório ${label} do LumiTrack, referente ao período ${email.periodLabel}.\n\nEste envio foi programado por um usuário do LumiTrack. Se você não esperava esta mensagem, ignore-a.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #1a1a1a;">Relatório ${label}</h2>
                <p>Segue em anexo o relatório ${label} do <strong>LumiTrack</strong>, referente ao período <strong>${email.periodLabel}</strong>.</p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
                <p style="color: #9ca3af; font-size: 12px;">
                    Este envio foi programado por um usuário do LumiTrack. Se você não esperava esta mensagem, ignore-a.
                </p>
            </div>
        `,
        attachments: [
            {
                filename: email.fileName,
                content: email.content,
                contentType: email.contentType,
            },
        ],
    })

    if (info.accepted.length === 0) {
        throw new Error("Nenhum destinatário aceito pelo servidor SMTP")
    }
}
