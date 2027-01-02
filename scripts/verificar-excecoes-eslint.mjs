#!/usr/bin/env node
// Reprova exceção de complexidade ou de linhas por função que aponta para
// arquivo inexistente ou que está folgada. O teto certo de um arquivo é o valor
// medido arredondado para a dezena acima; quando o medido cabe na regra global,
// a exceção não deve existir. Roda com o diretório atual num pacote, usando o
// ESLint e o `eslint.config.js` dele.
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const METRICS = {
    complexity: /has a complexity of (\d+)/,
    "max-lines-per-function": /has too many lines \((\d+)\)/,
}

const ceilingOf = (setting) => {
    const option = Array.isArray(setting) ? setting[1] : undefined
    return typeof option === "number" ? option : option?.max
}

/**
 * Separa da configuração os tetos globais e os tetos por arquivo.
 *
 * @param {object[]} config - Blocos do `eslint.config.js`.
 * @returns {{ global: object, exceptions: { file: string, rule: string, ceiling: number }[] }}
 */
export function readCeilings(config) {
    const global = {}
    const exceptions = []
    for (const block of config) {
        for (const rule of Object.keys(METRICS)) {
            const ceiling = ceilingOf(block.rules?.[rule])
            if (ceiling === undefined) continue
            // O primeiro bloco que liga a regra é o que vale para o pacote.
            if (global[rule] === undefined) global[rule] = ceiling
            else exceptions.push(...(block.files ?? []).map((file) => ({ file, rule, ceiling })))
        }
    }
    return { global, exceptions }
}

/**
 * Diz o que há de errado numa exceção.
 *
 * @param {{ file: string, rule: string, ceiling: number }} exception - Teto declarado.
 * @param {number} limit - Teto global da mesma regra.
 * @param {number | undefined} measured - Maior valor no arquivo; `undefined` se não existe.
 * @returns {string | undefined} O problema, ou `undefined` quando o teto está justo.
 */
export function judge({ file, rule, ceiling }, limit, measured) {
    if (measured === undefined) return `${file}: ${rule} aponta para arquivo que não existe`
    if (measured <= limit) {
        return `${file}: ${rule} já cabe na regra global (medido ${measured}); remova a exceção`
    }
    const expected = Math.ceil(measured / 10) * 10
    if (ceiling === expected) return undefined
    return `${file}: ${rule} tem teto ${ceiling} e deve ser ${expected} (medido ${measured})`
}

async function measure(eslint, files) {
    const measured = new Map()
    for (const result of await eslint.lintFiles(files)) {
        const file = path.relative(process.cwd(), result.filePath).split(path.sep).join("/")
        const fatal = result.messages.find((message) => message.fatal)
        if (fatal) throw new Error(`${file}: ${fatal.message}`)
        for (const [rule, pattern] of Object.entries(METRICS)) {
            const values = result.messages
                .filter((message) => message.ruleId === rule)
                .map((message) => Number(pattern.exec(message.message)[1]))
            measured.set(`${file} ${rule}`, Math.max(0, ...values))
        }
    }
    return measured
}

async function main() {
    const require = createRequire(path.join(process.cwd(), "package.json"))
    const { ESLint } = require("eslint")
    const config = (await import(pathToFileURL(path.resolve("eslint.config.js")).href)).default
    const { global, exceptions } = readCeilings(config)
    const files = [...new Set(exceptions.map(({ file }) => file))].filter((file) => existsSync(file))
    // Teto zero faz a regra relatar o valor de toda função.
    const eslint = new ESLint({
        overrideConfig: {
            rules: {
                complexity: ["error", 0],
                "max-lines-per-function": [
                    "error",
                    { max: 0, skipBlankLines: true, skipComments: true },
                ],
            },
        },
    })
    const measured = files.length ? await measure(eslint, files) : new Map()
    const problems = exceptions.flatMap(
        (exception) =>
            judge(
                exception,
                global[exception.rule],
                measured.get(`${exception.file} ${exception.rule}`),
            ) ?? [],
    )

    if (problems.length === 0) return
    console.error(problems.join("\n"))
    process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
