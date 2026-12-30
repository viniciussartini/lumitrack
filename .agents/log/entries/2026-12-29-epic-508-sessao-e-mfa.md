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

## 2026-12-29 — Teto absoluto da sessão web

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#514)
- **O que mudou:**
  - A sessão web termina 30 dias depois do login (`SESSION_ABSOLUTE_MAX`), mesmo com uso contínuo.
  - Coluna `sessionStartedAt` em `refresh_tokens`, herdada na renovação e na janela de graça.
- **Arquivos principais:** `backend/src/modules/auth/auth.service.ts`, `auth.repository.ts`, `auth.session-ceiling.test.ts`, `backend/prisma/migrations/20261229000000_teto_da_sessao_web/`.
- **Decisão:** ADR-0038.
- **Para o deploy:** migração aditiva, aplicada pelo `update-production.sh`. A variável tem padrão.
- **Verificação:** 748 testes de `auth`, `session`, `export`, `shared` e `config` num PostgreSQL descartável, `tsc --noEmit` e ESLint.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.
