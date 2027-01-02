import { LOGO_PNG_BASE64 } from "@/shared/email/logo.js"

const LOGO_CID = "lumitrack-logo"

const HTML_ENTITIES: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
}

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]!)

/** Trecho de um parágrafo: texto corrido ou destacado. */
export type Segment = string | { strong: string }

export interface EmailContent {
    title: string
    paragraphs: Segment[][]
    /** Botão da mensagem. `showUrl` repete o endereço por extenso, para quem não consegue clicar. */
    action?: { label: string; url: string; tone: "primary" | "danger"; showUrl?: boolean }
    /** Rodapé em letra menor. */
    note: string
}

const ACTION_COLORS = { primary: "#416180", danger: "#a53b2c" } as const

const renderParagraph = (segments: Segment[]): string =>
    segments
        .map((segment) =>
            typeof segment === "string"
                ? escapeHtml(segment)
                : `<strong>${escapeHtml(segment.strong)}</strong>`,
        )
        .join("")

const renderAction = ({ label, url, tone, showUrl }: NonNullable<EmailContent["action"]>) => {
    const href = escapeHtml(url)
    const button = `
        <p style="margin:32px 0;">
            <a href="${href}" style="display:inline-block;background-color:${ACTION_COLORS[tone]};color:#ffffff;padding:14px 28px;text-decoration:none;font-weight:bold;">${escapeHtml(label)}</a>
        </p>`

    if (!showUrl) return button

    return `${button}
        <p style="color:#5d5d60;font-size:14px;">
            Se o botão não funcionar, copie e cole este link no seu navegador:<br />
            <a href="${href}" style="color:#416180;overflow-wrap:anywhere;word-break:break-all;">${href}</a>
        </p>`
}

// Tabelas e estilo em linha: é o que os clientes de e-mail respeitam.
const renderHtml = ({ title, paragraphs, action, note }: EmailContent): string => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#1d2d3d;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1d2d3d;font-family:Arial,sans-serif;line-height:1.5;">
<tr><td align="center" style="padding:36px 16px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
    <tr><td style="padding:0 0 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding-right:14px;"><img src="cid:${LOGO_CID}" alt="" width="48" height="54" style="display:block;"></td>
            <td style="font-size:30px;line-height:1.1;font-weight:700;color:#ffffff;">Lumi<span style="color:#a9c6a2;">Track</span></td>
        </tr></table>
    </td></tr>
    <tr><td style="background-color:#ffffff;border-top:6px solid #d4e277;padding:36px 40px;color:#1d1f20;">
        <h2 style="margin:0 0 16px;color:#1d2d3d;font-size:24px;line-height:1.25;">${escapeHtml(title)}</h2>
        ${paragraphs.map((segments) => `<p>${renderParagraph(segments)}</p>`).join("\n        ")}${action ? renderAction(action) : ""}
        <hr style="border:none;border-top:1px solid #d4d4d7;margin:32px 0 20px;">
        <p style="color:#5d5d60;font-size:13px;margin:0;">${escapeHtml(note)}</p>
    </td></tr>
    <tr><td align="right" style="padding:24px 0 0;">
        <img src="cid:${LOGO_CID}" alt="" width="160" height="180" style="display:inline-block;opacity:0.45;">
    </td></tr>
    </table>
</td></tr>
</table>
</body>
</html>`

const renderText = ({ title, paragraphs, action, note }: EmailContent): string =>
    [
        title,
        ...paragraphs.map((segments) =>
            segments.map((s) => (typeof s === "string" ? s : s.strong)).join(""),
        ),
        ...(action ? [`${action.label}:\n${action.url}`] : []),
        note,
    ].join("\n\n")

/**
 * Monta o corpo das mensagens do LumiTrack no modelo comum. Todo valor entra
 * escapado no HTML, e o texto puro sai do mesmo conteúdo.
 *
 * @param content - Título, parágrafos, botão e rodapé.
 * @returns Os campos `html`, `text` e `attachments` (o logo) da mensagem.
 */
export const renderEmail = (content: EmailContent) => ({
    html: renderHtml(content),
    text: renderText(content),
    attachments: [
        {
            filename: "lumitrack.png",
            content: Buffer.from(LOGO_PNG_BASE64, "base64"),
            contentType: "image/png",
            cid: LOGO_CID,
        },
    ],
})
