#!/usr/bin/env node
// Barra, nos arquivos do repositório (que é público), dados de servidor, de
// máquina local e pessoais. Só as regras genéricas moram aqui: nomes que
// revelariam o que se quer esconder vêm de `.termos-privados` (fora do git) ou
// da variável TERMOS_PRIVADOS, um por linha.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ARQUIVO_TERMOS = ".termos-privados"

/** Usuários de imagem ou de runner: o caminho não identifica ninguém. */
const USUARIOS_GENERICOS = new Set(["app", "node", "runner", "user", "usuario"])

const HOSTS_PUBLICOS = /^(github\.com|gitlab\.com|bitbucket\.org)$|(^|\.)(example\.(com|org|net)|test|invalid|localhost)$/i

const RESOLVEDORES_DNS = new Set(["1.1.1.1", "8.8.4.4", "8.8.8.8", "9.9.9.9"])

/** @param {string} ip */
function ipPublico(ip) {
    const [a, b, c] = ip.split(".").map(Number)
    if (RESOLVEDORES_DNS.has(ip) || ip.split(".").some((n) => Number(n) > 255)) return false
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if ((a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127)) return false
    // Faixas reservadas para documentação (RFC 5737).
    return !((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113))
}

const REGRAS = [
    {
        regra: "caminho local",
        padrao: /(?:\/home\/|\/Users\/|\b[A-Z]:\\{1,2}Users\\{1,2})([A-Za-z][\w.-]*)[/\\]/g,
        vale: (m) => !USUARIOS_GENERICOS.has(m[1].toLowerCase()),
    },
    {
        regra: "host de servidor",
        padrao: /\b(?:(?:srv|vps)-?\d+(?:\.[a-z0-9-]+)+|[a-z0-9.-]*\d+[.-]\d+[.-]\d+[.-]\d+\.(?:sslip|nip)\.io)\b/gi,
    },
    {
        regra: "acesso SSH",
        padrao: /\b(?:ssh|scp|sftp|rsync)\b[^\n]*?[\s"'][a-z_][\w.-]*@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})\b/gi,
        vale: (m) => !HOSTS_PUBLICOS.test(m[1]),
    },
    {
        regra: "IP público",
        padrao: /(?::\/\/|@)(\d{1,3}(?:\.\d{1,3}){3})\b/g,
        vale: (m) => ipPublico(m[1]),
    },
    {
        regra: "e-mail pessoal",
        padrao: /[\w.+-]+@(?:gmail|hotmail|outlook|live|yahoo|icloud|proton|protonmail|uol|bol|terra)\.(?:com(?:\.br)?|me)\b/gi,
    },
]

/**
 * Junta os termos privados das fontes, em minúsculas e sem repetição. Termo com
 * menos de 4 caracteres é ignorado: casaria com palavras comuns.
 *
 * @param {...string} fontes Texto com um termo por linha; `#` abre comentário.
 * @returns {string[]}
 */
export function lerTermos(...fontes) {
    const linhas = fontes.join("\n").split("\n")
    const termos = linhas.map((l) => l.trim().toLowerCase()).filter((l) => l.length >= 4 && !l.startsWith("#"))
    return [...new Set(termos)]
}

/**
 * Aponta linha e regra de cada ocorrência. O trecho encontrado não é devolvido:
 * o relatório do CI também é público.
 *
 * @param {string} texto
 * @param {string[]} [termos] Termos privados em minúsculas.
 * @returns {Array<{ linha: number, regra: string }>}
 */
export function verificarTexto(texto, termos = []) {
    return texto.split("\n").flatMap((conteudo, i) => {
        const achadas = REGRAS.filter(({ padrao, vale }) =>
            [...conteudo.matchAll(padrao)].some((m) => !vale || vale(m)),
        ).map(({ regra }) => regra)
        const minusculo = conteudo.toLowerCase()
        if (termos.some((t) => minusculo.includes(t))) achadas.push("termo privado")
        return achadas.map((regra) => ({ linha: i + 1, regra }))
    })
}

/** Versionados e novos ainda não adicionados; arquivos de ambiente ficam de fora. */
function arquivosDoRepositorio(raiz) {
    const saida = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
        cwd: raiz,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
    })
    return saida.split("\0").filter((arq) => {
        const nome = path.basename(arq)
        if (!arq || (nome.startsWith(".env") && nome !== ".env.example")) return false
        const completo = path.join(raiz, arq)
        return existsSync(completo) && statSync(completo).isFile()
    })
}

function main() {
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
    const arquivoTermos = path.join(raiz, ARQUIVO_TERMOS)
    const termos = lerTermos(
        existsSync(arquivoTermos) ? readFileSync(arquivoTermos, "utf8") : "",
        process.env.TERMOS_PRIVADOS ?? "",
    )

    const achados = arquivosDoRepositorio(raiz).flatMap((arq) => {
        const texto = readFileSync(path.join(raiz, arq), "utf8")
        if (texto.includes("\0")) return []
        return verificarTexto(texto, termos).map((a) => `${arq}:${a.linha}: ${a.regra}`)
    })

    console.log(`Termos privados carregados: ${termos.length}.`)
    if (!achados.length) {
        console.log("Nenhum dado exposto encontrado.")
        return
    }
    console.error(achados.join("\n"))
    console.error(`\n${achados.length} achado(s). Troque o dado por um marcador, como <usuario>@<host-da-vps>.`)
    process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
