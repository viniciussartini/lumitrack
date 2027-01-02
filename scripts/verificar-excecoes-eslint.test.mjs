import assert from "node:assert/strict"
import { test } from "node:test"

import { judge, readCeilings } from "./verificar-excecoes-eslint.mjs"

const exception = { file: "src/a.ts", rule: "complexity", ceiling: 20 }

test("aceita o teto igual ao medido arredondado para a dezena", () => {
    assert.equal(judge(exception, 12, 14), undefined)
    assert.equal(judge(exception, 12, 20), undefined)
})

test("reprova arquivo inexistente, exceção desnecessária e teto folgado ou curto", () => {
    assert.match(judge(exception, 12, undefined), /não existe/)
    assert.match(judge(exception, 12, 12), /cabe na regra global/)
    assert.match(judge({ ...exception, ceiling: 30 }, 12, 14), /deve ser 20/)
    assert.match(judge(exception, 12, 21), /deve ser 30/)
})

test("trata o primeiro bloco como global e os seguintes como exceção", () => {
    const config = [
        {
            files: ["**/*.ts"],
            rules: {
                complexity: ["error", 12],
                "max-lines-per-function": ["error", { max: 60 }],
            },
        },
        { files: ["**/*.test.ts"], rules: { "max-lines-per-function": "off" } },
        {
            files: ["src/a.ts", "src/b.ts"],
            rules: { "max-lines-per-function": ["error", { max: 90 }] },
        },
    ]

    assert.deepEqual(readCeilings(config), {
        global: { complexity: 12, "max-lines-per-function": 60 },
        exceptions: [
            { file: "src/a.ts", rule: "max-lines-per-function", ceiling: 90 },
            { file: "src/b.ts", rule: "max-lines-per-function", ceiling: 90 },
        ],
    })
})
