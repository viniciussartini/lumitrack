// O endereço de contato do titular é gravado no frontend durante o build. Sem
// valor real no servidor, o site publica um canal que não recebe nada.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const script = fileURLToPath(new URL("../deploy/check-privacy-contact.sh", import.meta.url))
const variavel = "VITE_PRIVACY_CONTACT_EMAIL"
const real = "privacidade@lumitrack.app.br"

/** Roda a conferência numa pasta temporária com os arquivos informados. */
function conferir(arquivos) {
    const pasta = mkdtempSync(join(tmpdir(), "contato-"))
    try {
        for (const [nome, linhas] of Object.entries(arquivos)) {
            writeFileSync(join(pasta, nome), linhas.join("\n") + "\n")
        }
        return spawnSync("bash", [script, pasta], { encoding: "utf8" })
    } finally {
        rmSync(pasta, { recursive: true, force: true })
    }
}

for (const [caso, arquivos] of [
    ["sem arquivo de ambiente", {}],
    ["sem a variável", { ".env": ["VITE_DEMO_MODE=true"] }],
    ["variável vazia", { ".env": [`${variavel}=`] }],
    ["variável comentada", { ".env": [`# ${variavel}=${real}`] }],
    ["texto que não é e-mail", { ".env": [`${variavel}=privacidade`] }],
    ["valor do arquivo de exemplo", { ".env": [`${variavel}=privacidade@seu-dominio.com.br`] }],
    ["exemplo com maiúsculas", { ".env": [`${variavel}=privacidade@Seu-Dominio.com.br`] }],
    ["domínio de exemplo do deploy", { ".env": [`${variavel}=dpo@seu-dominio-real.exemplo`] }],
    ["domínio reservado", { ".env": [`${variavel}=dpo@example.com`] }],
    [
        "arquivo de produção sobrepondo com o fictício",
        {
            ".env": [`${variavel}=${real}`],
            ".env.production": [`${variavel}=privacidade@seu-dominio.com.br`],
        },
    ],
]) {
    test(`recusa o build: ${caso}`, () => {
        const resultado = conferir(arquivos)
        assert.equal(resultado.status, 1, resultado.stderr)
        assert.match(resultado.stderr, new RegExp(variavel))
    })
}

for (const [caso, arquivos] of [
    ["endereço real", { ".env": [`${variavel}=${real}`] }],
    ["com aspas, comentário e fim de linha do Windows", { ".env": [`${variavel}="${real}" # canal\r`] }],
    [
        "arquivo de produção sobrepondo o exemplo",
        {
            ".env": [`${variavel}=privacidade@seu-dominio.com.br`],
            ".env.production": [`${variavel}=${real}`],
        },
    ],
]) {
    test(`aceita o build: ${caso}`, () => {
        const resultado = conferir(arquivos)
        assert.equal(resultado.status, 0, resultado.stderr)
    })
}

test("o deploy confere o contato antes de construir ou migrar", () => {
    const deploy = readFileSync(new URL("../deploy/update-production.sh", import.meta.url), "utf8")
    const conferencia = deploy.indexOf("check-privacy-contact.sh")
    assert.ok(conferencia > 0)
    assert.ok(conferencia < deploy.indexOf('docker compose "${COMPOSE_ENV[@]}" build'))
    assert.ok(conferencia < deploy.indexOf("prisma migrate deploy"))
})
