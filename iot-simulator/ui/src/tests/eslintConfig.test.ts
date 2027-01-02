// @vitest-environment node
import { ESLint } from "eslint"
import { describe, expect, it } from "vitest"

const RULE = "local/no-comment-req-refs"

/** Mensagens da regra para um trecho, lido com a configuração de `filePath`. */
async function traceErrors(filePath: string, code: string): Promise<number> {
    const results = await new ESLint().lintText(code, { filePath })
    const messages = results.flatMap((result) => result.messages)
    expect(messages.filter((message) => message.fatal)).toEqual([])
    return messages.filter((message) => message.ruleId === RULE).length
}

describe("configuração do ESLint — comentário de rastreabilidade", () => {
    it.each(["src/App.tsx", "eslint.config.js"])(
        "reprova issue e fase do roadmap em %s",
        async (filePath) => {
            const code = "// ver #315\n// entregue na Fase 20\nexport {}\n"

            expect(await traceErrors(filePath, code)).toBe(2)
        },
        60_000,
    )
})
