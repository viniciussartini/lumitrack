/**
 * Base dos erros da aplicação. O `errorHandler` responde a qualquer `AppError` com o
 * `statusCode` e a `message` dela, então a mensagem não pode levar detalhe interno.
 */
export class AppError extends Error {
    public readonly statusCode: number
    public readonly isOperational: boolean

    /**
     * @param message - Mensagem enviada ao cliente.
     * @param statusCode - Status HTTP da resposta.
     * @param isOperational - `true` para falha prevista. Não altera a resposta: a mensagem
     *   vai ao cliente nos dois casos.
     */
    constructor(message: string, statusCode = 500, isOperational = true) {
        super(message)
        this.statusCode = statusCode
        this.isOperational = isOperational
        Object.setPrototypeOf(this, new.target.prototype) // necessário para instanceof funcionar com herança em TS
    }
}

/** Recurso inexistente (404). */
export class NotFoundError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Recurso não encontrado") {
        super(message, 404)
    }
}

/**
 * Recurso que existe, mas é de outra conta ou de outro pai na hierarquia.
 * Responde como um recurso inexistente, para a resposta não revelar que o id
 * existe, e continua distinguível no servidor para a trilha de auditoria. A
 * mensagem tem de ser a mesma do caso inexistente.
 */
export class HiddenResourceError extends NotFoundError {}

/** Requisição sem autenticação válida (401). */
export class UnauthorizedError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Não autorizado") {
        super(message, 401)
    }
}

/** Usuário autenticado sem permissão para a ação (403). Fica registrado na auditoria. */
export class ForbiddenError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Acesso negado") {
        super(message, 403)
    }
}

/** Dado que esbarra em outro já existente, como e-mail repetido (409). */
export class ConflictError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Conflito de dados") {
        super(message, 409)
    }
}

/** Entrada ou regra de negócio não atendida (422). */
export class ValidationError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Dados inválidos") {
        super(message, 422)
    }
}

/** Requisição que não pode ser interpretada (400). */
export class BadRequestError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Requisição inválida") {
        super(message, 400)
    }
}

/** Limite de uso atingido (429). */
export class TooManyRequestsError extends AppError {
    /**
     * @param message - Mensagem enviada ao cliente.
     */
    constructor(message = "Muitas requisições. Tente novamente mais tarde.") {
        super(message, 429)
    }
}
