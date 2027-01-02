import { env } from "@/config/env.js"
import { renderEmail } from "@/shared/email/layout.js"
import { transporter } from "@/shared/email/transport.js"
import type {
    ScheduledReportEmail,
    SendScheduledReportEmailFn,
} from "@/modules/report-schedule/ReportScheduleRunner.js"

const SCHEDULED_REPORT_TITLES: Record<ScheduledReportEmail["reportType"], string> = {
    MONTHLY: "Relatório mensal de consumo",
    CONSUMPTION: "Relatório de consumo",
    ALERTS: "Relatório de alertas",
    POWER_QUALITY: "Relatório de qualidade de energia",
    DEMAND: "Relatório de demanda",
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
    const title = SCHEDULED_REPORT_TITLES[email.reportType]
    const body = renderEmail({
        title,
        paragraphs: [
            [
                `O ${title.toLowerCase()} está em anexo. Ele foi gerado pelo `,
                { strong: "LumiTrack" },
                " e se refere a ",
                { strong: email.periodLabel },
                ".",
            ],
        ],
        note: "Este envio foi programado por um usuário do LumiTrack. Se você não esperava esta mensagem, ignore-a.",
    })

    const info = await transporter.sendMail({
        from: env.SMTP_FROM,
        to: env.SMTP_FROM,
        bcc: email.recipients,
        subject: `${title} do LumiTrack`,
        ...body,
        attachments: [
            ...body.attachments,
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
