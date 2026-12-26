// O simulador guarda rede e medidores só em memória. Se o compose deixar de
// mandar criá-los na subida, um reinício para a ingestão sem nenhum erro; se o
// script de seed deixar de pular o que já existe, dois emissores publicam no
// mesmo tópico e o consumo gravado dobra.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { once } from "node:events"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8")

const script = ler("deploy/seed-simulator-devices.sh")
const listaDeMedidores = script.match(/DEVICES_LIST="([^"]*)"/)[1]
const programa = script.match(/<<'NODE_SCRIPT'\n([\s\S]*?)\nNODE_SCRIPT\n/)[1]
const topicos = listaDeMedidores
    .trim()
    .split("\n")
    .map((linha) => linha.split("|")[1])

async function simuladorFalso(redes = []) {
    const lerCorpo = async (requisicao) => {
        let corpo = ""
        for await (const parte of requisicao) corpo += parte
        return JSON.parse(corpo)
    }
    const medidores = () => redes.flatMap((rede) => rede.devices)
    const servidor = createServer(async (requisicao, resposta) => {
        const responder = (status, dado) => {
            resposta.writeHead(status, { "Content-Type": "application/json" })
            resposta.end(JSON.stringify(dado))
        }
        const rota = `${requisicao.method} ${requisicao.url}`
        if (rota === "GET /api/networks") return responder(200, redes)
        if (rota === "POST /api/networks") {
            const rede = { id: randomUUID(), ...(await lerCorpo(requisicao)), devices: [] }
            redes.push(rede)
            return responder(201, rede)
        }
        const criacao = rota.match(/^POST \/api\/networks\/([^/]+)\/devices$/)
        if (criacao) {
            const medidor = { id: randomUUID(), ...(await lerCorpo(requisicao)), poweredOn: false }
            redes.find((rede) => rede.id === criacao[1]).devices.push(medidor)
            return responder(201, medidor)
        }
        const energia = rota.match(/^POST \/api\/devices\/([^/]+)\/power$/)
        if (energia) {
            const medidor = medidores().find((item) => item.id === energia[1])
            medidor.poweredOn = (await lerCorpo(requisicao)).on
            return responder(200, medidor)
        }
        return responder(404, {})
    })
    servidor.listen(0, "127.0.0.1")
    await once(servidor, "listening")
    return {
        url: `http://127.0.0.1:${servidor.address().port}`,
        redes,
        medidores,
        fechar: () => servidor.close(),
    }
}

async function rodarSeed(url) {
    const processo = spawn(process.execPath, ["-"], {
        env: { DEVICES_LIST: listaDeMedidores, SIMULATOR_API_TOKEN: "token-de-teste" },
    })
    let saida = ""
    processo.stdout.on("data", (parte) => (saida += parte))
    processo.stderr.on("data", (parte) => (saida += parte))
    processo.stdin.end(programa.replace("http://simulator:4100", url))
    const [codigo] = await once(processo, "close")
    return { codigo, saida }
}

async function rodarSeedComSucesso(url) {
    const { codigo, saida } = await rodarSeed(url)
    assert.equal(codigo, 0, saida)
}

function assertUmLigadoPorTopico(simulador) {
    const ligados = simulador.medidores().filter((medidor) => medidor.poweredOn)
    assert.deepEqual(ligados.map((medidor) => medidor.topic).sort(), [...topicos].sort())
    assert.equal(simulador.medidores().length, topicos.length)
}

test("o compose manda o simulador criar os medidores na subida", () => {
    const simulador = ler("docker-compose.yml").match(/^ {2}simulator:\n([\s\S]*?)(?=^ {2}\w)/m)[1]
    assert.match(simulador, /^ {6}DEMO_BOOTSTRAP_ENABLED: "true"$/m)
})

test("o seed cria e liga os medidores num simulador vazio", async () => {
    const simulador = await simuladorFalso()
    try {
        await rodarSeedComSucesso(simulador.url)
        assertUmLigadoPorTopico(simulador)
    } finally {
        simulador.fechar()
    }
})

test("o seed não duplica medidores que já existem", async () => {
    const simulador = await simuladorFalso()
    try {
        await rodarSeedComSucesso(simulador.url)
        await rodarSeedComSucesso(simulador.url)
        assertUmLigadoPorTopico(simulador)
        assert.equal(simulador.redes.length, 1)
    } finally {
        simulador.fechar()
    }
})

test("o seed completa o que falta e religa o que está desligado", async () => {
    const desligado = { id: randomUUID(), topic: topicos[0], poweredOn: false }
    const simulador = await simuladorFalso([
        { id: randomUUID(), name: "Demo", devices: [desligado] },
    ])
    try {
        await rodarSeedComSucesso(simulador.url)
        assertUmLigadoPorTopico(simulador)
        assert.equal(simulador.redes.length, 1)
    } finally {
        simulador.fechar()
    }
})

test("o seed reconhece o medidor pelo tópico, em qualquer rede", async () => {
    const emOutraRede = { id: randomUUID(), topic: topicos[0], poweredOn: true }
    const simulador = await simuladorFalso([
        { id: randomUUID(), name: "Bancada", devices: [emOutraRede] },
    ])
    try {
        await rodarSeedComSucesso(simulador.url)
        assertUmLigadoPorTopico(simulador)
    } finally {
        simulador.fechar()
    }
})

test("o seed falha, sem mexer em nada, se um tópico tiver dois medidores", async () => {
    const ligado = { id: randomUUID(), topic: topicos[0], poweredOn: true }
    const desligado = { id: randomUUID(), topic: topicos[0], poweredOn: false }
    const simulador = await simuladorFalso([
        { id: randomUUID(), name: "Demo", devices: [ligado, desligado] },
    ])
    try {
        const { codigo, saida } = await rodarSeed(simulador.url)
        assert.notEqual(codigo, 0, saida)
        assert.ok(saida.includes(topicos[0]), saida)
        assert.equal(simulador.medidores().length, 2)
        assert.equal(desligado.poweredOn, false)
    } finally {
        simulador.fechar()
    }
})
