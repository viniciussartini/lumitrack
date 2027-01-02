import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const css = readFileSync(path.join(import.meta.dirname, "industry.css"), "utf-8")

// Junta as declarações de todos os blocos com o mesmo seletor, na ordem do arquivo.
function tokensOf(selector: string): Record<string, string> {
    const escaped = selector.replace(/[[\]]/g, "\\$&")
    const blocks = css.matchAll(new RegExp(`^${escaped} \\{([\\s\\S]*?)^\\}`, "gm"))
    const declarations = [...blocks].flatMap((block) => [
        ...block[1]!.matchAll(/(--[\w-]+):\s*([^;]+);/g),
    ])
    return Object.fromEntries(declarations.map((match) => [match[1]!, match[2]!]))
}

const light = tokensOf(":root")
const themes = {
    claro: light,
    escuro: { ...light, ...tokensOf(':root[data-theme="dark"]') },
}

type Rgb = number[]

function colorOf(tokens: Record<string, string>, value: string): Rgb {
    const reference = /^var\((--[\w-]+)\)$/.exec(value)
    if (reference) return colorOf(tokens, tokens[reference[1]!]!)
    return [1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16))
}

const channel = (value: number): number =>
    value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4

const luminance = ([r, g, b]: Rgb): number =>
    0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!)

function contrast(first: Rgb, second: Rgb): number {
    const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (high! + 0.05) / (low! + 0.05)
}

// Cor resultante de um véu da própria cor do texto, como nas caixas de erro.
const tint = (color: Rgb, ground: Rgb, alpha: number): Rgb =>
    color.map((value, index) => value * alpha + ground[index]! * (1 - alpha))

const STATUS_COLORS = [
    "--color-status-success",
    "--color-status-warning",
    "--color-status-danger",
    "--color-status-danger-strong",
]

const cases = Object.entries(themes).flatMap(([theme, tokens]) =>
    STATUS_COLORS.flatMap((name) =>
        ["--color-bg", "--color-surface"].map((ground) => ({ theme, tokens, name, ground })),
    ),
)

describe("contraste das cores de status", () => {
    it.each(cases)("$name sobre $ground no tema $theme", ({ tokens, name, ground }) => {
        const color = colorOf(tokens, tokens[name]!)
        const background = colorOf(tokens, tokens[ground]!)

        expect(contrast(color, background)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(color, tint(color, background, 0.1))).toBeGreaterThanOrEqual(4.5)
    })

    it.each(Object.entries(themes))("texto do selo de notificações no tema %s", (theme, tokens) => {
        const badge = colorOf(tokens, tokens["--color-status-danger"]!)
        const text = colorOf(tokens, theme === "escuro" ? tokens["--color-bg"]! : "#ffffff")

        expect(contrast(text, badge)).toBeGreaterThanOrEqual(4.5)
    })

    it("o selo usa o fundo do tema como texto no escuro", () => {
        expect(css).toMatch(
            /:root\[data-theme="dark"\] \.lt-iconbtn-badge \{\s*color: var\(--color-bg\);/,
        )
    })
})

// O ✓ do requisito de senha atendido é desenhado na cor do fundo sobre o verde.
describe.each(Object.entries(themes))("marca sobre o verde no tema %s", (_theme, tokens) => {
    it("tem contraste de texto", () => {
        const success = colorOf(tokens, tokens["--color-status-success"]!)
        const mark = colorOf(tokens, tokens["--color-bg"]!)

        expect(contrast(mark, success)).toBeGreaterThanOrEqual(4.5)
    })
})

// O verde "live" (menos de 4,5:1 como texto) fica para o ponto indicador.
it("nenhum texto usa o verde do indicador ao vivo", () => {
    const source = path.join(import.meta.dirname, "..")
    const offenders = readdirSync(source, { recursive: true, encoding: "utf-8" })
        .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
        .filter((file) =>
            readFileSync(path.join(source, file), "utf-8").includes("text-status-live"),
        )

    expect(offenders).toEqual([])
})
