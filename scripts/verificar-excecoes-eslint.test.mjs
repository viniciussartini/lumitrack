import assert from "node:assert/strict"
import { test } from "node:test"

import { judge, readCeilings } from "./verificar-excecoes-eslint.mjs"

const exception = { file: "src/a.ts", rule: "complexity", ceiling: 20 }

const lines = { file: "src/a.ts", rule: "max-lines-per-function", ceiling: 90 }

test("aceita o teto igual ao medido arredondado para o passo da regra", () => {
    assert.equal(judge({ ...exception, ceiling: 15 }, 12, 13), undefined)
    assert.equal(judge(exception, 12, 20), undefined)
    assert.equal(judge(lines, 60, 81), undefined)
    assert.equal(judge(lines, 60, 90), undefined)
})

test("reprova arquivo inexistente, exceção desnecessária e teto folgado ou curto", () => {
    assert.match(judge(exception, 12, undefined), /não existe/)
    assert.match(judge(exception, 12, 12), /cabe na regra global/)
    assert.match(judge(exception, 12, 14), /deve ser 15/)
    assert.match(judge(exception, 12, 21), /deve ser 25/)
    assert.match(judge(lines, 60, 91), /deve ser 100/)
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
        forbidden: [],
    })
})

const globalBlock = { files: ["**/*.ts"], rules: { complexity: ["error", 12] } }

test("reprova regra desligada fora dos testes", () => {
    const config = [
        globalBlock,
        { files: ["**/*.test.ts", "tests/e2e/**/*.spec.ts"], rules: { complexity: "off" } },
        { files: ["src/a.ts", "**/*.test.ts"], rules: { complexity: "off" } },
        { files: ["src/b.ts"], rules: { "max-lines-per-function": [0] } },
    ]

    const { forbidden } = readCeilings(config)

    assert.equal(forbidden.length, 2)
    assert.match(forbidden[0], /src\/a\.ts.*complexity/)
    assert.match(forbidden[1], /src\/b\.ts.*max-lines-per-function/)
})

test("reprova severidade que não faz o lint falhar", () => {
    const config = [
        globalBlock,
        { files: ["src/a.ts"], rules: { complexity: "warn" } },
        { files: ["src/b.ts"], rules: { complexity: ["warn", 15] } },
        { files: ["src/c.ts"], rules: { complexity: [1, 15] } },
        { files: ["src/d.ts"], rules: { complexity: [2, 15] } },
    ]

    const { forbidden, exceptions } = readCeilings(config)

    assert.equal(forbidden.length, 3)
    assert.match(forbidden[1], /src\/b\.ts.*complexity/)
    assert.deepEqual(exceptions, [{ file: "src/d.ts", rule: "complexity", ceiling: 15 }])
})

test("reprova teto global declarado só como aviso", () => {
    const { forbidden } = readCeilings([{ files: ["**/*.ts"], rules: { complexity: ["warn", 12] } }])

    assert.equal(forbidden.length, 1)
})

test("reprova bloco sem files que muda o teto do pacote inteiro", () => {
    for (const setting of [["error", 40], "off"]) {
        const { forbidden } = readCeilings([globalBlock, { rules: { complexity: setting } }])

        assert.equal(forbidden.length, 1)
        assert.match(forbidden[0], /sem files.*complexity/)
    }
})
