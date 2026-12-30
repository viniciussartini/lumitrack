import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { writeFileAtomically } from "./atomicWrite.js"

const INTERRUPTIONS = 15
// Grande o bastante para a interrupção cair no meio de uma gravação.
const SIZE = 2_000_000

let directory: string

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "simulador-"))
})

afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
})

/** Grava alternando entre duas versões, sem parar, até ser morto. */
async function writeUntilKilled(script: string, target: string, delayMs: number): Promise<void> {
    const child = spawn(process.execPath, ["--import", "tsx", script, target], {
        stdio: ["ignore", "pipe", "inherit"],
    })
    const exit = once(child, "exit")
    await once(child.stdout, "data")
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    child.kill("SIGKILL")
    // Se o processo terminou sozinho, não houve interrupção e o teste não vale.
    expect(await exit).toEqual([null, "SIGKILL"])
}

describe("writeFileAtomically", () => {
    it("cria a pasta e grava o conteúdo", async () => {
        const target = path.join(directory, "data", "state.json")

        await writeFileAtomically(target, "conteúdo")

        expect(await readFile(target, "utf-8")).toBe("conteúdo")
    })

    it("deixa o arquivo completo quando o processo é morto durante a gravação", async () => {
        const target = path.join(directory, "state.json")
        const script = path.join(directory, "writer.mjs")
        const moduleUrl = pathToFileURL(path.join(import.meta.dirname, "atomicWrite.ts")).href
        await writeFile(
            script,
            `import { writeFileAtomically } from ${JSON.stringify(moduleUrl)}
            const target = process.argv[2]
            const versions = ["a".repeat(${SIZE}), "b".repeat(${SIZE})]
            await writeFileAtomically(target, versions[0])
            process.stdout.write("pronto")
            for (let turn = 1; ; turn++) await writeFileAtomically(target, versions[turn % 2])`,
        )

        for (let run = 0; run < INTERRUPTIONS; run++) {
            await writeUntilKilled(script, target, run * 3)

            const content = await readFile(target, "utf-8")
            expect(content.length).toBe(SIZE)
            expect(["a".repeat(SIZE), "b".repeat(SIZE)].includes(content)).toBe(true)
        }
    }, 60_000)
})
