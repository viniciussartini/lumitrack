#!/usr/bin/env node
// Barra comentário de rastreabilidade nos arquivos que nenhum ESLint de pacote
// alcança: scripts e configurações da raiz, CSS, HTML, schema do Prisma e
// arquivos de ferramenta e de infraestrutura.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { findTraceRef } from "../backend/eslint-rules/no-comment-req-refs.js"

// Só conta como comentário o que abre no começo da linha ou depois de espaço e
// pontuação: glob em string ("src/**/*.ts") e URL ("https://") ficam de fora.
const C_STYLE = /(?<=^|[\s;{}(),])(?:\/\*[\s\S]*?\*\/|\/\/.*)/gm
const HASH_STYLE = /(?<=^|\s)#.*/gm
// Comentário de marcação e o dos scripts e estilos embutidos na página.
const HTML_STYLE = new RegExp(`<!--[\\s\\S]*?-->|${C_STYLE.source}`, "gm")

const COVERED = [
    [/^scripts\/.*\.m?js$/, C_STYLE],
    [/^[^/]+\.m?js$/, C_STYLE],
    [/\.(?:css|prisma|cjs)$/, C_STYLE],
    [/\.html$/, HTML_STYLE],
    [/(?:^|\/)(?:Dockerfile|Caddyfile|\.gitignore|\.dockerignore|\.env\.example)$/, HASH_STYLE],
    [/(?:^|\/)docker-compose\.yml$|^deploy\/.*\.(?:sh|service|timer)$/, HASH_STYLE],
    [/(?:^|\/)\.prettierignore$|^\.gitleaks\.toml$|^\.husky\//, HASH_STYLE],
]

// Os registros do kit e a documentação citam issue e fase por natureza.
const IGNORED = /^(?:\.agents|\.claude|\.codex|\.cursor|\.github|docs)\//

/**
 * Lista as citações de rastreabilidade nos comentários de um arquivo.
 *
 * @param {string} path - Caminho relativo à raiz, com `/`.
 * @param {string} source - Conteúdo do arquivo.
 * @returns {{ line: number, ref: string }[]} Vazio quando o arquivo não é coberto.
 */
export function findInSource(path, source) {
    if (IGNORED.test(path)) return []
    const style = COVERED.find(([pattern]) => pattern.test(path))?.[1]
    if (!style) return []

    return [...source.matchAll(style)].flatMap((comment) => {
        const ref = findTraceRef(comment[0])
        if (!ref) return []
        const offset = comment.index + comment[0].indexOf(ref)
        return [{ line: source.slice(0, offset).split("\n").length, ref }]
    })
}

function main() {
    const root = fileURLToPath(new URL("..", import.meta.url))
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
    const found = files
        .split("\0")
        .filter(Boolean)
        .flatMap((path) =>
            findInSource(path, readFileSync(new URL(`../${path}`, import.meta.url), "utf8")).map(
                ({ line, ref }) => `${path}:${line}: ${ref}`,
            ),
        )

    if (found.length === 0) return
    console.error(found.join("\n"))
    console.error("\nComentário de rastreabilidade é proibido: explique o porquê por extenso.")
    process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
