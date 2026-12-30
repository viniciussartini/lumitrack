import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const repoRoot = path.resolve(import.meta.dirname, "../../..")
const read = (relative: string): string => readFileSync(path.join(repoRoot, relative), "utf-8")

// Lido por um parser de HTML, como faz o navegador: tag citada em comentário não
// conta, e o conteúdo do script é o mesmo sobre o qual o hash da CSP é calculado.
const indexDocument = new DOMParser().parseFromString(read("frontend/index.html"), "text/html")
const caddyfile = read("deploy/Caddyfile")
const normalizePolicy = (policy: string): string =>
    policy
        .split(";")
        .map((directive) => directive.trim().replace(/\s+/g, " "))
        .filter(Boolean)
        .join("; ")

const required = (value: string | null | undefined, notFoundMessage: string): string => {
    if (value === null || value === undefined) throw new Error(notFoundMessage)
    return value
}

const firstGroup = (match: RegExpMatchArray | null, notFoundMessage: string): string =>
    required(match?.[1], notFoundMessage)

const metaPolicy = (): string =>
    required(
        indexDocument
            .querySelector('meta[http-equiv="Content-Security-Policy"]')
            ?.getAttribute("content"),
        "CSP <meta> não encontrada em frontend/index.html",
    )

const caddyHeader = (name: string): string => {
    const match = caddyfile.match(new RegExp(`^\\s*(?:header \\??)?${name}\\s+"([^"]+)"`, "m"))
    return firstGroup(match, `${name} não encontrado no Caddyfile`)
}

describe("CSP do index.html", () => {
    it("o hash libera exatamente o único script inline (anti-FOUC)", () => {
        const scripts = indexDocument.querySelectorAll("script:not([src])")
        expect(scripts).toHaveLength(1)

        const content = scripts[0]?.textContent ?? ""
        const digest = createHash("sha256").update(content, "utf8").digest("base64")
        expect(metaPolicy()).toContain(`'sha256-${digest}'`)
    })
})

describe("CSP por header", () => {
    it("o Caddy envia a mesma política da <meta>", () => {
        expect(normalizePolicy(caddyHeader("Content-Security-Policy"))).toBe(
            normalizePolicy(metaPolicy()),
        )
    })

    it("não libera origem externa em connect-src", () => {
        expect(normalizePolicy(metaPolicy())).toContain("connect-src 'self';")
    })

    it("proíbe enquadramento em iframe", () => {
        expect(caddyHeader("Content-Security-Policy")).toContain("frame-ancestors 'none'")
    })
})

describe("Referrer-Policy", () => {
    it("manda só a origem: a URL com token não sai nem para a própria API", () => {
        expect(caddyHeader("Referrer-Policy")).toBe("strict-origin")
    })
})

describe("CSP no Caddy", () => {
    it("fica em diretiva própria com `?`, para a CSP mais restrita da API vencer em /api/*", () => {
        expect(caddyfile).toMatch(/^\s*header \?Content-Security-Policy\s+"/m)
    })
})

describe("cache do SPA no Caddy", () => {
    it("o HTML e demais arquivos fora de /assets/ sempre revalidam", () => {
        expect(caddyfile).toMatch(/@revalida\s+not path \/assets\/\*/)
        expect(caddyfile).toMatch(/header @revalida Cache-Control "no-cache"/)
    })

    it("/assets/* continua imutável", () => {
        expect(caddyfile).toMatch(
            /header @static Cache-Control "public, max-age=31536000, immutable"/,
        )
    })
})
