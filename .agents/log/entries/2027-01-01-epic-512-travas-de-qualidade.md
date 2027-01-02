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
