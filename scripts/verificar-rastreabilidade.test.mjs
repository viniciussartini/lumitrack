import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { findTraceRef } from "../backend/eslint-rules/no-comment-req-refs.js"
import { findInSource } from "./verificar-rastreabilidade.mjs"

test("reconhece requisito, issue e fase do roadmap", () => {
    for (const [text, ref] of [
        ["regra da RN34", "RN34"],
        ["Rastreado em #315.", "#315"],
        ["(issues #323/#328)", "#323"],
        ["extensão da Fase 20", "Fase 20"],
        ["endereçadas nas Fases 16-18", "Fases 16"],
        ["* fundação da Fase\n     * 22", "Fase\n     * 22"],
    ]) {
        assert.equal(findTraceRef(text), ref)
    }
})

test("não confunde cor, entidade HTML, âncora ou fase elétrica com rastreabilidade", () => {
    for (const text of [
        "--color-bg: #172230",
        "(#5980a6, acima)",
        "preto #000 e #000000",
        "apóstrofo vira &#39;",
        "ver guia.md#12-passos",
        "corrente da fase 1",
        "fases A, B e C",
        "porta #5",
    ]) {
        assert.equal(findTraceRef(text), undefined, text)
    }
})

test("acusa o comentário e a linha nos arquivos fora do alcance do lint", () => {
    for (const [path, source] of [
        ["scripts/x.mjs", "const a = 1\n// ver #315\n"],
        ["lint-staged.config.js", "const a = 1\n/* Fase 2 */\n"],
        ["frontend/src/styles/x.css", "a {}\n/* Fase 2 */\n"],
        ["backend/prisma/schema.prisma", "model A {\n\t/// RN34\n}\n"],
        ["backend/.env.example", "A=1\n# ver #315\n"],
        ["docker-compose.yml", "services:\n# Fase 2\n"],
        ["backend/.prettierignore", "*\n# ver #315\n"],
        ["frontend/.dependency-cruiser.cjs", "const a = 1\n// Fase 2\n"],
        [".gitleaks.toml", "title = 'x'\n# ver #315\n"],
        [".husky/pre-commit", "#!/bin/sh\n# Fase 2\n"],
        ["deploy/backup.service", "[Unit]\n# ver #315\n"],
        ["deploy/backup.timer", "[Timer]\n# Fase 2\n"],
        ["frontend/index.html", "<head>\n<!-- ver #315 -->\n"],
        ["frontend/index.html", "<script>\n// Fase 2\n</script>\n"],
    ]) {
        assert.equal(findInSource(path, source)[0]?.line, 2, path)
    }
})

test("olha só o comentário, e só nos arquivos que cobre", () => {
    assert.deepEqual(findInSource("scripts/x.mjs", 'const url = "https://a.test/#315"\n'), [])
    assert.deepEqual(findInSource("frontend/src/x.css", "a { color: #222; }\n"), [])
    assert.deepEqual(findInSource(".agents/scripts/x.mjs", "// ver #315\n"), [])
    assert.deepEqual(findInSource("backend/src/app.ts", "// ver #315\n"), [])
    assert.deepEqual(findInSource("frontend/index.html", '<a href="#12">Fase 2</a>\n'), [])
})

test("os quatro pacotes usam a mesma regra", () => {
    const [first, ...others] = ["backend", "frontend", "iot-simulator/server", "iot-simulator/ui"].map(
        (pkg) =>
            readFileSync(new URL(`../${pkg}/eslint-rules/no-comment-req-refs.js`, import.meta.url), "utf8"),
    )
    for (const other of others) assert.equal(other, first)
})
