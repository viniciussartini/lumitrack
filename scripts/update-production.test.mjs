// Uma parada no meio do deploy não pode virar "já está atualizado" na execução
// seguinte. git, docker e id são dublês: nada é baixado nem construído.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { fileURLToPath } from "node:url"

const git = `#!/usr/bin/env bash
case "$*" in
    "rev-parse --abbrev-ref HEAD") echo main ;;
    "rev-parse HEAD") cat "$DUBLE/head" ;;
    "rev-parse origin/main") echo novo ;;
    pull*) echo novo >"$DUBLE/head" ;;
    diff*) echo frontend/src/main.tsx ;;
esac
`

test("recusa do contato continua recusando na execução seguinte, sem arquivo de estado", () => {
    const pasta = mkdtempSync(join(tmpdir(), "deploy-"))
    try {
        for (const sub of ["deploy", "frontend", "bin"]) mkdirSync(join(pasta, sub))
        for (const nome of ["update-production.sh", "check-privacy-contact.sh"]) {
            const origem = fileURLToPath(new URL(`../deploy/${nome}`, import.meta.url))
            copyFileSync(origem, join(pasta, "deploy", nome))
        }
        writeFileSync(join(pasta, "head"), "antigo\n")
        for (const [nome, conteudo] of Object.entries({
            git,
            id: "#!/usr/bin/env bash\necho lumitrack\n",
            docker: "#!/usr/bin/env bash\nexit 0\n",
        })) {
            writeFileSync(join(pasta, "bin", nome), conteudo)
            chmodSync(join(pasta, "bin", nome), 0o755)
        }
        const rodar = () =>
            spawnSync("bash", [join(pasta, "deploy", "update-production.sh")], {
                encoding: "utf8",
                env: {
                    ...process.env,
                    DUBLE: pasta,
                    PATH: `${join(pasta, "bin")}${delimiter}${process.env.PATH}`,
                },
            })

        for (const execucao of [rodar(), rodar()]) {
            assert.equal(execucao.status, 1, execucao.stdout + execucao.stderr)
            assert.match(execucao.stderr, /VITE_PRIVACY_CONTACT_EMAIL/)
        }
    } finally {
        rmSync(pasta, { recursive: true, force: true })
    }
})
