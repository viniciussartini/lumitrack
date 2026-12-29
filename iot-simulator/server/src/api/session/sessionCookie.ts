import type { CookieOptions, Request } from "express"

// O prefixo faz o navegador só aceitar o cookie com `Secure`, sem `Domain` e
// com `Path=/`. `localhost` conta como origem segura, então vale pelo túnel.
export const SESSION_COOKIE = "__Host-sim_session"

export const SESSION_COOKIE_OPTIONS: CookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
}

/** Identificador de sessão enviado pelo navegador, se houver. */
export function readSessionCookie(req: Request): string | undefined {
    const prefix = `${SESSION_COOKIE}=`
    const cookie = req.headers.cookie
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(prefix))
    return cookie?.slice(prefix.length)
}
