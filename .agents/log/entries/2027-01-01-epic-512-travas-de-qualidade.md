# epic/512-travas-de-qualidade

## [2027-01-01] refactor: trava de rastreabilidade cobre issue e fase do roadmap

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** a regra `local/no-comment-req-refs` passa a reprovar `#NNN` e "Fase N", também nos `*.js` de configuração. Um script na raiz aplica o mesmo padrão aos arquivos que o lint não alcança e roda no CI. Comentários e nomes de teste existentes foram reescritos sem a citação.
- **Arquivos principais:** `*/eslint-rules/no-comment-req-refs.js`, `*/eslint.config.js`, `scripts/verificar-rastreabilidade.mjs`, `.agents/config/ci-local.json`, `.agents/context/06-code-quality-standards.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** corrigidas fora do escopo, em commit próprio: comentários de rastreabilidade em `.env.example`, `.gitignore`, `Dockerfile`, compose e `deploy/update-production.sh`. Sugeridas: nenhuma.
- **Notas:** nome de teste não é verificado pelas travas. A migration aplicada que cita fase ficou como está, porque editar muda o checksum.

## [2027-01-01] refactor: contrato documentado em todo export de shared/ e dos módulos

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** `jsdoc/require-jsdoc` passa a cobrir `src/shared/**`, `src/modules/**` e `src/app.ts` do backend, fora rotas, schemas e testes. Os 416 pontos em 74 arquivos foram documentados.
- **Arquivos principais:** `backend/eslint.config.js`, `backend/src/shared/`, `backend/src/modules/`, `.agents/context/06-code-quality-standards.md`.
- **Decisões/ADRs:** nenhuma. Tipos e interfaces ficam fora da regra.
- **Pendências:** corrigida, em commit próprio: a trava de rastreabilidade acusava o fixture do próprio teste, o que quebraria o CI. Sugeridas: nenhuma.

## [2027-01-01] refactor: valor arbitrário novo no frontend reprova no lint

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** a regra local `local/no-arbitrary-value` substitui o seletor antigo, pega também `clamp`, `ch`, `vh`, `vw` e valores iniciados por ponto, e relata cada ocorrência. Sete valores repetidos viraram token (103 usos); as 110 ocorrências restantes, em 44 arquivos, estão em `eslint-suppressions.json`.
- **Arquivos principais:** `frontend/eslint-rules/no-arbitrary-value.js`, `frontend/eslint.config.js`, `frontend/src/styles/industry.css`, `frontend/src/index.css`, `frontend/src/lib/cn.ts`, `.agents/context/10-design-system.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.
- **Notas:** sem mudança visual, conferida no CSS compilado. `/design-sync` fora, como previsto.

## [2027-01-01] refactor: exceção de complexidade ou de linhas não sobrevive ao motivo dela

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** um script na raiz, parte do `npm run lint` dos quatro pacotes, reprova exceção folgada ou de arquivo inexistente. O catálogo foi refeito com os tetos medidos e agrupado no frontend.
- **Arquivos principais:** `scripts/verificar-excecoes-eslint.mjs`, `backend/eslint.config.js`, `frontend/eslint.config.js`, `package.json` dos quatro pacotes, `.agents/context/06-code-quality-standards.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.
- **Notas:** arredondar para a dezena afrouxa em até 9 alguns tetos de complexidade que estavam justos (`app.ts`, `LoginPage.tsx`, `SecurityPage.tsx`). Nenhum componente foi refatorado.

## [2027-01-01] refactor: blocos de documentação alinhados ao que o código faz

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** na revisão do PR, dois blocos afirmavam garantias de segurança que o código não dá (`AppError` e o middleware de autenticação) e outros seis descreviam mal o comportamento. Só comentários mudaram.
- **Arquivos principais:** `backend/src/shared/errors/AppError.ts`, `backend/src/shared/middlewares/authenticate.ts`, `backend/src/shared/security/outboundHost.ts`, `backend/src/app.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** sugerida: `isOperational` da `AppError` não é lido por ninguém; fazer o `errorHandler` respeitar a marca ou removê-la.

## [2027-01-01] fix: travas de rastreabilidade, de exceções e de valor arbitrário sem os furos da revisão

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** fix
- **O quê:** exceção com a regra desligada fora dos testes e bloco sem `files` passam a reprovar; o teto de complexidade é arredondado de 5 em 5; a verificação de rastreabilidade cobre HTML, `*.cjs`, hooks e arquivos de ferramenta e de `deploy/`; a regra de valor arbitrário pega lista de medidas, `calc`, `min`, `max` e as unidades `dvh` e afins; o `cn()` deixa de descartar a entrelinha que vem antes do tamanho de fonte.
- **Arquivos principais:** `scripts/verificar-excecoes-eslint.mjs`, `scripts/verificar-rastreabilidade.mjs`, `frontend/eslint-rules/no-arbitrary-value.js`, `frontend/src/lib/cn.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** corrigida: o `.prettierignore` citava um PR.
- **Notas:** um `calc()` que já existia no `ConfirmDialog.tsx` entrou na linha de base, que passa a 111 ocorrências. Os limites que as travas continuam tendo estão no `06` e no `10`.

## [2027-01-01] refactor: AppError sem a marca que não alterava a resposta

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** `isOperational` saiu da `AppError`. Nenhum código lia a marca nem a passava como `false`, e o construtor sugeria que ela escondia a mensagem do cliente.
- **Arquivos principais:** `backend/src/shared/errors/AppError.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-01] fix: exceção do ESLint só como aviso passa a reprovar

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** fix
- **O quê:** a verificação aceitava complexidade ou linhas como `warn`, que não reprova o lint e equivale a desligar a regra. Fora dos testes, só `error` passa.
- **Arquivos principais:** `scripts/verificar-excecoes-eslint.mjs`, `.agents/context/06-code-quality-standards.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.
- **Notas:** os cards de meta e de demanda do Painel ficam mais baixos com a correção do `cn()`; entrou na conferência de staging do roadmap.
