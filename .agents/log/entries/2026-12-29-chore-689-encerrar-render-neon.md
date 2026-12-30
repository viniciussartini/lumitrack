## 2026-12-29 — Encerramento do ambiente no Render e no Neon

- **Tipo:** refactor
- **Branch:** `chore/689-encerrar-render-neon` (#689)
- **O que mudou:**
  - Saem `render.yaml`, o `Dockerfile` e o `.dockerignore` da raiz, `deploy/demo-entrypoint.sh` e a entrada `/` do Docker no Dependabot.
  - O stream de leituras passa a ter um só caminho, na mesma origem. Saem `POST /api/iot/stream-ticket`, o `SseTicketService`, o limitador do bilhete, `VITE_SSE_URL` e `VITE_CSP_CONNECT_EXTRA`. A política de conteúdo fica com `connect-src 'self'`.
  - A Política de Privacidade vai à versão 1.7: a aplicação publicada roda no Brasil, sem transferência internacional. `consentVersion` acompanha.
  - `DEPLOY.md` perde o Caminho A. ROPA, RIPD, procedimento de direitos do titular, runbook, contexto, documentação dos pacotes e comentários descrevem só o que continua.
  - O procedimento de direitos do titular passa a citar `privacidade@lumitrack.app.br`, o endereço que o site publica.
  - `privacy.test.ts` sai: só conferia o endereço de contato dentro do `render.yaml`.
- **Decisão:** ADR-0036, que substitui as ADRs 0010 e 0013 e a parte de staging da 0012. A ADR prevista para a Fase 34 passa a ser a 0037.
- **Verificação:** testes do stream escritos para o caminho de mesma origem antes da remoção; tipos, lint, formatação e build; testes de frontend afetados e e2e de tempo real; 830 testes das áreas tocadas no backend (iot, shared, user e os `app.*`), com `src/app.ownership-404.test.ts` passando só com limite maior de `hookTimeout` (65 de 65) por lentidão do banco de teste nesta máquina; verificadores de exposição, comentários, kit e documentos.
- **Pendências:** corrigidas: o procedimento de direitos do titular citava um domínio nunca registrado. Sugeridas: o `update-production.sh` recusar o build sem e-mail de contato real, porque nada no repositório confere isso agora. Os serviços no Render e o projeto no Neon são apagados antes da promoção para a `main`.

## 2026-12-29 — Deploy recusa o contato de privacidade fictício

- **Tipo:** fix
- **Branch:** `chore/689-encerrar-render-neon` (#690)
- **O que mudou:**
  - `deploy/check-privacy-contact.sh` confere `VITE_PRIVACY_CONTACT_EMAIL` na ordem em que o Vite lê os arquivos, e o `update-production.sh` o chama antes de builds e migrações quando o frontend muda.
  - `DEPLOY.md` e o procedimento de direitos do titular descrevem a trava.
- **Decisão:** nenhuma.
- **Verificação:** `npm test` (29 casos, com os 12 novos falhando antes da correção) e `bash -n` no script de deploy.
- **Pendências:** corrigidas, nenhuma. Sugeridas, nenhuma. Como o script se atualiza no meio da própria execução, a trava vale a partir da execução seguinte à que a trouxer.

## 2026-12-29 — Correções da revisão do PR

- **Tipo:** fix
- **Branch:** `chore/689-encerrar-render-neon` (#689, #690)
- **O que mudou:**
  - A Política de Privacidade informa que IP e navegador ficam na trilha de auditoria por 730 dias, inclusive no acesso pela demonstração.
  - O `update-production.sh` grava a linha de base na primeira execução, então uma parada não vira "já atualizado".
  - A conferência do contato ignora maiúsculas e recusa também os domínios de exemplo do deploy.
  - ROPA e RIPD registram a exclusão no Render e no Neon como pendente. Roadmap, ADRs 0027, 0033 e 0036, índice e exemplo de variáveis deixam de apontar para o que saiu.
- **Decisão:** nenhuma.
- **Verificação:** quatro testes novos falhando antes das correções; `npm test` e testes de `src/legal`.
- **Pendências:** corrigidas, as listadas. Sugeridas, nenhuma. A correção do endereço no procedimento de direitos do titular ficou no commit do encerramento, sem commit próprio.
