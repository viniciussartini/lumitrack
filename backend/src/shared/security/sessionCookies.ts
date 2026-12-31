import type { Response } from "express"
import { env } from "@/config/env.js"
import {
    getAuthCookieOptions,
    getCsrfCookieOptions,
    getRefreshCookieOptions,
    getRefreshCsrfCookieOptions,
    prefixedCookieName,
} from "@/shared/security/csrf.js"

/** Nomes com que os quatro cookies da sessão web são gravados e lidos. */
export const SESSION_COOKIE_NAMES = {
    access: prefixedCookieName(env.AUTH_COOKIE_NAME, getAuthCookieOptions(env.NODE_ENV, 0)),
    csrf: prefixedCookieName(env.CSRF_COOKIE_NAME, getCsrfCookieOptions(env.NODE_ENV, 0)),
    refresh: prefixedCookieName(env.REFRESH_COOKIE_NAME, getRefreshCookieOptions(env.NODE_ENV, 0)),
    refreshCsrf: prefixedCookieName(
        env.REFRESH_CSRF_COOKIE_NAME,
        getRefreshCsrfCookieOptions(env.NODE_ENV, 0),
    ),
}

/**
 * Remove do navegador os quatro cookies da sessão web (acesso, CSRF, refresh e
 * CSRF do refresh). `clearCookie` exige os mesmos atributos usados na criação
 * (path, secure, sameSite), senão o navegador ignora a remoção.
 *
 * @param res - Resposta HTTP Express.
 */
export function clearSessionCookies(res: Response): void {
    res.clearCookie(SESSION_COOKIE_NAMES.access, getAuthCookieOptions(env.NODE_ENV, 0))
    res.clearCookie(SESSION_COOKIE_NAMES.csrf, getCsrfCookieOptions(env.NODE_ENV, 0))
    res.clearCookie(SESSION_COOKIE_NAMES.refresh, getRefreshCookieOptions(env.NODE_ENV, 0))
    res.clearCookie(SESSION_COOKIE_NAMES.refreshCsrf, getRefreshCsrfCookieOptions(env.NODE_ENV, 0))
}

/**
 * Apaga o cookie CSRF de refresh gravado sob "/api/auth" por versões
 * anteriores. Com o mesmo nome do atual e path mais específico, o navegador o
 * envia primeiro, e o `/refresh` compararia o header com o valor velho até ele
 * expirar.
 *
 * @param res - Resposta HTTP Express.
 */
export function clearLegacyRefreshCsrfCookie(res: Response): void {
    res.clearCookie(env.REFRESH_CSRF_COOKIE_NAME, {
        ...getRefreshCsrfCookieOptions(env.NODE_ENV, 0),
        path: "/api/auth",
    })
}
