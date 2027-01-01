# epic/512-travas-de-qualidade

## [2027-01-01] refactor: trava de rastreabilidade cobre issue e fase do roadmap

- **Branch:** `epic/512-travas-de-qualidade`
- **Tipo:** refactor
- **O quê:** a regra `local/no-comment-req-refs` passa a reprovar `#NNN` e "Fase N", também nos `*.js` de configuração. Um script na raiz aplica o mesmo padrão aos arquivos que o lint não alcança e roda no CI. Comentários e nomes de teste existentes foram reescritos sem a citação.
- **Arquivos principais:** `*/eslint-rules/no-comment-req-refs.js`, `*/eslint.config.js`, `scripts/verificar-rastreabilidade.mjs`, `.agents/config/ci-local.json`, `.agents/context/06-code-quality-standards.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** corrigidas fora do escopo, em commit próprio: comentários de rastreabilidade em `.env.example`, `.gitignore`, `Dockerfile`, compose e `deploy/update-production.sh`. Sugeridas: nenhuma.
- **Notas:** nome de teste não é verificado pelas travas. A migration aplicada que cita fase ficou como está, porque editar muda o checksum.
