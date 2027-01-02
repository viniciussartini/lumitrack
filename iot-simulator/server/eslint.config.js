import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import jsdoc from "eslint-plugin-jsdoc"
import noCommentReqRefs from "./eslint-rules/no-comment-req-refs.js"

export default tseslint.config(
    { ignores: ["dist", "coverage"] },
    {
        // `recommendedTypeChecked` completo custa mais do que rende para um
        // MVP solo, como no backend —
        // fallback: só as 2 regras tipadas de maior valor aqui.
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        files: ["**/*.ts"],
        languageOptions: {
            ecmaVersion: 2022,
            globals: globals.node,
            parserOptions: {
                // vitest.config.ts não está incluído no tsconfig.json (não é
                // código de app) — sem isto, as 2 regras tipadas abaixo
                // derrubam o parser nesse arquivo.
                projectService: { allowDefaultProject: ["vitest.config.ts"] },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        plugins: { local: noCommentReqRefs },
        rules: {
            "@typescript-eslint/no-unused-vars": [
                "error",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                    caughtErrorsIgnorePattern: "^_",
                },
            ],
            // Travas de qualidade obrigatórias (06-code-quality-standards.md:43).
            // Violação não se silencia com eslint-disable.
            complexity: ["error", 12],
            "max-depth": ["error", 4],
            "max-lines-per-function": [
                "error",
                { max: 60, skipBlankLines: true, skipComments: true },
            ],
            "@typescript-eslint/no-floating-promises": "error",
            "@typescript-eslint/no-misused-promises": "error",
            // Requisito, issue e fase do roadmap — ver eslint-rules/no-comment-req-refs.js.
            "local/no-comment-req-refs": "error",
            // Mecaniza a proibição de comentário de rastreabilidade
            // (06-code-quality-standards.md) — referências a issue, PR e
            // revisão pertencem ao git, aos ADRs, ao CHANGELOG e às issues,
            // nunca ao código-fonte. Os termos ligados a auditoria são sempre
            // expressões, nunca a palavra "auditoria" solta — ela também
            // nomeia a feature de trilha de auditoria (audit trail) do
            // sistema, uso legítimo que a regra não deve barrar.
            "no-warning-comments": [
                "error",
                {
                    terms: [
                        "issue #",
                        "closes #",
                        "fixes #",
                        "pr #",
                        "laudo de auditoria",
                        "achado de auditoria",
                        "relatório de auditoria",
                        "achado",
                        "conforme revisão",
                        "solicitado na revisão",
                        "ver issue",
                        "ref #",
                    ],
                    location: "anywhere",
                },
            ],
        },
    },
    {
        // `describe`/`it` de teste legitimamente agrupam vários casos e não
        // refletem complexidade de domínio.
        files: ["**/*.test.ts"],
        rules: {
            "max-lines-per-function": "off",
        },
    },
    {
        // JSDoc real em exports públicos da camada de simulação/broker/MQTT
        // (06-code-quality-standards.md) — equivalente da camada de service
        // neste pacote (sem convenção service/repository/controller). Medido
        // antes de ligar: débito pequeno, corrigido junto — zero débito
        // para catalogar.
        files: ["src/simulation/*.ts", "src/broker/*.ts", "src/mqtt/*.ts"],
        ignores: ["**/*.test.ts"],
        plugins: { jsdoc },
        rules: {
            "jsdoc/require-jsdoc": [
                "error",
                {
                    publicOnly: true,
                    require: {
                        ClassDeclaration: true,
                        MethodDefinition: true,
                        FunctionDeclaration: true,
                    },
                    contexts: [
                        "ExportNamedDeclaration > ClassDeclaration",
                        "ExportNamedDeclaration > FunctionDeclaration",
                        "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
                        "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression",
                    ],
                },
            ],
            "jsdoc/require-param": "error",
            "jsdoc/require-returns": "error",
        },
    },
    {
        // Os arquivos de configuração e as regras locais são JavaScript e ficam
        // fora dos blocos de TypeScript.
        files: ["**/*.js"],
        plugins: { local: noCommentReqRefs },
        rules: { "local/no-comment-req-refs": "error" },
    },
)
