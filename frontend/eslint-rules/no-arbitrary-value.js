// Regra local: proíbe valor arbitrário do Tailwind (10-design-system.md, "Tokens
// são contrato"). Relata cada ocorrência, e não cada string, para a contagem em
// eslint-suppressions.json não deixar passar um valor novo numa string que já
// tinha outro.

const ARBITRARY_VALUE = /\[(?:-?\d*\.?\d+(?:px|rem|em|%|ch|vh|vw)?|clamp\([^\]]*\))\]/g

export default {
    rules: {
        "no-arbitrary-value": {
            meta: {
                type: "problem",
                docs: { description: "Proíbe valor arbitrário do Tailwind" },
                schema: [],
                messages: {
                    arbitrary:
                        "Valor arbitrário {{value}}: use o token de industry.css. Se não existir, é decisão de token, não valor inline.",
                },
            },
            create(context) {
                const check = (node, text) => {
                    for (const [value] of text.matchAll(ARBITRARY_VALUE)) {
                        context.report({ node, messageId: "arbitrary", data: { value } })
                    }
                }
                return {
                    Literal(node) {
                        if (typeof node.value === "string") check(node, node.value)
                    },
                    TemplateElement(node) {
                        check(node, node.value.raw)
                    },
                }
            },
        },
    },
}
