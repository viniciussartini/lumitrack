import { scryptSync } from "node:crypto"
import { z } from "zod"
import breachedPasswords from "@/shared/validation/breached-passwords.json" with { type: "json" }

// O bcrypt descarta o que passar de 72 bytes: acima disso, duas senhas com o
// mesmo começo seriam a mesma senha.
const BCRYPT_MAX_BYTES = 72

// scrypt de cada senha em minúsculas: a lista tem nomes e números de pessoas,
// que não precisam ficar legíveis no repositório. O sal é fixo para a comparação
// por conjunto funcionar, e o custo, baixo o bastante para um cálculo por
// cadastro. Ignorar a caixa cobre a primeira variação que um ataque tenta,
// trocar uma letra para maiúscula.
const BREACHED = new Set<string>(breachedPasswords)

const LIST_SALT = "lumitrack:breached-passwords"
const LIST_COST = { N: 4096, r: 8, p: 1 }

const isBreached = (password: string): boolean =>
    BREACHED.has(scryptSync(password.toLowerCase(), LIST_SALT, 32, LIST_COST).toString("hex"))

// Bases que a lista de vazamentos não cobre em todas as combinações de número e
// símbolo, mais o nome do serviço.
const COMMON_WORDS = new Set(
    [
        ["senha", "minhasenha", "senhasenha", "senhasegura", "mudar", "trocar", "acesso"],
        ["password", "passw", "welcome", "letmein", "admin", "administrador", "root"],
        ["qwerty", "qwertyuiop", "asdfgh", "asdfghjkl", "abc", "abcd", "abcdef", "abcdefgh"],
        ["brasil", "bemvindo", "lumitrack", "lumitracksenha", "senhalumitrack"],
    ].flat(),
)

// Só as letras: números e símbolos em volta de uma palavra não a tornam forte.
const isCommonWord = (password: string): boolean =>
    COMMON_WORDS.has(password.toLowerCase().replace(/[^a-z]/g, ""))

// Regra de força compartilhada entre o cadastro e a redefinição de senha.
export const passwordSchema = z
    .string()
    .min(15, { message: "A senha deve ter ao menos 15 caracteres" })
    .regex(/[A-Z]/, { message: "A senha deve conter ao menos uma letra maiúscula" })
    .regex(/[a-z]/, { message: "A senha deve conter ao menos uma letra minúscula" })
    .regex(/[0-9]/, { message: "A senha deve conter ao menos um número" })
    .regex(/[^A-Za-z0-9]/, { message: "A senha deve conter ao menos um caractere especial" })
    .regex(/^\S*$/, { message: "A senha não pode conter espaços" })
    .refine((password) => !isBreached(password), {
        message: "Esta senha aparece em vazamentos conhecidos. Escolha outra",
    })
    .refine((password) => !isCommonWord(password), {
        message: "Senha previsível: não use só uma palavra comum com números e símbolos",
    })
    .refine((password) => Buffer.byteLength(password, "utf8") <= BCRYPT_MAX_BYTES, {
        message: "Senha longa demais: use até 72 caracteres (letras acentuadas contam em dobro)",
    })
