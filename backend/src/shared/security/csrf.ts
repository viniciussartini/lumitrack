import { createHmac, randomBytes, timingSafeEqual } from "crypto"

// Subchave própria, para a assinatura do CSRF não reaproveitar a chave que
// assina os JWTs.
const csrfKey = (secret: string): Buffer =>
    createHmac("sha256", secret).update("lumitrack:csrf").digest()

const signNonce = (nonce: string, sessionId: string, secret: string): string =>
    createHmac("sha256", csrfKey(secret)).update(`${sessionId}.${nonce}`).digest("hex")

// Checa o tamanho antes porque `timingSafeEqual` lança se os buffers diferirem.
function safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left)
    const rightBuffer = Buffer.from(right)
    return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

/**
 * Gera um token CSRF que só vale para uma sessão: um nonce aleatório e a
 * assinatura dele com o id da sessão. Um valor plantado por outro site do mesmo
 * domínio não tem a assinatura da sessão da vítima.
 *
 * @param sessionId - Sessão que recebe o token.
 * @param secret - Segredo do servidor, de onde a subchave é derivada.
 * @returns O token no formato `nonce.assinatura`.
 */
export function generateCsrfToken(sessionId: string, secret: string): string {
    const nonce = randomBytes(32).toString("hex")
    return `${nonce}.${signNonce(nonce, sessionId, secret)}`
}

/**
 * Confere se o token CSRF foi emitido para a sessão.
 *
 * @param token - Token recebido do cliente.
 * @param sessionId - Sessão do JWT ou do refresh token da requisição.
 * @param secret - Segredo do servidor.
 * @returns `true` só para um token assinado para esta sessão.
 */
export function isCsrfTokenForSession(
    token: string | undefined,
    sessionId: string,
    secret: string,
): boolean {
    const [nonce, signature, ...rest] = token?.split(".") ?? []
    if (!nonce || !signature || rest.length > 0) return false
    return safeEqual(signature, signNonce(nonce, sessionId, secret))
}

interface CookieOptions {
    httpOnly: boolean
    secure: boolean
    sameSite: "lax"
    path: string
    maxAge: number
}

/**
 * Atributos do cookie de sessão, inacessível a JavaScript. Recebe o ambiente por
 * parâmetro, em vez de ler o `env`, para ser testável em isolamento.
 *
 * @param nodeEnv - Ambiente de execução.
 * @param maxAgeMs - Validade.
 * @returns Opções do `res.cookie`.
 */
export function getAuthCookieOptions(nodeEnv: string, maxAgeMs: number): CookieOptions {
    return {
        httpOnly: true,
        secure: nodeEnv === "production",
        sameSite: "lax",
        path: "/",
        maxAge: maxAgeMs,
    }
}

/**
 * Cookie CSRF precisa ser legível por JS (double-submit) — única diferença em relação ao
 * cookie de sessão é `httpOnly: false`.
 *
 * @param nodeEnv - Ambiente de execução.
 * @param maxAgeMs - Validade.
 * @returns Opções do `res.cookie`.
 */
export function getCsrfCookieOptions(nodeEnv: string, maxAgeMs: number): CookieOptions {
    return {
        ...getAuthCookieOptions(nodeEnv, maxAgeMs),
        httpOnly: false,
    }
}

/**
 * Cookie do refresh token: mesmas regras do cookie de sessão, mas com path restrito a
 * "/api/auth" — o browser só o envia para rotas de autenticação, reduzindo a superfície
 * de exposição.
 *
 * @param nodeEnv - Ambiente de execução.
 * @param maxAgeMs - Validade.
 * @returns Opções do `res.cookie`.
 */
export function getRefreshCookieOptions(nodeEnv: string, maxAgeMs: number): CookieOptions {
    return {
        httpOnly: true,
        secure: nodeEnv === "production",
        sameSite: "lax",
        path: "/api/auth",
        maxAge: maxAgeMs,
    }
}

/**
 * O CSRF de refresh vive tanto quanto o refresh token, mais que o CSRF de sessão, para o
 * /refresh continuar protegido com o JWT expirado. O path é "/" porque `document.cookie`
 * só entrega o cookie cujo path cobre a tela aberta: restrito a "/api/auth", a SPA não
 * conseguiria ecoá-lo no header.
 *
 * @param nodeEnv - Ambiente de execução.
 * @param maxAgeMs - Validade.
 * @returns Opções do `res.cookie`.
 */
export function getRefreshCsrfCookieOptions(nodeEnv: string, maxAgeMs: number): CookieOptions {
    return {
        ...getRefreshCookieOptions(nodeEnv, maxAgeMs),
        httpOnly: false,
        path: "/",
    }
}

/**
 * Nome com que o cookie é gravado. O prefixo faz o navegador recusar um cookie
 * de mesmo nome plantado por um subdomínio: `__Host-` exige Secure, path "/" e
 * nenhum Domain; `__Secure-` exige só Secure. Sem Secure (fora de produção) o
 * navegador descartaria o cookie prefixado, então o nome fica como está.
 *
 * @param name - Nome configurado.
 * @param options - Atributos com que o cookie é gravado.
 * @param options.secure - Se o cookie é `Secure`.
 * @param options.path - Caminho do cookie.
 * @returns O nome, com o prefixo que os atributos permitem.
 */
export function prefixedCookieName(
    name: string,
    options: { secure: boolean; path: string },
): string {
    if (!options.secure) return name
    return options.path === "/" ? `__Host-${name}` : `__Secure-${name}`
}

/**
 * Compara o cookie CSRF com o header enviado pelo cliente (double-submit), em tempo
 * constante. Não consulta o banco: barra a requisição forjada antes de se saber qual é a
 * sessão.
 *
 * @param cookieValue - Token do cookie.
 * @param headerValue - Token ecoado no header.
 * @returns `true` só quando os dois existem e são iguais.
 */
export function validateCsrf(
    cookieValue: string | undefined,
    headerValue: string | undefined,
): boolean {
    if (!cookieValue || !headerValue) {
        return false
    }

    return safeEqual(cookieValue, headerValue)
}
