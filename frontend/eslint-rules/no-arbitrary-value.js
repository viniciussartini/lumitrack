// Regra local: proíbe valor arbitrário do Tailwind (10-design-system.md, "Tokens
// são contrato"). Relata cada ocorrência, e não cada string, para a contagem em
// eslint-suppressions.json não deixar passar um valor novo numa string que já
// tinha outro.

// Número com ou sem unidade, vários deles separados por `_`, ou função de cálculo.
const LENGTH = String.raw`-?\d*\.?\d+(?:px|rem|em|%|ch|[sdl]?vh|[sdl]?vw)?`
const ARBITRARY_VALUE = new RegExp(
    String.raw`\[(?:length:)?(?:${LENGTH}(?:_${LENGTH})*|(?:clamp|calc|min|max)\([^\]]*\))\]`,
    "g",
)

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
