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

## 2026-12-30 — Cookie CSRF de refresh legível pela SPA

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (achado durante o #517)
- **O que mudou:**
  - O cookie CSRF de refresh passou de `Path=/api/auth` para `Path=/`. No path antigo, `document.cookie` não o entregava à SPA, o header ia vazio e todo refresh era recusado: a sessão web acabava junto com o token de acesso.
  - O login e o refresh web apagam o cookie gravado no path antigo, que o navegador enviaria na frente do novo.
- **Arquivos principais:** `backend/src/shared/security/csrf.ts`, `sessionCookies.ts`, `backend/src/modules/auth/auth.controller.ts`.
- **Verificação:** leitura do cookie nos dois paths conferida num Chromium; testes de `auth`, `session` e `shared/security` (300), tipos e lint.
- **Pendências:** corrigidas, nenhuma. Sugeridas, restaurar a sessão ao recarregar a página depois que o token de acesso vence (hoje a tela de login aparece mesmo com o refresh válido).

## 2026-12-30 — Cookies prefixados e CSRF vinculado à sessão

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#517)
- **O que mudou:**
  - Em produção, os cookies da sessão web passam a ter `__Host-` (path `/`) ou `__Secure-` (path `/api/auth`).
  - O token CSRF é assinado para a sessão. O de outra sessão recebe 403, ou 401 na renovação, sem gastar o refresh token.
  - O frontend lê o cookie CSRF pelo nome prefixado primeiro.
- **Arquivos principais:** `backend/src/shared/security/csrf.ts`, `sessionCookies.ts`, `backend/src/shared/middlewares/authenticate.ts`, `backend/src/modules/auth/auth.controller.ts`, `auth.service.ts`, `frontend/src/lib/csrf.ts`.
- **Decisão:** ADR-0040.
- **Para o deploy:** todas as sessões web caem uma vez. Conferir na `staging`, antes da promoção, login, alteração de dado, renovação, saída e os nomes dos cookies no navegador.
- **Verificação:** testes de `auth`, `session`, `user` e `shared`, incluindo um arquivo com o ambiente simulado de produção; testes do CSRF no frontend; tipos, lint e regra de dependência.
- **Pendências:** nenhuma. A remoção do `express.urlencoded` e o `iss`/`aud` do JWT, previstos junto, já estavam feitos.

## 2026-12-30 — Contraste do vermelho de erro

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#702)
- **O que mudou:**
  - No tema escuro, `--color-status-danger` passou a `#f2a798` e `--color-status-danger-strong` a `#e08a76`, tons que o projeto já usava sobre fundo escuro. O contraste foi de 2,2:1 para pelo menos 5,9:1 no texto de erro.
  - O selo de notificações usa texto escuro no tema escuro.
  - O texto de erro deixou de ser desenhado a 85%, que no tema claro ficava em 4,1:1.
- **Arquivos principais:** `frontend/src/styles/industry.css`, `statusContrast.test.ts`.
- **Verificação:** teste de contraste nos dois temas, testes dos componentes alterados, tipos, lint e captura do diálogo de exclusão no tema escuro.
- **Pendências:** corrigidas, nenhuma. Sugeridas, o contraste do verde e do amarelo (no escuro, 2,3:1 e 2,7:1; o amarelo também fica em 4,3:1 no claro). O design versionado ainda traz o vermelho antigo no escuro.

## 2026-12-30 — Vermelho de erro nas telas escuras do design

- **Tipo:** docs
- **Branch:** `epic/508-sessao-e-mfa` (#702)
- **O que mudou:**
  - As telas que abrem no tema escuro sobrescrevem o vermelho de erro e o texto do selo de notificações com os valores do código, no canvas e na cópia versionada.
- **Arquivos principais:** 12 telas em `.agents/design/2026-12-28-lumitrack-design/project/`, `.agents/context/10-design-system.md`.
- **Verificação:** tela de alertas escura renderizada a partir da cópia versionada.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma além do verde e amarelo (#704).

## 2026-12-30 — Recarregar a página com o token vencido retoma a sessão

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#703)
- **O que mudou:**
  - `authService.getCurrentUser` tenta renovar a sessão uma vez quando `/auth/me` responde 401 e o cookie CSRF de renovação existe. Na carga da página o interceptor ainda não sabe que há sessão e não renovava.
  - Visitante sem o cookie de renovação não gera `POST /auth/refresh`.
- **Arquivos principais:** `frontend/src/services/auth.service.ts` e o teste.
- **Verificação:** testes do serviço, falhando antes da correção, e do `AuthContext`; tipos e lint. Reprodução no Chromium com backend local e token de 5 s: a recarga fica no painel; sem refresh válido, mostra o login sem alerta.
- **Pendências:** corrigidas, nenhuma. O agendamento da renovação proativa conta a partir da carga da página e ficou como está: nas chamadas REST o interceptor cobre o atraso. Sugerida: o stream em tempo real para quando o token com que foi aberto vence, porque o servidor encerra a conexão e o cliente não reconecta.

## 2026-12-30 — O tempo real reconecta quando o token vence

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#705)
- **O que mudou:**
  - Encerramento do stream pelo servidor passa a gerar nova tentativa; antes a conexão não voltava.
  - Um 401 na abertura renova a sessão uma vez. Outro 401 antes de uma abertura bem-sucedida, ou a renovação recusada (401 ou 403), encerra o stream.
  - 429, 5xx e renovação que falha por outro motivo são tentados de novo em 30 s. O 5xx era fatal e mataria o stream num deploy.
- **Arquivos principais:** `frontend/src/lib/sse/appStream.ts` e o teste.
- **Verificação:** testes de `lib/sse` e `contexts`, tipos, lint e dependency-cruiser. No Chromium com backend local e token de 5 s: antes, o stream parava aos 62 s; depois, reabriu a cada encerramento.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — Verde e amarelo de status com contraste nos dois temas

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#704)
- **O que mudou:**
  - No claro, `--color-status-success` passou a `#2b663a` e `--color-status-warning` a `#84500f`. No escuro, usam os tons das bandeiras (`#8fd0a0` e `#e0b563`).
  - O ✓ dos requisitos de senha usa a cor do fundo, e o texto de aviso dos documentos deixou de ser desenhado a 90%.
  - O texto "Dados ao vivo" usava `--color-status-live`, entre 3,3:1 e 4,0:1, e passou a usar `--color-status-success`. O ponto continua com o verde "live".
  - 56 telas do design receberam os mesmos valores no `<helmet>`, no canvas e na cópia versionada.
- **Arquivos principais:** `frontend/src/styles/industry.css`, `statusContrast.test.ts`, `PasswordRequirements.tsx`, os cinco componentes com o selo ao vivo, `.agents/design/2026-12-28-lumitrack-design/project/`, `.agents/context/10-design-system.md`.
- **Verificação:** teste de contraste nos dois temas, falhando antes; testes dos componentes que usam as cores, tipos e lint.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — "Dados ao vivo" nas telas do design

- **Tipo:** docs
- **Branch:** `epic/508-sessao-e-mfa` (#704)
- **O que mudou:**
  - O texto "Dados ao vivo" passou a usar o verde de status em 133 telas, no canvas e na cópia versionada, como no código. As 141 telas que usam cores de status carregam o mesmo trecho no `<helmet>`.
- **Arquivos principais:** `.agents/design/2026-12-28-lumitrack-design/project/`, `.agents/context/10-design-system.md`.
- **Verificação:** antes da alteração, as telas do canvas eram iguais às da cópia versionada, fora os caminhos dos arquivos.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — README do backend revisado

- **Tipo:** docs
- **Branch:** `epic/508-sessao-e-mfa` (#508)
- **O que mudou:**
  - O `JWT_SECRET` também protege o token contra CSRF, e o README passou a dizer isso.
  - A seção de testes separa os bancos pelo auxiliar que o teste importa. A tabela antiga separava pelo nome do arquivo, o que não vale para vários testes.
- **Arquivos principais:** `backend/README.md`.
- **Verificação:** `verificar-docs.mjs` sem erros; documento carimbado. Restam dois avisos que já existiam (requisitos não citados e variáveis do arquivo de exemplo sem documentação).
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — Correções da revisão do PR e do CI

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#508, PR #706)
- **O que mudou:**
  - O estado do segundo fator (`mfaLastUsedStep`, `mfaFailedAttempts`, `mfaLockoutLevel`, `mfaLockedUntil`) deixou de sair nas respostas da API.
  - A tentativa recusada durante a espera entra no log de auditoria, com `lockedOut`.
  - Redefinir a senha libera a espera e zera os erros, mas mantém o nível.
  - Teste para a desativação do MFA zerar a contagem.
  - Na reabertura do stream, notificações e disparos são buscados de novo.
  - RN51, ADR-0039, ROPA e um comentário do CSS atualizados.
  - No CI: o teste de exclusão de medidores passou a mandar a senha ao excluir a conta, e dois blocos com muito hash ganharam limite de tempo maior.
- **Arquivos principais:** `backend/src/modules/auth/`, `backend/src/modules/user/user.repository.ts`, `backend/src/modules/iot/removeDeletedMeters.test.ts`, `frontend/src/contexts/RealtimeContext.tsx`.
- **Verificação:** testes novos falhando antes; módulos `auth`, `user`, `export`, `iot` e `shared/pdf` do backend, `contexts` e `styles` do frontend, e2e de perfil e configurações, tipos, lint e arquitetura.
- **Pendências:** corrigidas, nenhuma. Sugerida: a rotação do refresh token não confere, na escrita, se o token anterior ainda vale (P2, S, sub-issue do #508).

## 2026-12-30 — Refresh em andamento não sobrevive à revogação

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#707)
- **O que mudou:**
  - A renovação grava o par de tokens numa transação que bloqueia a linha do usuário e só emite se a sessão continuar viva. O logout, o reuso e a tela de sessões usam o mesmo bloqueio.
  - O token de acesso web passou a ser gravado junto com o refresh token.
  - Duas abas renovando ao mesmo tempo continuam com a sessão.
- **Arquivos principais:** `backend/src/modules/auth/auth.repository.ts`, `auth.service.ts`, `auth.refresh-race.test.ts`, `backend/src/modules/session/session.repository.ts`, `backend/src/shared/database/lockUserSessions.ts`.
- **Verificação:** testes falhando antes, inclusive o de revogação simultânea; `auth`, `session`, `export` e `shared`, tipos, lint e regra de dependência.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-30 — Login contra a redefinição de senha e segunda revisão

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#708, PR #706)
- **O que mudou:**
  - O login só grava a sessão se a senha e o e-mail ainda forem os conferidos, com a linha do usuário bloqueada. O `mfaToken` fica preso à senha vigente.
  - O logout com o refresh de outra sessão no cookie encerra essa sessão por inteiro, e `revokeRefreshToken` deixou de existir.
  - `createRefreshToken` virou `createWebSessionTokens` e `createAuthToken` virou `createMobileToken`; o que autoriza cada emissão tem um tipo próprio (`SessionProof`).
  - Testes de corrida para reuso, redefinição de senha e troca de e-mail.
  - A reconexão do tempo real invalida os alertas uma vez só. RN05 atualizada.
- **Arquivos principais:** `backend/src/modules/auth/`, `frontend/src/contexts/RealtimeContext.tsx`.
- **Verificação:** testes falhando antes; `auth`, `session`, `user`, `admin`, `export`, `shared` e `app`, tipos, lint e regra de dependência. O `app.ownership-404` estoura o limite de tempo nesta máquina com e sem a mudança, e passa com limite maior.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-31 — Pedidos pendentes quando a credencial muda

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (#709, PR #706)
- **O que mudou:**
  - A redefinição de senha e a confirmação da troca de e-mail invalidam, na mesma transação, os pedidos pendentes de recuperação e de troca.
  - O pedido é consumido dentro da transação, com a linha do usuário bloqueada; um link usado em paralelo ou invalidado no meio da confirmação é recusado.
  - A criação de um pedido confere a credencial com o mesmo bloqueio. RN05 atualizada.
- **Arquivos principais:** `backend/src/modules/auth/auth.repository.ts`, `auth.service.ts`, `email-change.service.ts`, `auth.pending-requests.test.ts`, `backend/src/modules/user/user.service.ts`.
- **Verificação:** dez testes falhando antes; `auth`, `user`, `session`, `admin`, `shared` e `app`, tipos e lint. O `app.ownership-404` estoura o limite de tempo nesta máquina e passa com limite maior.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

## 2026-12-31 — Sugestões da terceira revisão

- **Tipo:** fix
- **Branch:** `epic/508-sessao-e-mfa` (PR #706)
- **O que mudou:**
  - O `mfaToken` fica preso ao e-mail e à senha, não só à senha. RN05 ajustada.
  - O logout encerra a sessão do cookie, se for outra, mesmo que o refresh token dela já tenha sido trocado.
  - Testes para a troca de e-mail durante o login e para o bloqueio na emissão do login.
  - A emissão decide pelo canal antes do tipo de prova: um canal mobile sem prova de login é recusado. Dois comentários atualizados.
- **Arquivos principais:** `backend/src/modules/auth/auth.service.ts`, `auth.refresh-race.test.ts`, `backend/src/shared/database/lockUserSessions.ts`.
- **Verificação:** testes das duas correções falhando antes; os de cobertura falham com a proteção removida. `auth`, `session`, `user` e `shared`, tipos, lint e regra de dependência.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma.

