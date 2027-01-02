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
    it.each(["src/app.ts", "eslint.config.js"])(
        "reprova issue e fase do roadmap em %s",
        async (filePath) => {
            const code = "// ver #315\n// entregue na Fase 20\nexport {}\n"

            expect(await traceErrors(filePath, code)).toBe(2)
        },
        60_000,
    )
})

describe("configuração do ESLint — contrato documentado", () => {
    const code = "export function semContrato(): void {}\n"

    async function missingDocs(filePath: string): Promise<number> {
        const results = await new ESLint().lintText(code, { filePath })
        const messages = results.flatMap((result) => result.messages)
        expect(messages.filter((message) => message.fatal)).toEqual([])
        return messages.filter((message) => message.ruleId === "jsdoc/require-jsdoc").length
    }

    it.each(["src/app.ts", "src/shared/pagination.ts", "src/modules/report/generators/format.ts"])(
        "exige bloco em export de %s",
        async (filePath) => {
            expect(await missingDocs(filePath)).toBeGreaterThan(0)
        },
        60_000,
    )

    it.each(["src/modules/area/area.routes.ts", "src/modules/area/area.schema.ts"])(
        "não exige em %s",
        async (filePath) => {
            expect(await missingDocs(filePath)).toBe(0)
        },
        60_000,
    )
})
