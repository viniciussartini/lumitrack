import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// Contraste da WCAG 2.2 AA entre os tokens, nos dois temas: 4,5:1 para texto e
// 3:1 para bordas de controle, ícones e faixas.
const css = readFileSync(path.resolve(__dirname, "../index.css"), "utf-8")

const tokens = Object.fromEntries(
    [...css.matchAll(/--([\w-]+):\s*light-dark\(\s*(#\w{6}),\s*(#\w{6})\s*\)/g)].map(
        ([, name, light, dark]) => [name, [light!, dark!]],
    ),
)

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((start) => {
        const channel = parseInt(hex.slice(start, start + 2), 16) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function ratio(a: string, b: string): number {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (high! + 0.05) / (low! + 0.05)
}

const PAIRS: [string, string, number][] = [
    ["text", "bg", 4.5],
    ["text", "surface", 4.5],
    ["text", "tint", 4.5],
    ["muted", "bg", 4.5],
    ["muted", "surface", 4.5],
    ["muted", "tint", 4.5],
    ["accent", "bg", 4.5],
    ["on-accent", "accent", 4.5],
    ["on-accent", "accent-hover", 4.5],
    ["danger", "bg", 4.5],
    ["text", "danger-tint", 4.5],
    ["control", "bg", 3],
    ["live", "bg", 3],
    ["load", "bg", 3],
    ["load", "track", 2],
]

describe.each([
    ["claro", 0],
    ["escuro", 1],
])("tema %s", (_name, theme) => {
    it.each(PAIRS)("--%s sobre --%s", (front, back, minimum) => {
        expect(ratio(tokens[front]![theme]!, tokens[back]![theme]!)).toBeGreaterThanOrEqual(minimum)
    })
})
