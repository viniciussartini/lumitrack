import { execFileSync } from "child_process"
import { mkdtempSync, readFileSync, rmSync } from "fs"
import { tmpdir } from "os"
import path from "path"

/**
 * Certificado autoassinado para 127.0.0.1, gerado a cada execução: nenhuma
 * chave privada é versionada.
 */
export function generateSelfSignedCert(): { key: string; cert: string } {
    const dir = mkdtempSync(path.join(tmpdir(), "lumitrack-tls-"))
    const keyPath = path.join(dir, "key.pem")
    const certPath = path.join(dir, "cert.pem")
    try {
        execFileSync(
            "openssl",
            [
                ...["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1"],
                ...["-keyout", keyPath, "-out", certPath, "-subj", "/CN=127.0.0.1"],
                ...["-addext", "subjectAltName=IP:127.0.0.1"],
            ],
            { stdio: "ignore" },
        )
        return { key: readFileSync(keyPath, "utf8"), cert: readFileSync(certPath, "utf8") }
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
}
