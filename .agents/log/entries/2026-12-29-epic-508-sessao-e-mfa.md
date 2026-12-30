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

## 2026-12-29 — Segundo fator de uso único e espera por conta

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#515)
- **O que mudou:**
  - Código TOTP e código de reserva valem uma vez, mesmo em pedidos simultâneos.
  - 5 erros seguidos no login deixam o segundo fator em espera por conta: 15 min, 1 h, 24 h.
  - Quatro colunas novas em `users`.
- **Arquivos principais:** `backend/src/modules/auth/auth.service.ts`, `auth.repository.ts`, `auth.mfa-lockout.test.ts`, `backend/src/shared/crypto/totp.ts`, `backend/prisma/migrations/20261229010000_mfa_uso_unico_e_espera/`.
- **Decisão:** ADR-0039. Sem limite próprio por `mfaToken`: a espera por conta o cobre.
- **Para o deploy:** migração aditiva, aplicada pelo `update-production.sh`.
- **Verificação:** 847 testes dos módulos `auth`, `session`, `export`, `user`, `admin`, `shared` e `config` num PostgreSQL descartável, `tsc --noEmit` e ESLint.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — Senha para excluir a conta e limite por usuário

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#516)
- **O que mudou:**
  - `DELETE /api/users/:id` exige a senha atual e, com MFA ativo, o código.
  - As três rotas que conferem a senha dividem uma cota por usuário.
  - Reautenticação recusada passou de 401 para 403. Com 401, o frontend encerrava a sessão de quem errava a senha.
  - O diálogo de exclusão pede a senha e o código e mostra o erro dentro dele.
- **Arquivos principais:** `backend/src/modules/auth/reauthentication.service.ts`, `backend/src/modules/user/`, `backend/src/shared/middlewares/rateLimiter.ts`, `frontend/src/pages/profile/DeleteAccountDialog.tsx`, `frontend/src/components/ui/ConfirmDialog.tsx`.
- **Para o deploy:** o corpo do `DELETE` é obrigatório; backend e frontend sobem juntos.
- **Verificação:** testes dos módulos alterados, tipos, lint e e2e do perfil e das configurações.
- **Pendências:** corrigidas, o logout por senha errada na troca de e-mail. Sugeridas, o contraste do vermelho de erro no tema escuro (cerca de 2,2:1).
