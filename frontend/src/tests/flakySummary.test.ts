import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

const script = path.resolve(import.meta.dirname, "../../tests/e2e/support/flakySummary.ts")

/** Roda o script sobre um relatório com um único teste instável e devolve o resumo gerado. */
const summaryFor = (title: string): string => {
    const directory = mkdtempSync(path.join(tmpdir(), "flaky-summary-"))
    try {
        const report = path.join(directory, "report.json")
        const summary = path.join(directory, "summary.md")
        writeFileSync(
            report,
            JSON.stringify({
                specs: [
                    {
                        file: "a.spec.ts",
                        title,
                        tests: [{ status: "flaky", projectName: "chromium", results: [{}, {}] }],
                    },
                ],
            }),
        )
        execFileSync(process.execPath, [script, report], {
            env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
        })
        return readFileSync(summary, "utf-8")
    } finally {
        rmSync(directory, { recursive: true, force: true })
    }
}

describe("resumo dos testes E2E instáveis", () => {
    it("escapa a barra vertical para não quebrar a tabela", () => {
        expect(summaryFor("a | b")).toContain("| a \\| b |")
    })

    it("escapa a barra invertida antes, para ela não anular o escape da barra vertical", () => {
        expect(summaryFor("a \\| b")).toContain("| a \\\\\\| b |")
    })
})
