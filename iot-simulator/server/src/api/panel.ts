import express, { type RequestHandler } from "express"
import { fileURLToPath } from "url"

// `ui/dist` ao lado do pacote do servidor, tanto a partir de `src/api` quanto
// de `dist/api`.
const BUILT_PANEL_DIR = fileURLToPath(new URL("../../../ui/dist", import.meta.url))

// A página só carrega o que vem do próprio simulador. Sem
// `upgrade-insecure-requests`: pelo túnel o acesso é `http://localhost`.
const PANEL_CSP = [
    "default-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
].join("; ")

/**
 * Entrega os arquivos do painel construído. Sem a pasta (desenvolvimento, ou
 * imagem sem painel), não responde nada.
 *
 * @param dir Pasta com o build da interface.
 */
export function servePanel(dir: string = BUILT_PANEL_DIR): RequestHandler {
    return express.static(dir, {
        setHeaders: (res) => res.setHeader("Content-Security-Policy", PANEL_CSP),
    })
}
