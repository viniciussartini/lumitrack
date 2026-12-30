// A configuração do simulador só sobrevive a um deploy se o caminho do arquivo,
// o volume e o dono da pasta na imagem concordarem. Qualquer um que falte faz o
// simulador voltar ao padrão a cada recriação, sem erro que derrube o deploy.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8")

const compose = ler("docker-compose.yml")
const simulador = compose.match(/^ {2}simulator:\n([\s\S]*?)(?=^ {2}\w)/m)[1]

test("o compose grava a configuração do simulador num volume", () => {
    assert.match(simulador, /^ {6}SIMULATOR_STATE_FILE: \/app\/data\/state\.json$/m)
    assert.match(simulador, /^ {6}- simulator_data:\/app\/data$/m)
    assert.match(compose, /^volumes:\n(?: {2}\w+:\n)* {2}simulator_data:/m)
})

test("sem arquivo gravado, o simulador cria os medidores de demonstração", () => {
    assert.match(simulador, /^ {6}DEMO_BOOTSTRAP_ENABLED: "true"$/m)
})

test("a imagem entrega a pasta da configuração ao usuário do processo", () => {
    const dockerfile = ler("iot-simulator/server/Dockerfile")
    assert.match(dockerfile, /^RUN mkdir \/app\/data && chown node:node \/app\/data$/m)
    assert.ok(dockerfile.indexOf("mkdir /app/data") < dockerfile.indexOf("\nUSER node"))
})

test("o deploy não recria medidores por fora do simulador", () => {
    assert.doesNotMatch(ler("deploy/update-production.sh"), /seed-simulator-devices/)
})
