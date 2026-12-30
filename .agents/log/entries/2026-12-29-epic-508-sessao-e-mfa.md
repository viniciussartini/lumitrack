# Log da branch epic/508-sessao-e-mfa

## 2026-12-29 — JWTs de acesso revogados no logout e no reuso de refresh

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa`
- **O que mudou:**
  - O logout revoga o refresh token e todos os tokens de acesso da sessão, numa transação.
  - O reuso de refresh token revoga todas as sessões do usuário; nas contas de demonstração, com o login de demonstração ligado, só a sessão afetada.
  - RN50 no `02-requisitos.md` e documentação do backend.
- **Arquivos principais:** `backend/src/modules/auth/auth.repository.ts`, `auth.service.ts`, `auth.revocation.routes.test.ts`, `auth.service.test.ts`.
- **Decisão:** ADR-0037.
- **Verificação:** `npx vitest run src/modules/auth src/modules/session` (190 testes), `npx tsc --noEmit`, ESLint e Prettier no módulo `auth`.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma. O teste de paridade do filtro de auditoria, previsto na issue, já existia.
