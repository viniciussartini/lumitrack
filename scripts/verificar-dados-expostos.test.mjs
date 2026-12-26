import { test } from "node:test"
import assert from "node:assert/strict"

import { lerTermos, verificarTexto } from "./verificar-dados-expostos.mjs"

// Os exemplos são montados em pedaços para este arquivo passar na própria verificação.
const j = (...partes) => partes.join("")
const regras = (texto, termos) => verificarTexto(texto, termos).map((a) => a.regra)

test("barra caminho de usuário local", () => {
    for (const texto of [j("/home", "/fulano/projeto"), j("/Users", "/fulano/x"), j("C:\\Users", "\\fulano\\x")]) {
        assert.deepEqual(regras(texto), ["caminho local"], texto)
    }
})

test("aceita caminho com marcador, usuário genérico de contêiner e rota /home", () => {
    for (const texto of [j("/home", "/<usuario>/app"), j("/home", "/node/app"), j("/home", "/runner/work"), "GET /home/"]) {
        assert.deepEqual(regras(texto), [], texto)
    }
})

test("barra nome de host de servidor", () => {
    for (const texto of [j("srv", "123456.provedor.cloud"), j("vps", "-42.provedor.net"), j("203-0-1-9", ".sslip.io")]) {
        assert.deepEqual(regras(texto), ["host de servidor"], texto)
    }
})

test("barra acesso SSH com usuário e host reais", () => {
    for (const texto of [j("ssh ", "fulano", "@maquina.net"), j("scp arq ", "fulano", "@maquina.net:/tmp")]) {
        assert.deepEqual(regras(texto), ["acesso SSH"], texto)
    }
})

test("aceita acesso SSH com marcador, variável, domínio de exemplo e remoto do git", () => {
    for (const texto of [
        "ssh <usuario>@<host-da-vps>",
        'ssh "$USUARIO@$HOST"',
        j("ssh ", "deploy@example.com"),
        j("ssh ", "-T git@github.com"),
    ]) {
        assert.deepEqual(regras(texto), [], texto)
    }
})

test("barra IP público em URL e em acesso", () => {
    for (const texto of [j("http://", "45.10.20.30:3000"), j("admin@", "45.10.20.30")]) {
        assert.deepEqual(regras(texto), ["IP público"], texto)
    }
})

test("aceita IP local, privado e de documentação, e número sem URL nem acesso", () => {
    const aceitos = ["127.0.0.1", "0.0.0.0", "10.0.0.5", "172.20.0.2", "192.168.1.10", "169.254.169.254", "203.0.113.7"]
    for (const ip of aceitos) assert.deepEqual(regras(j("http://", ip)), [], ip)
    assert.deepEqual(regras("versão 45.10.20.30"), [])
})

test("aceita resolvedor DNS público", () => {
    assert.deepEqual(regras(j("dig +short A dominio @", "8.8.8.8")), [])
})

test("barra e-mail de provedor pessoal e aceita o noreply do GitHub", () => {
    assert.deepEqual(regras(j("fulano@", "gmail.com")), ["e-mail pessoal"])
    assert.deepEqual(regras(j("fulano@", "hotmail.com.br")), ["e-mail pessoal"])
    assert.deepEqual(regras("123+fulano@users.noreply.github.com"), [])
})

test("barra termo privado sem diferenciar maiúsculas e sem repeti-lo no achado", () => {
    const achados = verificarTexto("linha um\nHospedado na AcmeCloud", ["acmecloud"])
    assert.deepEqual(achados, [{ linha: 2, regra: "termo privado" }])
})

test("lê os termos do arquivo e do ambiente, ignorando comentário, vazio e termo curto", () => {
    const termos = lerTermos("# provedor\nAcmeCloud\n\nab\n", "outro-projeto\r\nAcmeCloud")
    assert.deepEqual(termos, ["acmecloud", "outro-projeto"])
})
