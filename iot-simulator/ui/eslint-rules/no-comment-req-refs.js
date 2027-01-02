// Regra local: proíbe comentário de rastreabilidade que o no-warning-comments
// nativo não pega, porque ele só casa substring literal: identificador do
// 02-requisitos.md, número de issue e fase do roadmap
// (06-code-quality-standards.md). Os quatro pacotes mantêm cópias idênticas.

export const TRACE_PATTERNS = [
    /\b(?:RNF|RN|RF|FNC)\d+\b/,
    // `#` com dois ou mais dígitos. Ficam de fora a cor em hexadecimal (6 ou 8
    // dígitos, ou só zeros), a entidade HTML (`&#39;`) e a âncora de link.
    /(?<!&)#(?!(?:\d{6}|\d{8}|0+)(?!\w))\d{2,}(?!\w|-[A-Za-z])/,
    // Com maiúscula, para não pegar a fase elétrica. O `*` cobre a quebra de
    // linha dentro de um bloco.
    /\bFases?[\s*]+\d+/,
]

/**
 * Procura a primeira citação de rastreabilidade num texto de comentário.
 *
 * @param {string} text - Conteúdo do comentário.
 * @returns {string | undefined} O trecho que casou, ou `undefined`.
 */
export function findTraceRef(text) {
    return TRACE_PATTERNS.map((pattern) => pattern.exec(text)?.[0]).find(Boolean)
}

export default {
    rules: {
        "no-comment-req-refs": {
            meta: {
                type: "problem",
                docs: {
                    description: "Proíbe comentário citar requisito, issue ou fase do roadmap",
                },
                schema: [],
                messages: {
                    reqRef: 'Comentário cita "{{ref}}" — proibido (06-code-quality-standards.md). Explique o porquê por extenso.',
                },
            },
            create(context) {
                return {
                    Program() {
                        const sourceCode = context.sourceCode ?? context.getSourceCode()
                        for (const comment of sourceCode.getAllComments()) {
                            const ref = findTraceRef(comment.value)
                            if (ref) {
                                context.report({
                                    loc: comment.loc,
                                    messageId: "reqRef",
                                    data: { ref },
                                })
                            }
                        }
                    },
                }
            },
        },
    },
}
