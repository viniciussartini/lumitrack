import { describe, it, expect, beforeEach, vi } from "vitest"

const { sendMail, createTransport } = vi.hoisted(() => {
    const sendMail = vi.fn()
    return { sendMail, createTransport: vi.fn((_options: unknown) => ({ sendMail })) }
})

vi.mock("nodemailer", () => ({
    default: { createTransport },
}))

import {
    sendEmailChangeConfirmation,
    sendEmailChangedNotice,
} from "@/shared/email/emailChangeEmails.js"
import { sendPasswordResetEmail } from "@/shared/email/passwordResetEmail.js"
import { sendScheduledReportEmail } from "@/shared/email/scheduledReportEmail.js"
import { env } from "@/config/env.js"

const EMAIL = {
    recipients: ["financeiro@example.com", "sindico@example.com"],
    reportType: "CONSUMPTION" as const,
    periodLabel: "01/07/2026 a 31/07/2026",
    fileName: "lumitrack-relatorio-consumption-2026-07.pdf",
    contentType: "application/pdf",
    content: Buffer.from("%PDF"),
}

// O transporter nasce na importação do módulo, antes de qualquer limpeza de mock.
const transportOptions = createTransport.mock.calls[0]![0]

beforeEach(() => {
    vi.clearAllMocks()
    sendMail.mockResolvedValue({ accepted: ["financeiro@example.com"] })
})

describe("sendScheduledReportEmail", () => {
    it("manda os destinatários só em cópia oculta, para um não ver o endereço do outro", async () => {
        await sendScheduledReportEmail(EMAIL)

        const message = sendMail.mock.calls[0]![0]
        expect(message.bcc).toEqual(EMAIL.recipients)
        expect(message.to).toBe(env.SMTP_FROM)
        expect(message.cc).toBeUndefined()
        expect(JSON.stringify(message.to)).not.toContain("@example.com")
    })

    it("anexa o arquivo com o nome e o tipo informados", async () => {
        await sendScheduledReportEmail(EMAIL)

        expect(sendMail.mock.calls[0]![0].attachments).toContainEqual({
            filename: EMAIL.fileName,
            content: EMAIL.content,
            contentType: EMAIL.contentType,
        })
    })

    it("falha quando o servidor SMTP não aceita nenhum destinatário", async () => {
        sendMail.mockResolvedValue({ accepted: [] })

        await expect(sendScheduledReportEmail(EMAIL)).rejects.toThrow(/Nenhum destinatário aceito/)
    })

    it("o assunto e o corpo não carregam texto digitado pelo usuário", async () => {
        await sendScheduledReportEmail(EMAIL)

        const message = sendMail.mock.calls[0]![0]
        expect(message.subject).toBe("Relatório de consumo do LumiTrack")
        expect(message.text).toContain(EMAIL.periodLabel)
        expect(message.text).not.toContain("example.com")
    })
})

describe("transporte SMTP", () => {
    it("exige STARTTLS quando a conexão não começa cifrada", () => {
        expect(transportOptions).toMatchObject({ requireTLS: true })
    })
})

describe("sendEmailChangedNotice", () => {
    it("escapa o endereço novo no HTML e o mantém literal no texto puro", async () => {
        const newEmail = `o'brien&<b>@example.com`

        await sendEmailChangedNotice("antigo@example.com", newEmail)

        const message = sendMail.mock.calls[0]![0]
        expect(message.html).toContain("o&#39;brien&amp;&lt;b&gt;@example.com")
        expect(message.html).not.toContain("<b>")
        expect(message.text).toContain(newEmail)
    })
})

describe("modelo comum", () => {
    it.each([
        {
            name: "redefinição de senha",
            send: () => sendPasswordResetEmail("ana@example.com", "token-1"),
            subject: "Redefinição de senha no LumiTrack",
            link: `${env.FRONTEND_URL}/reset-password?token=token-1`,
        },
        {
            name: "confirmação do e-mail novo",
            send: () => sendEmailChangeConfirmation("novo@example.com", "token-2"),
            subject: "Confirme seu novo e-mail no LumiTrack",
            link: `${env.FRONTEND_URL}/confirmar-email?token=token-2`,
        },
        {
            name: "aviso de troca",
            send: () => sendEmailChangedNotice("antigo@example.com", "novo@example.com"),
            subject: "Alteração de e-mail solicitada no LumiTrack",
            link: `${env.FRONTEND_URL}/esqueci-senha`,
        },
        {
            name: "relatório",
            send: () => sendScheduledReportEmail({ ...EMAIL, reportType: "MONTHLY" }),
            subject: "Relatório mensal de consumo do LumiTrack",
            link: undefined,
        },
    ])("$name: HTML e texto puro, sem nada carregado de fora", async ({ send, subject, link }) => {
        await send()

        const message = sendMail.mock.calls[0]![0]
        expect(message.subject).toBe(subject)
        expect(message.html).toContain('<html lang="pt-BR">')
        // Toda imagem vem anexada: nenhuma busca em servidor externo.
        const sources = [...message.html.matchAll(/src="([^"]*)"/g)].map((match) => match[1])
        expect(sources.length).toBeGreaterThan(0)
        expect(sources.every((source) => source === "cid:lumitrack-logo")).toBe(true)
        expect(message.html).not.toMatch(/url\(|<link|@import/)
        expect(message.attachments).toContainEqual(
            expect.objectContaining({ cid: "lumitrack-logo", contentType: "image/png" }),
        )
        // O nome aparece como texto, para quem bloqueia imagens.
        expect(message.html).toMatch(/Lumi<span[^>]*>Track<\/span>/)
        expect(message.text).not.toMatch(/<[a-z/]/i)
        if (link) {
            expect(message.html).toContain(`href="${link}"`)
            expect(message.text).toContain(link)
        }
    })
})
