import { mkdir, open, rename } from "node:fs/promises"
import path from "node:path"

/**
 * Substitui o conteúdo de um arquivo de forma que uma queda no meio deixe a
 * versão anterior ou a nova, completa, e nunca um arquivo cortado.
 *
 * Grava num temporário da mesma pasta, força a escrita no disco, troca o nome
 * e força a pasta, que é onde a troca de nome fica registrada.
 *
 * @param filePath Arquivo de destino. A pasta é criada se não existir.
 * @param content Conteúdo novo, completo.
 */
export async function writeFileAtomically(filePath: string, content: string): Promise<void> {
    const directory = path.dirname(filePath)
    await mkdir(directory, { recursive: true })

    // Nome fixo: só há uma gravação por vez, e a sobra de uma queda é
    // sobrescrita na gravação seguinte em vez de se acumular.
    const temporaryPath = `${filePath}.tmp`
    const temporary = await open(temporaryPath, "w", 0o600)
    try {
        await temporary.writeFile(content, "utf-8")
        await temporary.sync()
    } finally {
        await temporary.close()
    }

    await rename(temporaryPath, filePath)

    const directoryHandle = await open(directory, "r")
    try {
        await directoryHandle.sync()
    } finally {
        await directoryHandle.close()
    }
}
