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

describe("configuração do ESLint — valor arbitrário do Tailwind", () => {
    async function violations(className: string): Promise<number> {
        const code = `export const classes = "${className}"\n`
        const results = await new ESLint().lintText(code, { filePath: "src/App.tsx" })
        const messages = results.flatMap((result) => result.messages)
        expect(messages.filter((message) => message.fatal)).toEqual([])
        return messages.filter((message) => message.ruleId === "local/no-arbitrary-value").length
    }

    it.each([
        "text-[13px]",
        "tracking-[.07em]",
        "leading-[1.55]",
        "max-w-[40ch]",
        "lg:max-h-[70vh]",
        "w-[50vw]",
        "gap-[clamp(14px,1.6vw,20px)]",
        "p-[10px_12px]",
        "h-[100dvh]",
        "max-h-[90svh]",
        "w-[calc(100%-2rem)]",
        "w-[min(92vw,420px)]",
        "h-[max(50vh,300px)]",
        "text-[length:13px]",
    ])(
        "reprova %s",
        async (className) => {
            expect(await violations(className)).toBe(1)
        },
        60_000,
    )

    it("relata cada valor da mesma string", async () => {
        expect(await violations("mt-[3px] w-[400px]")).toBe(2)
    }, 60_000)

    it("aceita token nomeado e valor que não é medida", async () => {
        expect(await violations("tracking-07em grid-cols-[1fr_2fr]")).toBe(0)
    }, 60_000)
})
