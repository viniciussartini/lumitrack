import { randomInt } from "node:crypto"
import { passwordSchema } from "@/shared/validation/passwordSchema.js"
import { DEMO_COMMERCIAL_EMAIL, DEMO_RESIDENTIAL_EMAIL } from "@/shared/config/demoAccounts.js"

// Sem default fixo — uma senha versionada, mesmo sintética, é exatamente o
// que o gitleaks existe para pegar. `DEMO_SEED_PASSWORD` configura um
// valor fixo (útil para repetir login manualmente entre re-seeds); sem
// ela, gera uma nova a cada execução, que não é exibida nem persistida.
function randomSeedPassword(): string {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    const lower = "abcdefghijkmnpqrstuvwxyz"
    const digits = "23456789"
    const special = "!@#$%^&*"
    // randomInt (não randomBytes % length) — sem o viés de módulo que
    // sub-representa os últimos caracteres de cada charset.
    const pick = (charset: string) => charset[randomInt(charset.length)]!
    const filler = Array.from({ length: 12 }, () => pick(upper + lower + digits + special)).join("")
    // Satisfaz passwordSchema (mín. 15, maiúscula, minúscula, número, especial, sem espaços).
    return `${pick(upper)}${pick(lower)}${pick(digits)}${pick(special)}${filler}`
}

// `||`, não `??`: um .env com a linha `DEMO_SEED_PASSWORD=` (sem valor,
// caso comum do .env.example copiado sem edição) define a variável como
// string vazia, não undefined — `??` deixaria essa string vazia passar
// direto pro passwordSchema e falhar a validação de tamanho.
export const DEMO_PASSWORD = process.env["DEMO_SEED_PASSWORD"] || randomSeedPassword()

/**
 * Confere a senha das contas de demonstração antes de o seed apagar as que
 * existem: recusada só no cadastro, o ambiente ficaria sem elas.
 *
 * @param password - Senha que as contas receberão.
 * @throws Error quando a senha não passa na regra do cadastro.
 */
export function assertSeedPassword(password: string): void {
    const issue = passwordSchema.safeParse(password).error?.issues[0]
    if (issue) throw new Error(`DEMO_SEED_PASSWORD recusada: ${issue.message}`)
}

/**
 * Endereço e credenciais do broker MQTT gravados nos medidores de
 * demonstração. Os padrões repetem os de exemplo do simulador: é dado
 * sintético, não segredo de produção.
 *
 * Usa `||` porque o arquivo de exemplo traz as variáveis em branco, e `??`
 * gravaria o texto vazio.
 *
 * @param env Variáveis de ambiente do processo de carga.
 * @returns Host, usuário e senha (em texto claro) do broker.
 */
export function resolveDemoBroker(env: NodeJS.ProcessEnv) {
    return {
        host: env["DEMO_METER_HOST"] || "localhost",
        username: env["SIMULATOR_BROKER_USERNAME"] || "sim-demo-user",
        password: env["SIMULATOR_BROKER_PASSWORD"] || "sim-demo-pass",
    }
}

export { DEMO_COMMERCIAL_EMAIL, DEMO_RESIDENTIAL_EMAIL }
