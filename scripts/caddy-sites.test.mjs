// Sites adicionais no mesmo Caddy entram por configuração do servidor: se o
// Caddyfile ou o compose deixarem de oferecer o ponto de extensão, o operador
// volta a editar arquivo versionado no servidor e o deploy passa a abortar.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8")

test("o Caddyfile importa a pasta de sites adicionais", () => {
    assert.match(ler("deploy/Caddyfile"), /^import \/etc\/caddy\/sites\/\*\.caddy$/m)
})

test("o compose monta a pasta somente leitura, com padrão vazio no repositório", () => {
    const linha = "- ${CADDY_SITES_DIR:-./deploy/caddy-sites}:/etc/caddy/sites:ro"
    assert.ok(ler("docker-compose.yml").includes(linha))
    assert.ok(existsSync(new URL("../deploy/caddy-sites/.gitkeep", import.meta.url)))
})
