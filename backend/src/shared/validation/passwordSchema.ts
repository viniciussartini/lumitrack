import { z } from "zod"
import breachedPasswords from "@/shared/validation/breached-passwords.json" with { type: "json" }

// O bcrypt descarta o que passar de 72 bytes: acima disso, duas senhas com o
// mesmo começo seriam a mesma senha.
const BCRYPT_MAX_BYTES = 72

// Em minúsculas, e só com as que passariam pelas outras regras: a comparação
// ignora a caixa, porque trocar uma letra para maiúscula é a primeira variação
// que um ataque tenta.
const BREACHED = new Set<string>(breachedPasswords)

// Regra de força compartilhada entre o cadastro e a redefinição de senha.
export const passwordSchema = z
    .string()
    .min(15, { message: "A senha deve ter ao menos 15 caracteres" })
    .regex(/[A-Z]/, { message: "A senha deve conter ao menos uma letra maiúscula" })
    .regex(/[a-z]/, { message: "A senha deve conter ao menos uma letra minúscula" })
    .regex(/[0-9]/, { message: "A senha deve conter ao menos um número" })
    .regex(/[^A-Za-z0-9]/, { message: "A senha deve conter ao menos um caractere especial" })
    .regex(/^\S*$/, { message: "A senha não pode conter espaços" })
    .refine((password) => !BREACHED.has(password.toLowerCase()), {
        message: "Esta senha aparece em vazamentos conhecidos. Escolha outra",
    })
    .refine((password) => Buffer.byteLength(password, "utf8") <= BCRYPT_MAX_BYTES, {
        message: "Senha longa demais: use até 72 caracteres (letras acentuadas contam em dobro)",
    })
