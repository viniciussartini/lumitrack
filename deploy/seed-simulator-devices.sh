#!/usr/bin/env bash
# deploy/seed-simulator-devices.sh
#
# O iot-simulator/server não persiste estado entre reinícios. Com
# DEMO_BOOTSTRAP_ENABLED (ligado pelo docker-compose.yml), ele mesmo cria na
# subida os 11 devices que casam com os tópicos fixos de
# backend/prisma/seed-demo/topology.ts. Este script é a conferência depois do
# deploy e o conserto manual: cria via API só o que falta e liga o que estiver
# desligado, então rodar de novo não duplica nada.
#
# A lista abaixo espelha DEMO_DEVICES, de
# iot-simulator/server/src/simulation/demoBootstrap.ts. Se um lado mudar
# (topology.ts ganhar ou perder medidor), os dois arquivos precisam mudar junto.
#
# As chamadas HTTP rodam via `fetch` nativo do Node (Node 18+, sem
# dependência extra) — a imagem `node:24-slim` do backend não tem `curl`
# instalado, e instalar um binário extra só para este script pontual não
# vale o aumento de superfície da imagem que roda o serviço o tempo todo.
#
# Roda de DENTRO do container `backend` (docker compose exec) porque é um
# container já presente na rede interna do compose com Node disponível — a
# API do simulador (porta 4100) é alcançável por qualquer container dessa
# rede via DNS interno, no hostname do serviço (`simulator`), nunca do host
# (sem `ports:` publicado — ver docker-compose.yml e ADR-0017).
#
# Requer SIMULATOR_API_TOKEN, BROKER_USERNAME, BROKER_PASSWORD já presentes
# em iot-simulator/server/.env (mesmos valores usados no db:seed:demo do
# backend, via SIMULATOR_BROKER_USERNAME/PASSWORD — ver backend/.env.example).
#
# Uso: ./deploy/seed-simulator-devices.sh
# Pré-requisito: `docker compose exec backend tsx prisma/seed-demo.ts` já rodou.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

# shellcheck disable=SC1091
set -a && source iot-simulator/server/.env && set +a

if [ -z "${SIMULATOR_API_TOKEN:-}" ]; then
    echo "SIMULATOR_API_TOKEN não configurado em iot-simulator/server/.env — abortando." >&2
    exit 1
fi

# name|topic|profile|nominalVoltage|nominalPowerW|powerFactorBase|noiseAmplitudePercent
# Valores idênticos a DEMO_DEVICES em
# iot-simulator/server/src/simulation/demoBootstrap.ts — não reinventar
# calibração aqui, só espelhar. `|` como delimitador (não tab — heredoc
# entre bash e o script Node embutido não preserva `\t` de forma confiável).
DEVICES_LIST="Medidor Geral — Casa Demo|lumitrack/demo/residencial/geral|RESIDENTIAL_STEADY|220|3500|0.92|2
Sala de Estar|lumitrack/demo/residencial/sala|RESIDENTIAL_STEADY|220|900|0.93|2
Cozinha|lumitrack/demo/residencial/cozinha|RESIDENTIAL_STEADY|220|1900|0.9|3
Quarto Casal|lumitrack/demo/residencial/quarto-casal|RESIDENTIAL_STEADY|220|750|0.93|2
Banheiro — Chuveiro Elétrico|lumitrack/demo/residencial/banheiro|RESIDENTIAL_STEADY|220|4800|0.98|1
Área de Serviço|lumitrack/demo/residencial/area-servico|RESIDENTIAL_STEADY|220|1100|0.88|3
Medidor Geral — Metalúrgica Demo|lumitrack/demo/comercial/geral|INDUSTRIAL_MOTOR|380|19000|0.88|2
Administrativo|lumitrack/demo/comercial/administrativo|COMMERCIAL_HVAC|380|2200|0.92|2
Torno CNC|lumitrack/demo/comercial/torno-cnc|INDUSTRIAL_MOTOR|380|4800|0.85|2
Máquina de Solda MIG/MAG|lumitrack/demo/comercial/solda|INDUSTRIAL_MOTOR|380|3600|0.8|4
Compressor de Ar Industrial|lumitrack/demo/comercial/compressor|INDUSTRIAL_MOTOR|380|7800|0.86|1"

# Node roda DENTRO do container backend via stdin (evita qualquer problema
# de escaping entre bash local → ssh → docker compose exec → sh -c). O
# token e a lista de devices chegam por variável de ambiente, nunca
# interpolados como texto no script.
DEVICES_LIST="$DEVICES_LIST" SIMULATOR_API_TOKEN="$SIMULATOR_API_TOKEN" \
    docker compose exec -T \
    -e DEVICES_LIST -e SIMULATOR_API_TOKEN \
    backend node <<'NODE_SCRIPT'
const API = "http://simulator:4100"
const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.SIMULATOR_API_TOKEN}`,
}

async function call(path, body) {
    const method = body ? "POST" : "GET"
    const res = await fetch(`${API}${path}`, { method, headers, body: body && JSON.stringify(body) })
    if (!res.ok) {
        throw new Error(`${method} ${path} falhou (HTTP ${res.status}). Confira se o serviço 'simulator' está de pé.`)
    }
    return res.json()
}

// O simulador aceita tópico repetido, e dois medidores no mesmo tópico dobram
// o consumo gravado: a existência é conferida por tópico, não por rede.
async function main() {
    const networks = await call("/api/networks")
    const devices = networks.flatMap((item) => item.devices)
    const rows = process.env.DEVICES_LIST.trim().split("\n")

    // Com o tópico já repetido, ligar ou criar qualquer coisa poderia piorar.
    const repeated = rows
        .map((row) => row.split("|")[1])
        .filter((topic) => devices.filter((device) => device.topic === topic).length > 1)
    if (repeated.length > 0) {
        throw new Error(
            `Há mais de um device no mesmo tópico (${repeated.join(", ")}), e o consumo gravado dobra. ` +
                "Reinicie o serviço 'simulator', que recria a lista do zero.",
        )
    }

    const existing = new Map(devices.map((device) => [device.topic, device]))
    let network = networks.find((item) => item.name === "Demo")
    let created = 0

    for (const row of rows) {
        const [name, topic, profile, nominalVoltage, nominalPowerW, powerFactorBase, noiseAmplitudePercent] =
            row.split("|")
        let device = existing.get(topic)

        if (!device) {
            network ??= await call("/api/networks", { name: "Demo" })
            console.log(`==> Criando device '${name}' (${topic}, perfil ${profile})...`)
            device = await call(`/api/networks/${network.id}/devices`, {
                name,
                topic,
                params: {
                    profile,
                    nominalVoltage: Number(nominalVoltage),
                    nominalPowerW: Number(nominalPowerW),
                    powerFactorBase: Number(powerFactorBase),
                    noiseAmplitudePercent: Number(noiseAmplitudePercent),
                },
            })
            created += 1
        }

        if (!device.poweredOn) await call(`/api/devices/${device.id}/power`, { on: true })
    }

    console.log(`==> Concluído: ${created} device(s) criado(s), ${rows.length - created} já existiam.`)
}

main().catch((err) => {
    console.error(err.message)
    process.exit(1)
})
NODE_SCRIPT
