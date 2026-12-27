// Regra local: proíbe `dangerouslySetInnerHTML`, como atributo JSX ou como
// chave de um objeto de props espalhado. É uma regra própria porque
// `no-restricted-syntax` já carrega os seletores de tokens de design, e os
// overrides por arquivo substituem a lista inteira.

const PROP = "dangerouslySetInnerHTML"

export default {
    rules: {
        "no-dangerous-html": {
            meta: {
                type: "problem",
                docs: { description: "Proíbe dangerouslySetInnerHTML" },
                schema: [],
                messages: {
                    dangerousHtml:
                        "dangerouslySetInnerHTML injeta HTML sem escape. Renderize como texto; se não houver outro caminho, sanitize e desligue a regra só na linha, com a justificativa.",
                },
            },
            create(context) {
                const report = (node) => context.report({ node, messageId: "dangerousHtml" })
                return {
                    [`JSXAttribute[name.name="${PROP}"]`]: report,
                    [`Property[key.name="${PROP}"]`]: report,
                    [`Property[key.value="${PROP}"]`]: report,
                }
            },
        },
    },
}
