import nodemailer from "nodemailer"
import { env } from "@/config/env.js"

// Transporter
// O transporter é criado uma única vez e reutilizado em todos os envios.
// Em desenvolvimento/testes, usar o Mailtrap (mailtrap.io) ou
// Ethereal (ethereal.email) — serviços que capturam e-mails sem entregá-los.
export const transporter = nodemailer.createTransport({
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
