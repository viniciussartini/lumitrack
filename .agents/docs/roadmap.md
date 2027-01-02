# Roadmap de Implementação — LumiTrack

> Documento vivo. Atualizado ao fim de cada fase. Fonte: `02-requisitos.md` + ADR-0005 + `.agents/design/2026-09-06-lumitrack-completo/`.
> Última atualização: 2027-01-02 · Próximo: o épico B da Fase 31
>
> Escopo: guia geral de implementação do projeto, não mais restrito a uma área. Fases 1–5 cobrem a migração do frontend para o design system Industry e a construção das telas do handoff que ainda não existem (nenhuma delas altera RF de backend). Fases 6–9 ampliam para fidelidade do chrome, consistência das telas públicas, integração externa e dívida técnica de backend. **Fases 10–18 são a remediação das auditorias** — as quatro de 2026-08-05 e, a partir da Fase 13.6, as quatro de 2026-08-22 (pós-deploy) — nenhum RF novo; o produto passa a ser endurecido em vez de ampliado. **A Fase 13.7 separa os ambientes:** VPS (no Brasil) vira produção real (branch `main`), Render+Neon é rebaixado a staging/integração (branch `staging`) — ver **ADR-0012**. **Fases 19–22 abrem a maior expansão de domínio desde o MVP:** Grupo A (alta/média tensão, tarifa binômia), Mercado Livre (ACL) e Tarifa Branca — RFs novos, ADR estrutural e mudança no modelo de dados tarifário. **Fases 23–31 (2026-09-06) são o segundo bloco de expansão**, independente do primeiro: redesenho de navegação e features novas do handoff `Home v2` — sem mudança no modelo tarifário. **Fases 32–36 (2026-10-12) voltam a ser remediação**, desta vez das três auditorias de outubro: nenhum RF novo, agrupadas pelo gate que cada item destrava.

## Visão geral das fases

| Fase | Objetivo (comportamento entregue) | Status |
|---|---|---|
| 1 | Fundação Industry + Autenticação (login, registro, recuperar senha) restilizados | **Concluída** (#89–#93, épico #94) |
| 2 | Hierarquia do consumidor (Propriedade→Área→Dispositivo) via modal + LGPD | **Concluída** (#97–#103, épico #104) |
| 3 | Alertas, Distribuidoras, Segurança/MFA restilizados | **Concluída** (#107–#109, #111, #113, épico #110, PR #112) |
| 4 | Painel (feature nova) + Perfil (tela nova) | **Concluída** (#115–#120, épico #114, PR #124) |
| 5 | Landing pública (tela nova) + Simulador IoT (restyle) | **Concluída** (#129–#130, épico #128, PR #131) |
| 6 | Shell do app autenticado (Sidebar + Header conforme handoff) + "Sobre o projeto" | **Concluída** (#135–#137, épico #132, PR ainda não aberto) |
| 7 | Consistência das telas públicas (autenticação, Landing, LGPD) | **Concluída** (#138–#141, épico #133, PR ainda não aberto) |
| 8 | Bandeira tarifária a partir da fonte oficial (spike → ADR → integração condicional) | **Concluída** (#142–#143, épico #134, PR #146) |
| 9 | Migração ethernet-ip v1→v2 no backend (dívida técnica) | **Concluída** (#127, PR ainda não aberto) |
| 10 | Bloqueadores de segurança — log, SSRF, ciclo de vida de sessão, MFA | **Concluída** (#149–#153, épico #148) |
| 11 | Bloqueadores de conformidade LGPD — canal do titular, ROPA, RIPD, transferência internacional | **Concluída** (#155–#158, épico #154) |
| 12 | Travas mecânicas de qualidade + correções sem trade-off | **Concluída** (#160–#165, épico #159) |
| 13 | Endurecimento de segurança (P1) — cadastro público, credenciais, perímetro, CSP, lacunas de teste | **Concluída** (#177–#184, épico #185) |
| 13.5 | Primeiro deploy — infraestrutura de go-live + documentação pública | **Concluída** (épico #187) |
| 13.6 | Correções críticas pós-go-live — canal do titular, aviso de privacidade, contas demo, privilégio de banco, backup | **Concluída** (PR #250) |
| 13.7 | Separação de ambientes — VPS (produção) + Render/Neon (staging) | **Concluída** (PR #254 → staging, PR #256 → main; em produção na VPS) |
| 14 | Conformidade P1 — formalizar a postura permanentemente demo (ADR-0014), ROPA/RIPD atualizados, monitor externo de disponibilidade | **Concluída** (#260, #261, #265, épico #259, PR #274) |
| 15 | Desempenho — instrumentação, compressão, índices, retenção, cache, N+1 e endpoint batch | **Concluída** (épicos #275, #279, issues #284/#285 — PRs #286, #287, #288) |
| 15.5 | Enforcement de qualidade + comentários de rastreabilidade | **Concluída** (épico #290, #296–#299, PRs #300/#304) — issue #168 dobrada para a Fase 16 |
| 16 | Worker IoT — robustez, estrutura e cobertura | **Concluída** (épico #305 — PR #314; PR #317; PR #321) |
| 17 | Frontend — tempo real e bundle | **Concluída** (épico #322 — #323–#328; PR #333 mesclado em staging) |
| 18 | Design system, cobertura de testes e polimento | **Concluída** (épicos #334, #335, PRs #354/#355/#357) |
| 19 | Grupo A — fundação tarifária (subgrupos, modalidades, postos, demanda) + Horária Verde | **Concluída** (épico #379: #380–#384, PR #385 → staging) |
| 20 | Grupo A — Horária Azul, ultrapassagem de demanda e energia reativa excedente | **Concluída** (épico #386: #387–#391, issues #392, #393, PR #401 → staging) |
| 21 | Mercado Livre de Energia (ACL) | **Concluída** (épico #394: #395–#400, PR #415 → staging) |
| 22 | Tarifa Branca (Grupo B) — reaproveita a fundação de postos tarifários | **Concluída** (épico #416: #417–#421, PR #422 → staging) |
| 23 | Shell v2 — navegação redesenhada (Painel · Análise · Relatórios · Alertas · Distribuidoras · Sobre + Configurações→Cadastro) | **Concluída** (épico #423: #424–#426, PR #427 → staging) |
| 24 | Análise — consumo e custos (reestruturação de `/propriedades`) | **Concluída** (épico #439: #440–#442, PR #443 → staging) |
| 25 | Telemetria ampliada — grandezas elétricas por fase | **Concluída** (épico #446: #447–#451, PR #457 → staging) |
| 26 | Histórico e comparações (Período A × B) | **Concluída** (épico #458: #459–#462, PR #463 → staging) |
| 27 | Relatórios — emissão, histórico e agendamento automático | **Concluída** (épico #464: #465–#470, PR #475 → staging) |
| 28 | Metas (+ alerta de meta) | **Concluída** (épico #481: #482–#487, PR #488 → staging) |
| 29 | Painel v2 — widgets novos | **Concluída** (épico #489: #490–#494, PR #495 → staging) |
| 30 | Sessões ativas | **Concluída** (#500 e #501, PRs #502 e #503 → staging) |
| 31 | Simulador IoT e revisão do design — consumo realista, painel novo, textos, e-mails, relatório PDF e Modbus TCP/RTU | **Épico A em produção** (PR #692, 2026-12-29); **épico C em `staging`** (PR #730, 2027-01-02) — ampliada em 2026-12-28 para 17 itens em três épicos; falta o B |
| 32 | Alto, ajustes baratos e contexto em dia — exportação da demo, corpo malformado, ReDoS, simulação que falha fechado, documentação viva | **Concluída** (#534, #538, #537, #542 e épico #511: #525–#529; PRs #555–#559 → `staging`) |
| 33 | Desempenho — Painel sem varrer a tabela inteira, custo tarifário em lote, `meter_readings` medida e decidida, `ConsumptionService` dividido | **Concluída** (#535, épico #509: #518–#520, #536; PRs #566–#568 → `staging`); #564 entregue no épico #665 e #565 fechada sem mudança (ADR-0027) |
| 34 | Segurança — sessão, MFA e perímetro | **Concluída**, aguardando a `main` — #539 (PR #589), #545 e os riders #546, #549 e #550 (épico #665, PR #678) já em produção; épico #508 (#513–#517, #702–#705 e #707–#709; PR #706 → `staging`) |
| 35 | Tempo real e worker IoT — ingestão que não para em silêncio, stream barato | **Concluída**, aguardando a `main` — ingestão entregue antes; épico #510 (#521, #522 e #524; #523 medida e não implementada; PR #712 → `staging`) |
| 36 | Qualidade — componentes e travas; fecha a milestone | **Concluída**, aguardando a `main` — #544, #548 e #554 no épico #665; épico #512 (#532, #533, #531, #530 e #715; PR #714 → `staging`) |
| 37 | Pendências avulsas — testes instáveis, política de senha e conexão de medidores | **Concluída**, aguardando a `main` — épico #713 (#710, #711, #676, #719, #720 e #722; PR #721 → `staging`); #315, #576 e #637 voltaram a ser avulsas |

## Fase 1 — Fundação Industry + Autenticação

### Fundação de tokens

- **Comportamento:** nenhum RF diretamente — infraestrutura. O app builda com os tokens do Industry (`@theme` do Tailwind mapeado para `frontend/src/styles/industry.css`), fontes Barlow self-hospedadas (sem request externo), dark mode via `data-theme`.
- **Cobre:** habilita RF01–RF19 na UI (nenhum RF específico).
- **Priority:** P0 · **Size:** S (a maior parte já feita)
- **Critérios de aceite:** `npm run build` e `npm run lint` sem erro novo; toggle de tema muda `data-theme` em `<html>` e as cores resolvem via os tokens do Industry; nenhuma requisição a `fonts.googleapis.com` em runtime; `ThemeContext.test.tsx` verde.
- **Depende de:** —
- **Risco/observações:** baixo — mudança isolada em 5 arquivos, sem tocar componente visual ainda. Progresso: fontes baixadas e self-hospedadas, `industry.css` copiado do bundle com override de dark mode, `ThemeContext`/`index.html`/`ThemeContext.test.tsx` migrados de `.dark` para `data-theme`. Falta: reescrever `frontend/src/index.css` (import + `@theme inline` mapeando os tokens + `@custom-variant dark`).

### Componentes base Industry

- **Comportamento:** nenhum RF diretamente — os 8 primitivos existentes (`Button`, `Input`, `Select`, `ConfirmDialog`, `EmptyState`, `Pagination`, `PasswordRequirements`, `ThemeToggle`) passam a usar as classes do Industry (`.btn`, `.input`, `.lt-modal`...) preservando as props públicas.
- **Cobre:** habilita todas as telas das fases seguintes.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:** cada primitivo mantém sua API (nenhuma tela consumidora quebra); testes unitários existentes passam com as novas classes; ícones com `strokeWidth={1.5}`; nenhum `border-radius` fora de zero (regra "sem cantos arredondados" do Industry).
- **Depende de:** Fundação de tokens.
- **Risco/observações:** médio — é o item que mais componentes futuros vão herdar; erro aqui se propaga. **Correção (achada durante #107):** o plano original previa 7 primitivos React novos (`Card`, `Tag`, `Table`, `IconButton`, `SegmentedControl`, `DefinitionList`, `Menu`) além dos 8 existentes — na prática só `Tag.tsx` foi construído como componente. Os demais tiveram a necessidade coberta diretamente por classes CSS do Industry usadas inline nos JSX das telas migradas (`.blueprint`, `.table`, `.corner`, etc.), sem precisar de um wrapper React dedicado — YAGNI: cria-se o primitivo quando um segundo consumidor real pedir a mesma API, não especulativamente.

### Login restilizado

- **Comportamento:** usuário autentica via e-mail/senha (com MFA se habilitado) na tela `LoginPage`, agora com a linguagem visual do Industry.
- **Cobre:** RF02, RF04.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** layout conforme `LumiTrack Login.dc.html`; `auth.spec.ts` (E2E) verde sem mudança estrutural de testid; dark mode funcional na tela.
- **Depende de:** Componentes base Industry.
- **Risco/observações:** baixo — página já funcional, mudança é só visual.

### Registro restilizado

- **Comportamento:** visitante se cadastra como pessoa física ou jurídica, com `PasswordRequirements` restilizado.
- **Cobre:** RF01.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** layout conforme `LumiTrack Registro.dc.html`; `RegisterPage.test.tsx` e E2E de registro verdes.
- **Depende de:** Componentes base Industry.
- **Risco/observações:** baixo.

### Recuperar senha (tela nova)

- **Comportamento:** usuário pede reset de senha por e-mail e define nova senha via link recebido — o backend já existe (`POST /api/auth/forgot-password` e `/reset-password`), só a UI está faltando.
- **Cobre:** RF05.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** `ForgotPasswordPage` + `ResetPasswordPage` novas, conforme `LumiTrack Recuperar Senha.dc.html`; mensagem de sucesso genérica (anti-enumeração, não revela se o e-mail existe); teste cobrindo o fluxo (E2E ou integração, a decidir na execução — SMTP precisa de mock).
- **Depende de:** Componentes base Industry.
- **Risco/observações:** baixo-médio — tela nova, mas contrato de API já testado no backend.

## Fase 2 — Hierarquia do consumidor + LGPD (concluída)

Restyle de `PropertiesPage`/`PropertyDetailsPage`/`AreaDetailsPage`/`DeviceDetailsPage` (RF07) **e** migração do CRUD de 6 rotas dedicadas para modais (`.lt-modal`) — reescreveu os E2E `properties/area/device.spec.ts`. Restyle de `PrivacyPolicyPage`/`TermsOfUsePage` (consentimento, RF01, `09-conformidade-legal.md`). Épico #104, sub-issues #97–#103, PR #106.

## Fase 3 — Alertas, Distribuidoras, Segurança/MFA

> Handoff de design: as 3 telas estão dentro de `LumiTrack Home.dc.html` (app single-file multi-view, `state.view`) — views `isAlerts` (linhas 644–761), `isDist` (764–820), `isSecurity` (917–1035). Nenhum arquivo `.dc.html` separado por tela nesta fase.

### Restyle de Alertas

- **Comportamento:** usuário gerencia alertas por faixa de potência (criar/editar/habilitar/excluir) e consulta o histórico de disparos, agora com a linguagem visual Industry.
- **Cobre:** RF14, RF15, RF16.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:** layout conforme o bloco `isAlerts` do handoff (KPIs, tabela de alertas configurados, seção de histórico de disparos, dialog de criar/editar); o dialog de criar/editar (hoje `Dialog.Root` do Radix cru em `AlertFormDialog.tsx`) migrado pro `FormDialog` já padronizado (mesmo padrão de `MeterFormDialog`/`PropertyFormDialog`); KPIs "Alertas ativos" e "Em disparo agora" com dado real (deriváveis do catálogo de alertas já buscado + `GET /api/alerts/firing`, já consumido hoje pelo `WarningBadge`); **sem** o KPI "Disparos · últimos 30d" do protótipo — sem dado real, o backend (`GET /api/alert-events`) exige `alertId` e não tem endpoint agregado por período; `alerts.spec.ts` (E2E, hoje verde) continua verde sem quebra estrutural de fluxo.
- **Depende de:** Componentes base Industry (Fase 1, já entregue — a classe CSS `.table` de `industry.css` cobre a tabela, sem precisar de um primitivo `Table` React; ver correção na Fase 1 acima).
- **Risco/observações:** médio — maior superfície das 3 telas (tabela dupla + dialog + menu de contexto + badges de status), e a troca do dialog cru pro `FormDialog` é mudança estrutural, não só visual (mesma classe de risco que a unificação de modais em #97).

### Restyle de Distribuidoras

- **Comportamento:** usuário consulta o catálogo de distribuidoras (somente leitura, sem CRUD — populado por seed), agora com a linguagem visual Industry.
- **Cobre:** RF08 (parte — catálogo; a "bandeira tarifária vigente" de RF08 já está alocada na Fase 4, junto do Painel, não repetida aqui).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** layout conforme o bloco `isDist` do handoff (grid de cards, filtro por UF, busca, estado vazio); `distributors.spec.ts` (E2E, hoje verde) continua verde.
- **Depende de:** Componentes base Industry.
- **Risco/observações:** baixo — menor superfície das 3 telas (sem CRUD, sem dialog), migração puramente visual.

### Restyle de Segurança/MFA

- **Comportamento:** usuário habilita/desabilita MFA (TOTP + códigos de backup), agora com a linguagem visual Industry.
- **Cobre:** RF03, RF04.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** layout conforme o bloco `isSecurity` do handoff, restrito aos passos que já existem funcionalmente (`idle → setup → backup → disable`) — **sem** "Card Senha" (troca de senha autenticada) nem "Card Sessões ativas" do protótipo: nenhum dos dois tem RF ou endpoint de backend hoje (confirmado por grep — sem rota de change-password autenticado nem de listagem/encerramento de sessões); `SecurityPage.test.tsx`/`MfaCodeForm.test.tsx` verdes; nenhum uso residual do token legado pré-Industry `text-success`/`bg-success` (definido em `src/index.css`, não em `industry.css`) — trocar pelo token Industry `--color-status-success` real.
- **Depende de:** Componentes base Industry.
- **Risco/observações:** baixo-médio — funcionalmente já pronto, o risco é de consistência visual: `SecurityPage.tsx` está no token legado enquanto `MfaCodeForm.tsx` (componente compartilhado com `LoginPage`, já migrado na Fase 1) já usa tokens Industry reais — os dois precisam ficar coerentes no mesmo passe.

**Fechamento (2026-08-03):** entregue via PR #112. Além das 3 sub-issues planejadas, a branch tratou 2 achados descobertos durante a execução — #111 (bug de `autoFocus` vs. foco automático do Radix `Dialog.Content`, herdado de fases anteriores — `AreaForm`/`DeviceForm`) e #113 (testes de audit log pós-resposta racy em `admin`/`export`, achado durante investigação de CI) — e um fix de segurança sem issue própria (tolerância de tempo zerada por padrão na verificação TOTP, `otplib` `epochTolerance`). Nenhuma mudança de escopo nos 3 itens originalmente planejados.

## Fase 4 — Painel (feature nova) + Perfil (tela nova)

> Handoff de design: ambas as telas estão dentro de `LumiTrack Home.dc.html` (mesmo app single-file da Fase 3) — views `isDashboard` (linhas 152–246) e `isProfile` (823–914). Nenhuma das duas está "aguardando design" — handoff hifi cobre 100% do escopo abaixo.
>
> Achados de exploração que definem o escopo: RF12 (agregação por hora/dia/mês/ano, `GET /api/consumption`) e RF13 (custo TUSD+TE com tributos por dentro, CIP, piso de disponibilidade, `TariffService`) **já estão implementados no backend**. RF08 (bandeira vigente, módulo `tariff-flag`, GET público/PUT admin) **também já existe no backend** — falta só a integração no frontend. RF11 (SSE) já tem client funcional (`RealtimeContext`/`appStream.ts`). Não existem hoje: hook/service de bandeira no frontend, hook/service de usuário no frontend, topbar/seletor de propriedade, troca de senha autenticada, listagem/revogação de sessões (os 2 últimos ficam fora do escopo desta fase — sem RF/endpoint, mesmo corte já aplicado em #109).

### Seletor de propriedade (pré-requisito compartilhado)

- **Comportamento:** usuário troca a propriedade ativa num seletor na topbar/painel; a escolha persiste durante a navegação e direciona os dados exibidos abaixo.
- **Cobre:** habilita RF08, RF11, RF12, RF13 na UI (nenhum RF isolado).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** componente novo consumindo `useProperties` (já existe); nenhuma tela quebra sem propriedade selecionada (estado vazio quando o usuário não tem propriedade cadastrada); teste de integração cobrindo a troca de propriedade.
- **Depende de:** Componentes base Industry (Fase 1).
- **Risco/observações:** baixo — peça isolada, mas bloqueia os 2 itens de Painel seguintes.

### Painel — visão em tempo real

- **Comportamento:** usuário abre `/dashboard`, vê "Potência agora" (kW) + custo estimado/h atualizando ao vivo, e um gráfico de consumo em tempo real (toggle última hora/24h).
- **Cobre:** RF11.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** layout conforme o bloco `isDashboard` (KPIs "Potência agora" + gráfico de consumo em tempo real); dado via `RealtimeContext`/`appStream.ts` (já existe, client SSE) somando as leituras dos medidores da propriedade ativa — **sem endpoint agregado por propriedade no backend**, a soma é feita no cliente sobre `readingsByMeterId`; `dashboard.spec.ts` novo (E2E — hoje não existe nenhum teste, nem para o placeholder atual).
- **Depende de:** Seletor de propriedade.
- **Risco/observações:** médio — maior incerteza técnica da fase (agregação de múltiplos medidores em tempo real no cliente, sem precedente no código; atenção a performance de re-render em alta frequência de eventos SSE).

### Painel — KPIs de consumo/custo e bandeira vigente

- **Comportamento:** usuário vê "Consumo hoje" (kWh + delta vs. ontem), "Custo projetado do mês" e a "Bandeira tarifária vigente" (+ lista das 4 bandeiras com valores).
- **Cobre:** RF12, RF13, RF08 (parte pendente — bandeira vigente na UI; o catálogo de distribuidoras já foi restilizado na Fase 3).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** novo `tariff-flag.service.ts`/`useTariffFlag` no frontend (backend já pronto, `GET /api/tariff-flag` público, sem restrição de role para leitura); KPIs de consumo/custo via `useConsumption` já existente (já traz `costBrl` calculado por bucket); card "Bandeiras tarifárias" lista as 4 com a vigente destacada.
- **Depende de:** Seletor de propriedade.
- **Risco/observações:** baixo-médio — dado já calculado no backend (`TariffService.calculateCore`/`calculateForProperty`), é composição de UI + 1 hook novo.

### Perfil — visualizar e editar dados pessoais

- **Comportamento:** usuário visualiza nome/sobrenome/CPF (mascarado, read-only)/e-mail/tipo de conta, e edita nome/sobrenome/e-mail.
- **Cobre:** sem RF formal — funcionalidade nova sobre `PUT /api/users/:id` (já existe, aceita `email`/`firstName`/`lastName`/`companyName`/`tradeName`; CPF/CNPJ deliberadamente fora do schema de update, batendo com o texto do handoff "O CPF não pode ser alterado após o cadastro").
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:** rota `/perfil` nova + habilitar o item hoje `disabled` "Perfil (em breve)" em `UserMenu.tsx`; novo `user.service.ts`/hook de mutation no frontend; layout conforme o bloco `isProfile` (card de identidade + card "Dados pessoais" com os 2 modos leitura/edição); teste cobrindo o fluxo de edição.
- **Depende de:** Componentes base Industry (Fase 1). Independente do Painel — pode ser feito em paralelo.
- **Risco/observações:** baixo — CRUD simples sobre endpoint já testado no backend.

### Painel — histórico e comparação entre propriedades

- **Comportamento:** usuário vê o histórico de consumo mensal (toggle 6/12 meses) e compara consumo/custo entre suas propriedades (toggle kWh/R$).
- **Cobre:** RF12, RF13.
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:** histórico via `useConsumption` (granularidade `month`); comparação faz N chamadas a `/api/consumption` (uma por propriedade — não existe endpoint agregado multi-propriedade) e funciona corretamente com 1 propriedade só (sem quebrar quando não há o que comparar).
- **Depende de:** Seletor de propriedade; reaproveita o mesmo padrão de gráfico dos 2 itens anteriores de Painel.
- **Risco/observações:** médio — N chamadas client-side escalam mal com muitas propriedades por usuário; aceitável no MVP (escala real é pequena), mas registrar como possível gatilho de ADR futuro (endpoint agregado) se isso mudar.

### Perfil — Conta e Privacidade & dados

- **Comportamento:** usuário vê "Membro desde", contagem de propriedades e status de 2FA; exporta seus dados (LGPD Art. 18) e exclui a conta — ambos a partir da tela de Perfil.
- **Cobre:** RF17 (export, já implementado no módulo `export` — só nova entrada de UI); sem RF formal para exclusão de conta (já existe `DELETE /api/users/:id`).
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** card "Conta" com dado real (`createdAt` do usuário — confirmar disponibilidade do campo antes de implementar); botão "Exportar meus dados" reaproveita o fluxo já existente; "Excluir minha conta" com `ConfirmDialog` (já existe) chamando `DELETE /api/users/:id`.
- **Depende de:** Perfil — visualizar e editar dados pessoais (mesma página).
- **Risco/observações:** baixo — reaproveita 2 features de backend já prontas, só nova superfície de UI.

**Fechamento (2026-08-04):** entregue nas 6 sub-issues planejadas (#115–#120), branch `feat/114-painel-perfil`, épico #114 — nenhum achado fora do escopo original (diferente da Fase 3, que teve 2 achados extras). Um bug real foi encontrado e corrigido durante a execução do último item (#119): colisão de `queryKey` do TanStack Query entre `PropertyComparisonSection` e `DashboardKpiRow` (mesmos parâmetros `PROPERTY`/`month`/`page:1`/`pageSize:1` pra propriedade selecionada, `queryFn` de formatos incompatíveis — o cache compartilhado servia o formato errado pro outro consumidor e quebrava a página); corrigido alinhando o `pageSize` ao valor que `AreasSection` já usa (3, não 1) — registrado em detalhe no `CHANGELOG.md`. PR ainda não aberto no momento desta atualização do roadmap.

## Fase 5 — Landing pública + Simulador IoT

> Handoff de design: `LumiTrack Landing.dc.html` e `LumiTrack IoT Simulator.dc.html`, ambos em `.agents/design/2026-07-31-lumitrack-completo/design/` — nenhum dos dois "aguardando design". Última fase deste roadmap: RF01–RF19 já estão todos cobertos desde a Fase 3 (Fases 4 e 5 são só UI sobre RFs já implementados ou telas de marketing/apoio sem RF formal) — ver "RFs adiados do MVP" abaixo pro que fica de fora mesmo depois desta fase.

### Landing pública (tela nova)

- **Comportamento:** visitante não autenticado acessa `/` e vê a landing de marketing do produto (hoje a rota raiz só redireciona direto pra `/login`, sem nenhuma página própria), com CTAs para `/login` e `/registro`.
- **Cobre:** sem RF formal — página de marketing, sem lógica de negócio nova.
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:** layout conforme `LumiTrack Landing.dc.html`; `AppRouter.tsx` troca `<Route path="/" element={<Navigate to="/login" replace />} />` por `<LandingPage />`; usuário já autenticado que acessa `/` é redirecionado pra `/dashboard` (mesma regra que `PublicRoute.tsx` já aplica a `/login`/`/registro` — decidir na execução se a landing entra dentro de `PublicRoute` ou replica a checagem, já que hoje ela é `PublicRoute`-only); teste E2E cobrindo navegação básica (CTA leva a `/login` e a `/registro`; usuário autenticado que acessa `/` cai em `/dashboard`).
- **Depende de:** Componentes base Industry (Fase 1).
- **Risco/observações:** baixo — sem estado, sem chamada de API, puramente apresentacional (mesma classe de risco da Fase 1 antes dos componentes existirem). Único ponto de atenção real é a regra de redirecionamento pra usuário já logado, pra não ficar inconsistente com `/login`/`/registro`.

### Simulador IoT restilizado

- **Comportamento:** operador do simulador (uso interno — dev/demo, não é tela do produto pro usuário final) gerencia redes MQTT simuladas e dispositivos dentro delas com a linguagem visual Industry, preservando o comportamento funcional de hoje.
- **Cobre:** sem RF formal — pacote de apoio (`iot-simulator/`), existe pra operar o produto ponta a ponta sem hardware físico (ver `01-descricao.md`), não é parte do produto principal.
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:** layout conforme `LumiTrack IoT Simulator.dc.html`; telas/componentes migrados: `Dashboard.tsx` (única página hoje, 68 linhas — header com info do broker + status de conexão + form de criar rede), `NetworkCard.tsx`, `DeviceCard.tsx`, `DeviceControls.tsx`, `AnomalyButton.tsx`; testes existentes (`useNetworks.test.tsx`, `useLiveStatus.test.ts`, `services/api.test.ts`) continuam verdes sem alteração — é migração só visual, hooks/services não mudam.
- **Depende de:** nenhuma dependência de outra fase (pacote isolado, `iot-simulator/ui` tem seu próprio `package.json`/build, ver `03-arquitetura.md`) — mas se decidir compartilhar tokens com `frontend/`, reaproveita o aprendizado da Fundação de tokens (Fase 1).
- **Risco/observações:** médio — única decisão de arquitetura não trivial da fase: `iot-simulator/ui` hoje usa Tailwind cru (`rounded-lg`, `border-slate-200`, sem `industry.css`), sem nenhum precedente no projeto de um pacote do monorepo consumir os tokens Industry de outro (`frontend/src/styles/industry.css`) — decidir na execução se os tokens são compartilhados (ex.: pacote CSS próprio) ou duplicados localmente no `iot-simulator/ui`. Risco de produto é baixo (ferramenta de dev/demo, não afeta usuário final), o risco é só essa decisão estrutural.

**Fechamento (2026-08-04):** entregue nas 2 sub-issues planejadas (#129 Landing, #130 Simulador IoT), épico #128, PR #131. A decisão de tokens sinalizada como "decidir na execução" foi resolvida em #130 — **duplicação local**, não compartilhamento: `iot-simulator/ui/src/styles/industry.css` é uma cópia adaptada do `design-system/styles.css` canônico, contendo só as classes efetivamente usadas na única tela do simulador. Compartilhar de verdade exigiria infra nova (pacote CSS publicado ou symlink cross-workspace) — over-engineering para uma ferramenta interna. Além do planejado, a fase absorveu 2 rodadas de correção de fidelidade visual da Landing, reportadas pelo usuário após revisão do resultado:

- **Achado de escopo maior que a Landing:** `body { @apply bg-white text-slate-900 }` em `index.css` **não estava dentro de nenhum `@layer`** — e, pela regra de CSS Cascade Layers (estilo sem layer sempre vence estilo com layer), sobrescrevia o `body { background: var(--color-bg) }` de `industry.css`. Efeito: **toda** página fora do `AppShell` (Login, Registro, Landing, LGPD) renderizava branco/preto puro em vez do cinza do Industry, desde a Fase 1 — passou despercebido por 5 fases porque nenhuma tela era comparada lado a lado com o protótipo em ambos os temas.
- **`.nav a` vencendo `.btn-primary`:** seletor descendente (0,1,1) é mais específico que classe única (0,1,0) na mesma layer — o botão "Criar conta" da nav herdava a cor do `<nav>`. Só a Landing sofre disso por ser a primeira tela a usar a classe `.nav`.
- **Dívida deixada explicitamente:** `AppShell.tsx` usa `bg-slate-50 dark:bg-slate-950` hardcodado (mesma classe de erro, mascarada hoje porque cobre o body inteiro) — **não corrigido na Fase 5** para não abrir frente de risco fora da sub-issue. Recolhido como critério de aceite da Fase 6, abaixo.

## Fase 6 — Shell do app autenticado + "Sobre o projeto"

> Handoff de design: `LumiTrack Home.dc.html` — sidebar nas linhas 61–81, topbar nas linhas 83–148, definição dos itens de nav na linha ~1356 e o mapa de kicker/título por view na linha ~1501.
>
> **Achado que dá origem à fase:** `Sidebar.tsx` e `Header.tsx` são o **único resíduo pré-Industry do app logado**. As Fases 1–5 migraram o conteúdo de todas as telas e deixaram o chrome em volta com os tokens antigos (`bg-white`, `border-slate-200`, `bg-brand-500`, `rounded-md`, `dark:` por classe) — hoje o app renderiza conteúdo Industry dentro de uma moldura do tema anterior, em toda tela autenticada. Junto entra o `bg-slate-50 dark:bg-slate-950` do `AppShell.tsx`, registrado no fechamento da Fase 5 como acompanhamento futuro.
>
> A fase **não é só restyle**: o handoff redistribui responsabilidades entre sidebar e header — `UserMenu` e `ThemeToggle` saem do header e passam para o rodapé da sidebar, e o header ganha título contextual da página. Por isso os dois primeiros itens são sequenciais, não paralelos.

### Sidebar conforme o handoff

- **Comportamento:** usuário navega pelo app com a sidebar na linguagem visual Industry — fundo escuro `--color-accent-900`, logo + wordmark do produto, os 7 itens de navegação do handoff, e um rodapé com a própria identidade (iniciais, nome, tipo de conta) que abre o menu de usuário e um botão de alternar tema ao lado.
- **Cobre:** nenhum RF isolado — chrome de todas as telas autenticadas (RF07, RF11–RF17 na UI).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `Sidebar.tsx` sem nenhum token pré-Industry (`bg-white`, `border-slate-200`, `bg-brand-500`, `dark:bg-slate-900`, `rounded-md`) — fundo `--color-accent-900`, divisores em `color-mix` com branco, itens em `.lt-navitem` (classe já canônica no bundle), ícones com `strokeWidth={1.5}`, nenhum canto arredondado.
  - Cabeçalho da sidebar com o logo real (`/lumitrack-logo.svg`) + wordmark "Lumi/Track" com gradiente — mesmo tratamento que `BrandPanel.tsx` já aplica, reaproveitado em vez de reescrito (hoje a sidebar usa um ícone `Zap` genérico em quadro `bg-brand-500`, que é placeholder, não o logo).
  - `config/navigation.ts` alinhado ao handoff: passa a ter **7 itens** na ordem Painel · Propriedades · Relatórios · Simulações · Alertas · Distribuidoras · Segurança. Entram os labels do handoff ("Painel" no lugar de "Dashboard", "Simulações" no lugar de "Simulação") e o item **Segurança** (`/seguranca`, rota que já existe e hoje só é alcançável pelo dropdown do `UserMenu`).
  - Rodapé da sidebar com avatar de iniciais + nome + tipo de conta, reaproveitando `getDisplayInfo` (já existe, usado pelo `UserMenu`), e o `ThemeToggle` ao lado.
  - **Logout preservado (decisão do usuário, 2026-08-04):** o protótipo não tem logout em lugar nenhum — o bloco de identidade do rodapé vira o *trigger* do `UserMenu` atual, mantendo Perfil / Segurança / Sair. Sem isso o logout desapareceria da interface.
  - `AppShell.tsx` sem `bg-slate-50 dark:bg-slate-950` hardcodado — o background vem de `--color-bg` via `industry.css` (dívida herdada da Fase 5, ver fechamento acima).
  - Drawer mobile preservado por completo (off-canvas, backdrop, fechar por X / backdrop / Escape / troca de rota); `Sidebar.test.tsx` e `AppShell.test.tsx` verdes.
- **Depende de:** Componentes base Industry (Fase 1).
- **Risco/observações:** médio — é o chrome de **toda** tela autenticada, então um erro aqui é visível em todo o produto de uma vez (mesma classe de risco dos Componentes base da Fase 1). O ponto de atenção real não é visual: é a migração do `UserMenu`/`ThemeToggle` para cá, que precisa acontecer no mesmo passe do item de Header para não deixar controles duplicados nem órfãos em nenhum commit intermediário.

### Header conforme o handoff

- **Comportamento:** usuário vê no topo de cada tela o contexto de onde está (kicker + título da página), o estado da conexão de dados ao vivo, e acesso rápido aos alertas disparando e às notificações — sem os controles de tema/usuário, que passaram para a sidebar.
- **Cobre:** nenhum RF isolado; a superfície de alertas disparando serve RF15/RF16 na UI.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `Header.tsx` sem tokens pré-Industry; sticky no topo com o fundo translúcido + `backdrop-filter: blur(8px)` e borda `--color-divider` do handoff.
  - Kicker + título contextual por rota, com **fonte única de verdade** — o par (kicker, título) vive junto da definição de navegação (`config/navigation.ts` ou módulo irmão), nunca duplicado dentro de cada página. Pares do handoff: Painel geral/Olá {nome} · Suas unidades/Propriedades · Análises/Relatórios · Cenários/Simulações · Monitoramento/Alertas · Catálogo/Distribuidoras · Conta/Segurança · Conta/Perfil.
  - **Badge "Dados ao vivo" ligado ao estado real do SSE (decisão do usuário, 2026-08-04):** reflete a conexão de `RealtimeContext`, não é pintado fixo. Um badge afirmando "ao vivo" com o stream caído é pior que não ter badge — mente sobre a frescura do dado que o usuário está lendo.
  - `WarningBadge` e `NotificationDropdown` (já existem) restilizados para `.lt-iconbtn` / `.lt-menu`, com o contador de alertas disparando na posição do handoff.
  - `ThemeToggle` e `UserMenu` **removidos** do header — passaram para o rodapé da sidebar no item anterior; nenhum controle duplicado.
  - Hamburger mobile preservado (o protótipo é desktop-only e não especifica mobile — `10-design-system.md` § comportamento não especificado: mantém-se o que já funciona).
  - `Header.test.tsx` e `AppShell.test.tsx` verdes; nenhuma quebra de `testid` usado pelos E2E existentes.
- **Depende de:** Sidebar conforme o handoff (mesmo passe para a movimentação de `UserMenu`/`ThemeToggle`).
- **Risco/observações:** médio — o título contextual é a única peça de lógica nova do item (mapeamento rota → texto, com rotas de detalhe aninhadas em `/propriedades/:id/...` que o handoff resolve com títulos variáveis). Resolver isso com um mapa único evita a armadilha óbvia: cada página setando o próprio título e divergindo com o tempo.

### "Sobre o projeto"

- **Comportamento:** usuário abre "Sobre o projeto" pela sidebar e lê o que é o LumiTrack, as motivações e os objetivos do projeto, com acesso ao repositório no GitHub.
- **Cobre:** sem RF formal — página institucional/de contexto, sem lógica de negócio.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - Rota `/sobre` nova + item correspondente na sidebar.
  - **Sem handoff no bundle** — decisão do usuário (2026-08-04): implementar **versão provisória** (regra de ausência do `10-design-system.md`), marcada com `// TODO(design): aguardando handoff — Sobre o projeto`, reaproveitando o padrão visual já estabelecido da página LGPD (faixa de cabeçalho com kicker + título, conteúdo em coluna, `.blueprint` para destaques) — nada inventado fora do vocabulário Industry que já existe no código.
  - Conteúdo em markdown canônico, mesmo padrão de `src/legal/*.md` renderizado por `LegalDocumentPage` — prosa fora do JSX, editável sem tocar em componente. Texto derivado de `01-descricao.md` (problema, usuário-alvo, motivação, objetivos).
  - Link para `https://github.com/viniciussartini/lumitrack` com o logo do GitHub, `target="_blank"` + `rel="noopener noreferrer"` + `aria-label`.
  - **Ícone do GitHub:** `lucide-react` (1.28) **não tem** ícone de marca — foram removidos da biblioteca. O logo é um SVG inline local, mesmo padrão que `iot-simulator/ui/src/components/ui/icons.tsx` já adotou na Fase 5. O mesmo componente é reaproveitado pelos itens da Fase 7 (Landing e painéis de autenticação) — construir aqui como compartilhável, não local desta página.
- **Depende de:** Sidebar conforme o handoff (o item de nav vem de lá).
- **Risco/observações:** baixo tecnicamente (página estática, sem estado nem API), mas é o **único item do roadmap sem handoff de design** — a versão provisória fica devendo até um export do Claude Design cobrir a tela, e a `auditoria-qualidade` vai reportar o `TODO(design)` até lá. Isso é intencional, não esquecimento.

**Fechamento (2026-08-04):** entregue nas 3 sub-issues planejadas (#135 Sidebar, #136 Header, #137 Sobre o projeto), épico #132, branch `feat/132-shell-app-autenticado` (renomeada no meio do trabalho — a implementação de #135/#136 começou por engano em `feat/135-sidebar-industry`, nomeada pra uma sub-issue em vez do épico; a branch certa foi criada, os commits migrados, e a antiga apagada local e remotamente antes de #137). Um commit de correção adicional (`4a31945`) fecha a fase, fora das 3 sub-issues originais. Nenhuma redução de escopo — um achado durante #136 **expandiu** o escopo pontualmente, com aprovação do usuário:

- **Achado que expandiu o escopo (#136):** o handoff usa `<h1>` para o título do Header, mas 5 páginas (`DashboardPage`, `PropertiesPage`, `DistributorsPage`, `AlertsPage`, `SecurityPage`) já renderizavam seu próprio kicker+`<h1>` local com o **mesmo texto** — resíduo de antes do Header ganhar título contextual (`PropertiesPage.tsx` chegou a comentar isso no código: "AppShell ainda não tem um slot de título compartilhado"). Dois `<h1>` idênticos na mesma tela quebrava `getByRole("heading", {level:1})` em vários E2E (`distributors.spec.ts`, `properties.spec.ts`, `alerts.spec.ts`) e duplicava a heading landmark para leitor de tela. Perguntado ao usuário durante a execução: removidos os kicker+h1 redundantes das 5 páginas — o Header passou a ser a única fonte do título. `ReportsPage.tsx` e `PlaceholderPage.tsx` (usado só por `SimulationPage`) tinham o mesmo problema com h1 pré-Industry — removido também, resto das duas páginas **intocado** (nenhuma tem handoff Industry ainda, fora do escopo desta fase).
- **Adaptação registrada em #137 (não seguiu a issue ao pé da letra):** a issue sugeria reaproveitar "o padrão visual da página LGPD" (kicker+título local) para "Sobre o projeto". Como `/sobre` fica **dentro** do `AppShell` — o Header já mostra o título contextual dela —, reproduzir um kicker+h1 local reabriria o mesmo bug do achado acima. A página LGPD precisa do próprio cabeçalho porque fica **fora** do `AppShell` (sem chrome compartilhado); não é o caso aqui.
- **Reaproveitamento em vez de duplicação (#137):** `LegalDocumentPage.tsx` tinha ~40 linhas de mapeamento markdown→Industry e a função `slugify` só para si — promovidos para módulos compartilhados (`lib/markdown/industryMarkdownComponents.tsx`, `lib/slugify.ts`) quando `AboutPage` virou o 2º consumidor real, mesmo critério de promoção já usado em `getDisplayInfo`/`useLiveMeterReading`.
- **Bug achado pelo usuário testando manualmente, pós-#136:** o ícone de alertas do Header (`WarningBadge`) sumia inteiro quando não havia alerta disparando — o componente preservou por engano o `return null` da versão antiga (Fase 5) ao virar `.lt-iconbtn`; no handoff o ícone é chrome persistente (como o sino de notificações), só o contador é condicional. Corrigido em commit separado, incluindo o E2E que documentava o comportamento antigo como intencional.
- **Estado final:** nenhum token pré-Industry restante em `Sidebar.tsx`/`Header.tsx`/`AppShell.tsx`; `UserMenu`/`ThemeToggle` vivem só no rodapé da Sidebar; Sidebar com os 7 itens do handoff + Segurança, logout preservado; título contextual de fonte única (`config/pageTitles.ts`); drawer mobile intacto; `npm run build`/`lint`/`test` do frontend limpos (67/67 arquivos · 583/583 testes); `.agents/log/CHANGELOG.md` com uma entrada por sub-issue fechada mais o fix.

## Fase 7 — Consistência das telas públicas

> Escopo: quatro ajustes independentes e pequenos nas telas que um visitante não autenticado vê (autenticação, Landing, LGPD). Nenhum deles muda comportamento de negócio; são consistência visual, crédito de autoria e navegação.
>
> **Divergências do handoff assumidas nesta fase** (decisões do usuário, 2026-08-04 — o design não é "corrigido silenciosamente", a divergência fica registrada aqui e no changelog): (1) o logo do GitHub não existe em nenhum `.dc.html` do bundle; (2) o handoff LGPD tem um link "← Voltar ao site" que sai por decisão explícita. O botão "Entrar" da nav do handoff LGPD segue **fora de escopo** — nunca foi implementado e não foi pedido.

### Painel de marca com largura fixa nas telas de autenticação

- **Comportamento:** usuário navegando entre Login → Registro → Esqueci minha senha → Redefinir senha não vê o painel escuro da esquerda mudar de largura entre uma tela e outra.
- **Cobre:** RF01, RF02, RF05 (consistência visual do fluxo; nenhum comportamento novo).
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:** `LoginPage` usa hoje `lg:grid-cols-[1.05fr_1fr]` enquanto `RegisterPage`, `ForgotPasswordPage` e `ResetPasswordPage` usam `.95fr_1fr` — daí o "pulo" visual na troca de tela. A largura passa a ser **uma só**, definida em um lugar só (dentro do próprio `BrandPanel` ou numa constante de layout que as 4 páginas consomem), nunca repetida como classe em cada página; conferir antes nos 3 `.dc.html` de autenticação qual largura o handoff especifica e adotá-la se as três concordarem — se o próprio handoff divergir entre telas, vence a largura fixa (decisão do usuário) e a divergência é registrada.
- **Depende de:** —
- **Risco/observações:** baixo — mudança de uma medida em 4 arquivos. O valor real do item não é a largura em si, é eliminar a duplicação que permitiu a divergência aparecer.

### Bloco de potência ao vivo do Login com mock variável

- **Comportamento:** o card "potência agora" no painel de marca do Login anima os números como já acontece na Landing, em vez de exibir um valor congelado.
- **Cobre:** sem RF — elemento ilustrativo (não há sessão nem medidor nesta tela; o número é mock, não dado real).
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:** o `useLiveTicker` (hoje declarado dentro de `LandingPage.tsx`) é extraído para um módulo compartilhado e consumido pelas duas telas — o random-walk não pode ser duplicado; o `extra` do `BrandPanel` no `LoginPage` passa a consumi-lo; permanece explícito no código (comentário) que o número é ilustrativo e não vem de medidor, para ninguém confundir com dado real numa tela pré-autenticação.
- **Depende de:** —
- **Risco/observações:** baixo. Ponto de atenção de acessibilidade: número em movimento contínuo numa tela de formulário — avaliar na execução se vale respeitar `prefers-reduced-motion` (a Landing tem o mesmo efeito e hoje não respeita; se for adotado, adotar nas duas para não divergirem).

### Logo do GitHub na Landing e nos painéis de autenticação

- **Comportamento:** visitante chega ao repositório do projeto a partir da Landing e das telas de autenticação.
- **Cobre:** sem RF — atribuição/transparência do projeto.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - **Landing:** logo do GitHub logo abaixo da linha "Monitoramento de energia elétrica para pessoas físicas e jurídicas do Brasil." (rodapé, `LandingPage.tsx` ~linha 588).
  - **Login, Registro e Recuperação de senha:** o rodapé do `BrandPanel` passa a ter três posições — © à esquerda, o crédito "Logo desenhada por Magnific" **centralizado**, e o logo do GitHub à direita. Hoje são dois blocos com `justify-between`.
  - Todos os links: `target="_blank"`, `rel="noopener noreferrer"` e `aria-label` descritivo (ícone sem texto precisa de nome acessível).
  - Reaproveita o componente de ícone do GitHub criado na Fase 6 ("Sobre o projeto") — um SVG inline compartilhado, não três cópias.
- **Depende de:** o componente de ícone do GitHub da Fase 6 (se a Fase 7 começar antes, criá-lo aqui e reaproveitar lá — a dependência é do artefato, não da ordem).
- **Risco/observações:** baixo. Único cuidado é o rodapé de 3 colunas do `BrandPanel` não quebrar em larguras intermediárias — o painel já é `hidden lg:flex`, então o intervalo a verificar é estreito.

### Páginas LGPD — logo no cabeçalho e remoção do "Voltar ao cadastro"

- **Comportamento:** usuário que abre a Política de Privacidade ou os Termos de Uso (sempre em aba nova) vê o logo real do LumiTrack no topo e não encontra mais um link de voltar que não leva a lugar nenhum.
- **Cobre:** RF01 (consentimento no cadastro), `09-conformidade-legal.md`.
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:**
  - `LegalDocumentPage.tsx` troca o ícone genérico `Zap` em quadro pelo logo real (`/lumitrack-logo.svg`) + wordmark "Lumi/Track" com gradiente — exatamente o que o handoff `LumiTrack LGPD.dc.html` especifica na nav (linhas 36–40) e o que `BrandPanel.tsx` já implementa.
  - Link "← Voltar ao cadastro" **removido**: as páginas já abrem em aba nova a partir do Registro (`target="_blank"`, confirmado em `RegisterPage.tsx`), então o botão de volta não tem para onde voltar — fechar a aba é a ação natural.
  - Os links para `/privacidade` e `/termos` no rodapé da **Landing** passam a abrir em aba nova também, para o comportamento não depender da origem (hoje só o Registro abre em aba nova).
  - As abas Política de Privacidade / Termos de Uso continuam navegando entre si; `PrivacyPolicyPage.test.tsx` e `TermsOfUsePage.test.tsx` verdes — ajustar qualquer asserção que dependa do link removido.
- **Depende de:** —
- **Risco/observações:** baixo — telas estáticas, sem estado. Verificar se algum E2E navega para as páginas legais pelo link de volta antes de removê-lo.

**Fechamento (2026-08-04):** entregue nos 4 itens planejados (#138 largura fixa do painel, #139 potência ao vivo do Login, #140 logo do GitHub, #141 páginas LGPD), épico #133, branch `feat/133-consistencia-telas-publicas`. Nenhuma redução de escopo; um achado durante #141 ajustou a implementação sugerida pela issue sem mudar o comportamento entregue:

- **Handoff também diverge em #138:** conferido nos 3 `.dc.html` de autenticação — `LumiTrack Login.dc.html` usa `minmax(0,1.05fr)`, enquanto `LumiTrack Registro.dc.html` e `LumiTrack Recuperar Senha.dc.html` usam `minmax(0,.95fr)`. Como o próprio handoff não concorda entre as 3 telas, aplicada a decisão do usuário: padronizar em `.95fr` (maioria do handoff — 2 de 3 — e do código já existente — 3 de 4 arquivos). `AUTH_LAYOUT_GRID_CLASS` exportado de `BrandPanel.tsx` e consumido pelas 4 páginas, eliminando a duplicação que permitiu a divergência aparecer.
- **Reaproveitamento em vez de duplicação em #139:** `useLiveTicker` — antes só dentro de `LandingPage.tsx` — extraído para `hooks/useLiveTicker.ts` (mesmo padrão de `useLiveMeterReading.ts`/`usePowerHistory.ts`) quando o Login virou o 2º consumidor real. `prefers-reduced-motion` avaliado e **não adotado** nesta fase — a Landing já tem o mesmo efeito hoje sem respeitar a preferência, e mudar isso é uma melhoria de acessibilidade maior que o escopo do item; registrado para não se perder, sem virar item de `07-decisoes-em-aberto.md` por ser de baixo risco/escopo pontual.
- **Reaproveitamento em vez de duplicação em #140:** `GITHUB_REPO_URL` — antes uma constante local em `AboutPage.tsx` — promovido para `GitHubIcon.tsx` (mesmo módulo do ícone, já que os dois sempre andam juntos) quando a Landing e o `BrandPanel` viraram o 2º e 3º consumidores reais. Rodapé do `BrandPanel` migrado de `flex justify-between` (2 blocos) para `grid grid-cols-[1fr_auto_1fr]` para centralização real do crédito Magnific — um `justify-between` de 3 itens centraliza por espaçamento, não por posição.
- **Achado que ajustou a implementação sugerida em #141, sem mudar o comportamento entregue:** a issue sugeria reaproveitar `LumiTrackWordmark` "tal como está" no cabeçalho das páginas legais. O componente é estilizado só para fundo escuro (`--color-accent-900` do `BrandPanel`/Sidebar — texto claro, `brightness-125` na imagem); aplicado sem alteração numa página de fundo claro, o texto "Lumi" ficaria quase invisível. Adicionado `variant?: "dark" | "light"` ao `LumiTrackWordmark` (mesmo padrão de extensão já usado em `UserMenu`, `variant="header"|"sidebar"`, Fase 6) — o `"light"` replica o gradiente que a nav do handoff LGPD especifica, já usado em `LandingNav`.
- **Estado final:** painel de marca com largura única nas 4 telas de autenticação; card "Ao vivo" do Login animado como a Landing; logo do GitHub acessível na Landing e nos 3 painéis de autenticação; páginas LGPD com logo real e sem link de volta órfão; `npm run build`/`lint`/`test` do frontend limpos (70/70 arquivos · 599/599 testes); `.agents/log/CHANGELOG.md` com uma entrada por sub-issue fechada.

## Fase 8 — Bandeira tarifária a partir da fonte oficial

> **Situação atual:** a bandeira vigente é um registro singleton no banco (`TariffFlagConfig`, id fixo = 1) com `currentFlag` e os quatro acréscimos em R$/100 kWh (`greenPer100Kwh`, `yellowPer100Kwh`, `redP1Per100Kwh`, `redP2Per100Kwh`), lido por `GET /api/tariff-flag` (autenticado) e atualizado **manualmente** por `PUT /api/tariff-flag` (`requireRole("ADMIN")`). Como a bandeira muda mensalmente por decisão da ANEEL, isso é um dado externo mantido à mão — o valor de negócio do item é remover essa intervenção manual, e o risco é passar a depender de um terceiro no caminho do cálculo de custo (RF13).

### Spike — viabilidade da fonte oficial (investigação + ADR)

- **Comportamento:** nenhum comportamento de usuário — investigação. A entrega é uma decisão registrada: se e como o LumiTrack passa a obter a bandeira vigente de uma fonte oficial.
- **Cobre:** RF08 (bandeira tarifária vigente — hoje atendido por atualização manual).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - Levantar os candidatos reais de fonte (Portal Brasileiro de Dados Abertos / dados abertos da ANEEL, publicação institucional da ANEEL, dados publicados pelas distribuidoras) e avaliar cada um contra: existência de endpoint estável e documentado; formato e cadência de atualização (a bandeira é mensal — a fonte precisa refletir a mudança em tempo útil); licença e termos de uso dos dados; necessidade de credencial/cadastro; e se a fonte entrega **as 4 modalidades com o valor por 100 kWh**, que é exatamente a forma como o `TariffFlagConfig` já modela o dado (se entregar só a bandeira vigente sem os valores, a integração cobre metade do problema — isso muda o escopo do item seguinte).
  - ADR em `.agents/docs/adr/` registrando a decisão, **inclusive se for negativa** — "não viável, permanece o `PUT` manual do ADMIN" é uma decisão válida e vale ser registrada com o porquê, para não ser reinvestigada daqui a seis meses.
  - **Nenhum código de produção alterado neste item.**
- **Depende de:** —
- **Risco/observações:** médio — o resultado pode ser "não viável", e é justamente por isso que a investigação vem separada e antes da integração (regra de risco/incerteza primeiro do kit). Cuidado explícito: não confundir a bandeira tarifária (ANEEL, nacional, mensal) com as tarifas TUSD/TE por distribuidora, que já são tratadas em outro lugar do domínio.

### Sincronização automática da bandeira vigente (condicional ao spike)

- **Comportamento:** a bandeira exibida no Painel e usada no cálculo de custo reflete a fonte oficial sem ninguém precisar atualizar manualmente.
- **Cobre:** RF08, e protege a precisão de RF13 (custo).
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:**
  - **Só é executado se o spike concluir pela viabilidade** — se o ADR for negativo, este item é cancelado com a justificativa registrada, não fica pendurado no roadmap.
  - Cliente HTTP da fonte oficial isolado num adapter de infraestrutura; o domínio não importa detalhe de integração (`06-code-quality-standards.md`, direção de dependência).
  - Sincronização com timeout e retry, e **falha fechada**: indisponibilidade ou resposta inesperada da fonte **mantém o último valor conhecido** e registra o erro — nunca zera, nunca adivinha, nunca deixa o cálculo de custo do usuário sem bandeira. Resposta da fonte validada com Zod na borda, como todo input externo.
  - Registro de auditoria de cada troca de bandeira (valor anterior, novo, origem manual ou automática, quando) — hoje só existe o caminho manual, protegido por `requireRole("ADMIN")`.
  - `PUT /api/tariff-flag` preservado como override manual/fallback — a automação não pode ser o único caminho para corrigir um valor errado.
  - Testes com a resposta da fonte mockada, cobrindo explicitamente o caminho de indisponibilidade e o de payload inválido (não só o happy path).
- **Depende de:** Spike — viabilidade da fonte oficial.
- **Risco/observações:** médio-alto — seria a **primeira dependência externa de terceiro em runtime no backend**. Entra na superfície de risco de integração externa do `05-security-standards.md` (validar tudo que vem de fora, falhar fechado) e cria um ponto de falha novo num caminho que hoje é 100% interno e determinístico. O modo de falha a evitar é o silencioso: bandeira desatualizada sem ninguém perceber é pior que sincronização quebrada com erro visível.

**Fechamento (2026-08-05):** entregue nas 2 sub-issues planejadas (#142 spike + ADR, #143 sincronização automática), épico #134, branch `docs/134-bandeira-tarifaria-oficial`. O spike concluiu por **viabilidade** (`ADR-0007`), então #143 seguiu como planejado — não foi cancelada. Nenhuma redução de escopo; a fase absorveu descobertas que refinaram a implementação e uma expansão de escopo pedida pelo usuário depois de #143 fechada:

- **Fonte real identificada e verificada ponta a ponta:** Portal de Dados Abertos da própria ANEEL (`dadosabertos.aneel.gov.br`, dataset "Bandeiras Tarifárias", API DataStore CKAN pública, sem credencial) — não o portal genérico `dados.gov.br`, que não tem esse dataset. O adapter foi testado contra a API real (não só mockada) durante a implementação e bateu exatamente com os valores já semeados em `seed.ts`.
- **Achado que refinou #143 em relação ao spike:** nenhum dos 2 recursos do dataset sozinho cobre "as 4 modalidades com valor por 100 kWh" — precisou combinar "Acionamento" (mensal, dá a bandeira ativa) com "Adicional" (por Resolução Homologatória, dá os 3 valores não-verde); Verde é sempre 0. Unidade da fonte é R$/MWh, não R$/100kWh (conversão ÷10).
- **Decisão de design registrada em #143:** o histórico de troca de bandeira (`TariffFlagHistory`, tabela nova) não reaproveita o `AuditLog` de segurança/LGPD existente — aquela tabela tem uma regra documentada explícita de nunca guardar o valor de um campo alterado (pensada para PII), e o critério de aceite de #143 pedia exatamente "valor anterior, novo". Achado durante a implementação: o `PUT` manual nunca tinha rastro nenhum até então — corrigido junto, não só a sincronização automática.
- **Expansão de escopo pedida pelo usuário, fora das 2 sub-issues originais:** depois de #143 fechada, a bandeira vigente real passou a ser exibida também na Landing e no Login (antes um mock fixo "Verde"). Isso exigiu tornar `GET /api/tariff-flag` público — decisão perguntada ao usuário antes de implementar (nenhuma rota do backend era pública até então) — e uma variante de cores para o fundo escuro do painel de marca do Login (mesmo tipo de achado do `LumiTrackWordmark` na Fase 7: tokens de cor do Painel não serviam para fundo escuro).
- **Estado final:** `TariffFlagConfig` sincronizado automaticamente a cada 24h a partir da ANEEL, com falha fechada (mantém último valor conhecido) e `PUT` manual preservado como override; histórico de toda troca (manual ou automática) registrado; bandeira real visível também em Landing/Login; `npm run build`/`lint`/`test` limpos nos dois pacotes (frontend 70/70 arquivos · 605/605 testes; backend 123/123 arquivos · 1453/1453 testes); `.agents/log/CHANGELOG.md` com uma entrada por sub-issue/expansão.

## Fase 9 — Migração ethernet-ip v1→v2 no backend (dívida técnica)

> Origem: achado durante triagem dos PRs abertos do dependabot (2026-08-04). O PR #51 (bump `ethernet-ip` 1.2.5→2.0.0 em `backend/`) **não foi mesclado** — passa no CI, mas quebraria em runtime. Detalhe abaixo é a base para as issues da fase (via skill `criar-issues`).

### Migração da integração EtherNet/IP para a API v2

- **Comportamento:** nenhum RF novo — dívida técnica/manutenção. A ingestão de leituras via EtherNet/IP (RF09, RF10) continua funcionando de ponta a ponta, agora sobre a lib `ethernet-ip` atualizada (2.0.0), sem regressão observável pelo usuário final.
- **Cobre:** mantém RF09 (protocolo de conexão do Medidor) e RF10 (ingestão de amostras) funcionando para o protocolo EtherNet/IP especificamente.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - `backend/src/modules/iot/iot-worker/protocols/ModbusTcpConnection.ts` (linhas ~260–305) reescrito para a API v2 (`PLC` em vez de `Controller`; `plc.connect(host, { slot })`; `plc.read`/`plc.write` em vez de `readTag`/`writeTag`; `plc.destroy()` ou equivalente da v2).
  - `backend/src/types/ethernet-ip.d.ts` removido (a v2 tem tipos nativos, o pacote de declaração manual fica obsoleto) — build deve continuar sem erro usando os tipos publicados pela própria lib.
  - Teste novo que exercita o `import("ethernet-ip")` **real** (não mockado) o suficiente para pegar um `TypeError` de API incompatível — a lacuna que deixou o CI verde no PR #51 apesar da quebra em runtime; decidir no design da issue se isso é um teste de integração leve (ex.: instanciar `PLC`/chamar métodos contra um mock de socket) ou um smoke test dedicado.
  - `npm audit`/`backend-audit` sem a entrada de `ethernet-ip` desatualizado.
  - Só depois de tudo acima verde: mesclar o bump de versão (pode reabrir o #51 já resolvido, ou o dependabot reabre um PR novo apontando pra mesma versão).
- **Depende de:** —
- **Risco/observações:** médio-alto — reescrita de API completa (não é find-and-replace), em código que fala com hardware industrial real (PLC via EtherNet/IP); sem cobertura de teste de hardware real no CI hoje, o risco de regressão silenciosa é o mesmo padrão que permitiu o CI verde mentiroso no PR original — mitigar com o teste de import real acima antes de considerar a fase concluída.

**Fechamento (2026-08-05):** entregue na única issue planejada (#127), sem épico (item isolado, um épico contendo uma única sub-issue não agregaria nada — decisão já registrada no replanejamento de 2026-08-04), branch `chore/127-migracao-ethernet-ip-v2`. Todos os critérios de aceite atendidos sem redução de escopo:

- **API real verificada, não migrada às cegas pelo changelog do PR:** o pacote `ethernet-ip@2.0.0` foi instalado num diretório à parte e os `.d.ts` nativos publicados foram lidos diretamente — a v2 ganhou tipos TypeScript nativos, então a superfície documentada abaixo é a real, não inferida.
- **Causa raiz do CI verde mentiroso do PR #51 corrigida na origem:** `EthernetIpConnection` usava `import()` dinâmico, então o TypeScript nunca via a divergência entre a declaração de módulo manual (`ethernet-ip.d.ts`, ainda descrevendo a API v1 — `Controller`/`readTag`) e o pacote real. A declaração manual foi removida (a v2 tem tipos nativos) e a classe reescrita para `PLC`/`connect(host, {slot})`/`read`/`disconnect` assíncrono, agora tipada de verdade em vez de `unknown` + cast.
- **Lacuna de teste fechada:** não havia nenhum teste em `protocols/` até então. O teste novo (`ModbusTcpConnection.test.ts`) exercita o `import("ethernet-ip")` **real**, não mockado — conecta contra a porta fixa da lib (`44818`) sem nada escutando e afirma que o erro recebido é uma recusa de conexão, não um `TypeError` de API incompatível. É exatamente a classe de regressão que passou pelo CI no PR #51 apesar de quebrar em runtime.
- **Decisão de escopo registrada:** avaliado usar `MockTransport` (disponível na v2 para injeção de dependência) em vez de conectar contra uma porta fechada; descartado por exigir reconstruir bytes de protocolo CIP reais sem ganho de cobertura adicional para o que a issue pedia.
- **PR #51 (dependabot) superado, não mesclado diretamente:** o bump de versão que ele propunha já está incluído nesta branch (junto com a migração de código); a descrição do PR desta issue usa `closes #51` para fechá-lo automaticamente no merge, em vez de mesclá-lo à parte.
- **Estado final:** `EthernetIpConnection` sobre `ethernet-ip` 2.0.0, sem regressão observável na ingestão via EtherNet/IP (RF09, RF10); `npm run build`/`lint`/`test` do backend limpos (125/125 arquivos · 1457/1457 testes, suíte completa); `npm audit --omit=dev` sem vulnerabilidades. `npx dependency-cruiser src` não pôde rodar — sem config no repo, gap pré-existente, não introduzido por esta fase.

Com a Fase 9 concluída, o escopo original do roadmap (migração Industry + telas do handoff + dívida técnica pontual) fechou. As Fases 10–18 vêm das quatro auditorias de 2026-08-05.

---

## Remediação das auditorias (Fases 10–18)

> **Origem:** os quatro laudos de 2026-08-05 em `.agents/docs/` — `2026-08-05-seguranca-audit.md` (22 achados), `2026-08-05-conformidade-audit.md` (19), `2026-08-05-qualidade-audit.md` (38) e `2026-08-05-desempenho-audit.md` (26). **105 achados brutos, ~95 distintos** após deduplicação: as auditorias se sobrepõem em 10 pontos, sempre pelo mesmo código visto de ângulos diferentes.
>
> **Nenhuma destas fases entrega RF novo.** É endurecimento do que já existe. Por isso a regra de fatiamento vertical do kit cede aqui — como já cedeu na Fundação da Fase 1: um achado de segurança não tem "comportamento de usuário" para atravessar banco→API→UI. O critério de agrupamento passa a ser **o gate que o item destrava** (deploy público, operar com titular real, impedir regressão) em vez da fatia de produto.
>
> **Verificação por amostragem antes de planejar** (laudo de subagente não vira fase sem conferência): `split("")` confirmado em `ModbusTcpConnection.ts:626` contra `split("\n")` na `:525`; zero ocorrências de `redact` em `backend/src`; e nenhum `@@index` para `Property.userId`, `Area.propertyId`, `Device.areaId` ou `Alert.userId` no `schema.prisma`. Os três conferem.

## Sobreposição entre as auditorias (deduplicação aplicada)

Cada linha abaixo é **um item de trabalho**, não quatro — auditorias diferentes chegaram ao mesmo código:

| Item | Segurança | Conformidade | Qualidade | Desempenho |
|---|---|---|---|---|
| pino sem `redact` + PII no log | CRÍTICA + MÉDIA | ALTO | — | — |
| `Rs485Connection` com `split("")` | — | — | Q-01 (Alto) | A-05 (Alto) |
| `Meter.extra.password` em claro | MÉDIA | MÉDIO | — | — |
| `iot-simulator` fora do CI/Dependabot | MÉDIA | — | Q-03 (Alto) | — |
| `dependency-cruiser` ausente | BAIXA | — | Q-02 (Alto) | — |
| Dependência morta `profibus` | — | — | Q-24 (Médio) | B-05 (Baixo) |
| Retenção de `MeterReading` | — | ALTO | — | M-03 (Médio) |
| Credenciais demo no bundle | MÉDIA | BAIXO | — | — |
| Export DSAR incompleto / sem limite | — | ALTO | — | M-12 (Médio) |
| Drift de documentação viva | — | BAIXO | Q-21/22/23/35 | — |

### Sobreposição adicional — laudos de 2026-08-22 (pós-deploy)

Segunda rodada, feita **depois** do go-live da Fase 13.5 — por isso encontra uma classe de achado que a rodada de 2026-08-05 não podia prever: gates que a ADR-0008/ADR-0010 condicionavam ao deploy e que não fecharam de fato. Deram origem à Fase 13.6 (urgente) e, por decisão do usuário no mesmo replanejamento, à Fase 13.7 (separação de ambientes).

| Item | Segurança | Conformidade | Qualidade | Desempenho |
|---|---|---|---|---|
| Keep-alive (ADR-0011) mantém a demo 24/7, sem retenção de `meter_readings` | — | Alto (IP de visitante retido 730d) | Q-29 (drift: ADR-0011 não indexada) | A-04 (Alto) |
| Contas demo sem trava em escrita de domínio | — | **Crítico** | — | — |
| Canal do titular / aviso de privacidade autocontraditório | — | **Crítico** ×2 | — | — |
| Usuário de runtime do banco = superusuário/migrador | Alto | — | — | — |
| Backup sem cifra, sem restauração testada | Alto | — | — | — |
| `ModbusTcpConnection.ts` — 7 protocolos, 1 arquivo | — | — | Q-07 (Alto) | (contexto de M-05/M-06) |
| MQTT `reconnectPeriod: 0` | — | — | — | M-13 (Novo) |
| Travas de complexidade desligadas / `eslint-plugin-jsdoc` nunca instalado | — | — | Q-04, Q-06 (Alto) | — |
| Comentário de rastreabilidade sistêmico (~310 ocorrências) | — | — | Q-01 (Alto) | — |
| Compressão HTTP ausente | — | — | — | A-05 (Novo) |
| DEMO_PASSWORD no código-fonte | Média | Baixo | — | — |

> **Atualização de 2026-08-23 — a primeira linha encolheu.** A **ADR-0013** removeu os dois mecanismos de keep-alive: o ambiente deixou de ser demo pública (ADR-0012) e passou a hibernar por desenho, então não processa mais requisição 24/7 sem uso real. Isso reduz materialmente o achado de conformidade (registro de acesso acumulado o tempo todo) e o de desempenho A-04, e tira a data de validade da pressão sobre o limite de 0,5 GB do Neon. **Não fecha o item** — a política de retenção de `meter_readings` passa a ser escopo da **Fase 15** (desempenho/armazenamento) / issue #236, reclassificada pela ADR-0014 (deixou de ser conformidade — sem titular real, não há prazo LGPD a cumprir) — e o drift Q-29 (ADR-0011 não indexada) foi corrigido junto, com a `0011`, a `0012` e a `0013` agora presentes nos quatro índices de ADR. As demais linhas da tabela permanecem como o laudo as registrou.

## Fase 10 — Bloqueadores de segurança

> **Gate que esta fase destrava:** deploy público. Os cinco itens são o bloco "P0 — bloqueio antes de qualquer deploy público" do laudo de segurança, na íntegra. Todos são backend, todos exigem teste que **falhe se o controle for removido** (DoD do `05-security-standards.md`).
>
> Postura geral registrada pelo laudo, para calibrar: o backend está **acima da média** — autorização por posse consistente e testada (62 asserções de 403 em 12 suítes), Prisma 100% parametrizado, AES-256-GCM com três chaves compartimentadas, CSRF double-submit, rotação de refresh com detecção de reuso. Os achados se concentram em observabilidade e no ciclo de vida da sessão, não na base.

### Redação de dado sensível no log estruturado

- **Comportamento:** nenhuma linha de log da aplicação contém token de sessão, refresh token, Bearer, senha ou e-mail em texto claro — em nenhum ambiente.
- **Cobre:** OWASP A09; LGPD Art. 6º III/VII e Art. 46; princípio inegociável "PII nunca em log" do `CLAUDE.md`.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - `redact` configurado no pino (`shared/logger/logger.ts`) e/ou serializers no `pino-http` (`app.ts:109-117`) cobrindo no mínimo: `req.headers.cookie`, `req.headers.authorization`, `res.headers["set-cookie"]`, `req.headers["x-csrf-token"]`, `req.headers["x-refresh-csrf-token"]`, `audit.metadata.attemptedEmail`, `*.password`, `*.newPassword`, `*.token`, `*.mfaToken`, `*.secret`, `*.cpf`, `*.cnpj` — com `censor: "[REDACTED]"`.
  - `AuditService.record` (`shared/audit/audit.service.ts:14`) deixa de espelhar a entrada inteira no log de aplicação — loga só resumo não-identificante (`action`, `outcome`, `resourceType`, `userId`); `metadata`/`ipAddress`/`userAgent` continuam **só** na tabela `audit_logs`, onde são legítimos.
  - `attemptedEmail` deixa de ser gravado em claro: substituído pelo blind index HMAC que já existe (`shared/crypto/blindIndex.ts`), preservando a correlação de tentativas contra o mesmo alvo sem reter e-mail de quem **não é titular** (hoje retido por 730 dias sem base legal).
  - **Teste que falha se o controle for removido:** requisição autenticada com o stream do pino capturado, assertando que o valor do cookie de sessão **não** aparece na saída.
- **Depende de:** —
- **Risco/observações:** baixo tecnicamente, mas é o único achado **Crítico** de segurança e simultaneamente **Alto** de conformidade — a única aparição dupla nesse nível. A gravidade não está na dificuldade: está em que hoje qualquer pessoa com acesso ao log assume qualquer sessão, e o plano do `RUNBOOK_INCIDENTES.md` § 1.1 é justamente exportar esse log para um agregador de terceiro. Fazer **antes** de decidir observabilidade, não depois.

### Allowlist de destino nas conexões de saída do medidor (SSRF)

- **Comportamento:** um medidor só pode ser criado ou atualizado apontando para um destino permitido; endereços internos são recusados na validação, antes de qualquer socket abrir.
- **Cobre:** OWASP A01 (SSRF). Protege RF09/RF10 sem alterar o comportamento legítimo.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Validador compartilhado (ex.: `shared/security/outboundHost.ts`) aplicado no `meter.service` **antes de persistir** — não no adaptador, para que a recusa seja um 422 explicável e não uma conexão que falha em silêncio.
  - **Negar por padrão:** loopback, link-local (`169.254.0.0/16` — metadata de cloud — e `fe80::/10`), RFC1918/ULA e multicast, com resolução do hostname (não só checagem textual, senão um DNS que resolve para `127.0.0.1` passa).
  - Allowlist configurável por env (`IOT_ALLOWED_HOSTS`, hosts e/ou CIDRs) para o caso legítimo de medidor em rede local — que é o caso de uso normal do produto e **não pode ser quebrado** por esta correção.
  - Faixa de portas restrita.
  - Teste que falhe se a allowlist for removida, cobrindo `POST /api/meters` **e** `PUT /api/meters/:id` (o `restart` em `meter.controller.ts:94` é o segundo caminho, hoje igualmente aberto).
- **Depende de:** —
- **Risco/observações:** médio — é o item de maior risco de **regressão funcional** da fase: apertar demais quebra o uso legítimo (medidor em `192.168.x.x` na casa do usuário é o caso normal, não a exceção). A allowlist por env existe exatamente para isso. Decidir o default com cuidado e documentar no `.env.example`.

### Hash do token de redefinição de senha

- **Comportamento:** nenhuma mudança observável pelo usuário — o link de reset continua funcionando; o que muda é que um dump do banco deixa de entregar tomada de conta.
- **Cobre:** OWASP A04.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** `hashToken(resetToken)` aplicado na escrita (`createPasswordReset`) e na leitura (`findPasswordReset`), com o valor puro saindo **apenas** no e-mail — exatamente o padrão que `AuthToken` e `RefreshToken` já usam (`auth.service.ts:386-391`, `:406-413`); migração invalida os resets pendentes; teste cobrindo o fluxo completo (pedir reset → usar o token do e-mail → senha trocada) e verificando que a coluna do banco **não** contém o valor enviado.
- **Depende de:** —
- **Risco/observações:** baixo — o padrão já existe no mesmo arquivo, é aplicá-lo à terceira tabela que ficou de fora. A inconsistência interna é o que torna o achado indefensável: o código já documenta *"em caso de vazamento do dump do banco, o hash não permite reconstruir um token de sessão válido"* — e não fez isso justamente no token de recuperação de conta.

### Revogação de sessões e refresh tokens na redefinição de senha

- **Comportamento:** ao concluir "esqueci minha senha", todas as sessões anteriores do usuário deixam de funcionar — em todos os canais e dispositivos.
- **Cobre:** OWASP A07.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** `resetPassword` (`auth.service.ts:250-282`) revoga todos os `AuthToken` e `RefreshToken` do usuário na **mesma transação** da troca de senha (`revokeAllRefreshTokensForUser` já existe em `auth.repository.ts:258-263`); teste de integração: logar no canal MOBILE, fazer o reset, assertar **401** no Bearer antigo.
- **Depende de:** —
- **Risco/observações:** baixo em esforço, alto em consequência. O cenário-alvo do "esqueci minha senha" é recuperar uma conta comprometida — e hoje o atacante sobrevive ao reset com Bearer válido por até **90 dias** (`MOBILE_TOKEN_EXPIRES_IN`). A correção é de poucas linhas; o valor é desproporcional ao tamanho.

### Step-up na re-inscrição de MFA e purga dos backup codes antigos

- **Comportamento:** trocar o segundo fator de uma conta que já tem MFA passa a exigir prova do fator vigente — uma sessão sozinha não basta.
- **Cobre:** OWASP A07.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - Em `verifyMfaSetup` (`auth.service.ts:152-177`): se `user.mfaEnabled === true`, exigir senha atual **e** código válido do fator vigente (reaproveitar `verifyMfaCode`), ou recusar e obrigar o caminho `disable` → `setup`.
  - `createBackupCodes` apaga os `MfaBackupCode` anteriores antes de criar o novo lote — hoje usa `createMany` sem limpeza (`auth.repository.ts:177-181`), então os códigos da configuração antiga **continuam válidos** depois da reinscrição.
  - Teste que falhe se o step-up for removido.
- **Depende de:** —
- **Risco/observações:** baixo. O que torna o achado forte é a assimetria documentada no próprio código: `disableMfa` já exige senha + código, com o comentário *"uma sessão sozinha (ex.: roubada via XSS) não deve ser suficiente para desligar o segundo fator"* — mas **reinscrever** dá o mesmo resultado prático, com o bônus de expulsar o dono legítimo, e não exige nada.

**Fechamento (2026-08-06):** entregue nas 5 sub-issues planejadas (#149–#153), épico #148, branch `fix/148-bloqueadores-seguranca`. Nenhuma redução de escopo — as 5 issues fecharam exatamente como descritas no laudo de segurança, sem achado extra fora do previsto (diferente de fases anteriores como a 3 e a 6). Ordem de execução seguiu a prioridade do próprio laudo (#149 Crítico primeiro) e a recomendação de agrupar #151/#152 na mesma branch por mexerem no mesmo arquivo/fluxo (`resetPassword`), como o roadmap já sinalizava.

- **#149 — Redação de log:** `redact` no pino cobrindo cookie/authorization/CSRF/campos sensíveis; `AuditService.record` parou de espelhar a entrada inteira no log de aplicação; `attemptedEmail` virou blind index HMAC (reaproveitado de `blindIndex.ts`, sem chave nova).
- **#150 — SSRF:** validador `shared/security/outboundHost.ts` (novo) aplicado no `MeterService` antes de persistir — nega por padrão qualquer endereço não-unicast público, com resolução real de DNS (não checagem textual) e `IOT_ALLOWED_HOSTS` como escape hatch para rede local. `ipaddr.js` promovida de dependência transitiva para direta.
- **#151 — Hash do token de reset:** `hashToken()` (já usado por `AuthToken`/`RefreshToken`) aplicado a `PasswordReset.token`; migração de dados invalidou os resets pendentes gerados em claro.
- **#152 — Revogação de sessão no reset:** novo `resetPasswordAndRevokeSessions` — troca de senha, marca reset usado e revoga todo `AuthToken`/`RefreshToken` do usuário numa única transação Prisma.
- **#153 — Step-up de MFA:** `verifyMfaSetup` recusa reinscrição enquanto `mfaEnabled === true` (obriga `disable` → `setup`, reaproveitando o fluxo já hardened); `createBackupCodes` passou a purgar o lote anterior antes de criar o novo, na mesma transação.

**Estado final:** todo controle tem teste que falha se for removido (DoD do `05-security-standards.md` cumprido nas 5 issues); `npm run build`/`lint`/`test -- --run` do backend limpos (129/129 arquivos · 1547/1547 testes) e `npm audit --omit=dev` sem vulnerabilidade a cada sub-issue fechada; `.agents/log/CHANGELOG.md` com uma entrada por sub-issue. PR ainda não aberto no momento desta atualização do roadmap.

## Fase 11 — Bloqueadores de conformidade LGPD

> **Gate que esta fase destrava:** operar com titulares reais. O veredito do laudo é explícito: *"o sistema não está apto a operar com titulares reais enquanto os dois achados Críticos existirem"*.
>
> **Natureza diferente das outras fases:** três dos quatro itens são **documentais/contratuais**, não código. Isso é uma característica do achado, não uma fraqueza do plano — o laudo observa que a base técnica de proteção de dados está acima da média para o porte (cifra por categoria com chaves segregadas, trilha de auditoria desenhada com a LGPD em mente, expurgo agendado, consentimento versionado); o que falta é a camada de governança, que é a primeira que a ANPD pede em fiscalização.
>
> **Ressalva do laudo, repassada aqui:** não é parecer jurídico. Os dois Críticos e a atribuição de base legal (Fase 14) devem passar por advogado ou encarregado antes de serem considerados fechados — a escolha de base legal é decisão jurídica, não de engenharia.

### Canal de comunicação com o titular

- **Comportamento:** o titular encontra, no rodapé público e dentro do app, um endereço real para exercer os direitos do Art. 18 — inclusive os cinco que não são autoatendidos hoje.
- **Cobre:** Res. CD/ANPD 2/2022 Art. 11; LGPD Art. 18 §1º, Art. 41 §4º; Art. 6º VI (transparência).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - Endereço de privacidade definido (um alias basta, ex.: `privacidade@<domínio>`) e publicado no rodapé da Landing **e** no shell autenticado.
  - As **três** referências vagas em `privacy-policy.md` (§ 1, § 6, § 9) a um "e-mail do encarregado informado no rodapé da plataforma" substituídas pelo endereço literal — hoje o documento afirma que o canal existe e ele não existe, o que soma falha de transparência à falha de disponibilização.
  - Bloco "Exercer meus direitos" no card "Privacidade & dados" do Perfil (`ProfilePage.tsx`, `PrivacyDataCard`), com o canal e a lista dos direitos do Art. 18, marcando quais são autoatendidos e quais passam pelo canal.
  - Procedimento interno de atendimento documentado com o **prazo em dobro do pequeno porte** (30 dias).
- **Depende de:** você definir o endereço — é a única entrada externa, e sem ela o item não fecha.
- **Risco/observações:** baixo em esforço, e é o item de **melhor relação custo/risco removido de todo o roadmap**: o regime de pequeno porte dispensa o encarregado, mas não o canal. Hoje os direitos não automatizados são, na prática, inexercíveis.

### ROPA — registro das operações de tratamento

- **Comportamento:** nenhum — artefato de governança. Entrega `.agents/docs/ROPA.md`.
- **Cobre:** LGPD Art. 37 (exigível **mesmo** do agente de pequeno porte, em forma simplificada).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** uma linha por operação já identificável no código — cadastro/autenticação (`users`), propriedades e endereço (`properties`), medição e consumo (`meters`, `meter_readings`), alertas (`alerts`, `alert_trigger_events`), trilha de auditoria (`audit_logs`), recuperação de senha (SMTP), MFA (`mfa_backup_codes`) — e, para cada uma: finalidade, categorias de dados e de titulares, **base legal do Art. 7º**, prazo de retenção, operadores, transferência internacional e medidas de segurança. Inclui a tabela de operadores (nome, serviço, dado tratado, país, DPA S/N, SCC S/N, data) que fecha o Art. 39. Acrescentar a manutenção do ROPA ao Definition of Done da skill `nova-feature`, para o documento não nascer desatualizado.
- **Depende de:** —
- **Risco/observações:** baixo em risco, alto em alavancagem — é **pré-requisito de outros 4 achados** (transferência internacional, DPA, retenção, base legal). É o primeiro documento pedido em fiscalização.

### RIPD — relatório de impacto do tratamento de medição contínua

- **Comportamento:** nenhum — artefato de governança. Entrega `.agents/docs/RIPD.md`.
- **Cobre:** LGPD Art. 38, Art. 10 §3º.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** cobre descrição do tratamento; **necessidade e proporcionalidade da granularidade por minuto** (por que não 15 min? — a pergunta central, e a resposta condiciona a política de retenção da Fase 14); riscos aos titulares; salvaguardas já existentes; riscos residuais com plano de tratamento. Reavaliado a cada mudança material do modelo de dados.
- **Depende de:** ROPA (o RIPD referencia as operações registradas lá).
- **Risco/observações:** o achado é mais forte do que parece à primeira vista, e vale entender por quê antes de tratá-lo como burocracia: a cadeia `MeterReading → Meter → Device → Area → Property → User` liga **uma leitura por minuto a um CPF e a um endereço**. Medição elétrica nessa granularidade dentro de uma residência permite inferir presença/ausência, rotina de sono, horário de trabalho e número de ocupantes. Isso é monitoramento sistemático de comportamento — a hipótese clássica em que a ANPD espera RIPD, e que o regime de pequeno porte não dispensa.

### Transferência internacional e DPAs — decisão de hospedagem sob a lente da LGPD

- **Comportamento:** nenhum — decisão + contrato + correção do aviso de privacidade.
- **Cobre:** LGPD Art. 33-36 e Art. 39; Res. CD/ANPD 19/2024; Art. 6º VI.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Decisão de hospedagem do `07-decisoes-em-aberto.md` tomada **como decisão de conformidade**, não só técnica: avaliar região Brasil (Neon `sa-east-1`, RDS São Paulo, provedores nacionais) ou UE antes de aceitar o default EUA — é a mitigação mais barata, porque elimina o problema em vez de contratá-lo.
  - Para cada provedor que permaneça nos EUA (hospedagem, banco, APM, agregador de log, SMTP): **SCCs da ANPD incorporadas ao contrato antes do primeiro byte de dado pessoal**; via assinada guardada fora do repositório e referenciada no ROPA.
  - § 4 do `privacy-policy.md` reescrito com a lista nominal de operadores, país de processamento e mecanismo de transferência; `CURRENT_CONSENT_VERSION` incrementada ao publicar.
  - ADR registrando a decisão (vincula arquitetura e conformidade ao mesmo tempo).
- **Depende de:** a decisão de hospedagem — **hoje em aberto no `07`**. Nasce `status: aguardando-decisão` + `status: precisa-adr`.
- **Risco/observações:** o timing é o ponto. Hoje o aviso de privacidade declara que não há transferência internacional, e isso é verdade — o app não está hospedado. **A declaração vira factualmente falsa no dia do deploy**, se ele for para Vercel/Railway/Neon/Sentry ou qualquer SMTP norte-americano. O período de graça da Res. 19/2024 encerrou em agosto/2025. Por isso o item entra numa fase P0 mesmo bloqueado: o custo de decidir errado é contratual e público, e a hora de decidir é antes, não depois.

**Fechamento (2026-08-06):** entregue nas 4 sub-issues planejadas (#155 canal do titular, #156 ROPA, #157 RIPD, #158 transferência internacional), épico #154, branch `feat/154-bloqueadores-conformidade-lgpd`. Nenhuma sub-issue ficou bloqueada — inclusive a #158, que nasceu `status: aguardando-decisão` e teve a decisão tomada dentro da própria fase.

- **#155 — canal do titular:** endereço de privacidade configurável por deploy (`VITE_PRIVACY_CONTACT_EMAIL`, placeholder documentado), publicado no rodapé da Landing, em "Sobre o projeto" e no Perfil, que ganhou o bloco "Exercer meus direitos" mapeando os 9 incisos do Art. 18 entre autoatendidos e "pelo canal". As três referências vagas do `privacy-policy.md` viraram o endereço literal. Procedimento interno em `.agents/docs/PROCEDIMENTO_DIREITOS_TITULAR.md` (prazo de 30 dias, dobro do pequeno porte).
- **#156 — ROPA:** `.agents/docs/ROPA.md` com 7 operações levantadas do schema real, não genéricas. Manutenção acrescentada ao Definition of Done da skill `nova-feature`, para o documento não nascer desatualizado.
- **#157 — RIPD:** `.agents/docs/RIPD.md`. A pergunta central ("por que minuto, e não 15 min?") foi respondida por requisito, não por conveniência: RF10/RF11 justificam a **coleta** por minuto, mas RF12 — a única leitura de histórico — nunca consulta granularidade mais fina que hora (`granularitySchema = z.enum(["hour","day","month","year"])`). Logo, a **retenção** indefinida por minuto não tem lastro em nenhum RF. Recomendação concreta (60–90 dias + compactação horária) entregue como insumo obrigatório da política de retenção da Fase 14. *(Registro histórico — a issue #226 (épico #225, 2026-08-22) adicionou `"minute"` ao `granularitySchema` e a UI passou a consultar histórico por minuto na aba "Hora"; a premissa "RF12 nunca consulta granularidade mais fina que hora" **deixou de valer**. Não derruba a recomendação de retenção limitada por si só — ver a nota de atualização no próprio `RIPD.md` §3.2. *Atualização adicional (2026-08-23, ADR-0014):* sem titular real nos ambientes publicados, a retenção de `meter_readings` deixou de ser questão de conformidade e virou questão de armazenamento/performance — reclassificada para a **Fase 15**, issue #236/#267.)*
- **#158 — hospedagem e transferência internacional:** **ADR-0008** — tudo numa VM Oracle Cloud Always Free no **Brasil** (backend, frontend estático, PostgreSQL e o iot-simulator co-locados, broker MQTT em `127.0.0.1`), **sem nenhum operador estrangeiro**. Resultado: as SCCs da Res. 19/2024 não se aplicam por inexistência do fato gerador, e não há DPA a assinar (Art. 39) — exatamente a mitigação que esta fase recomendava ("elimina o problema em vez de contratá-lo"). O item "Hospedagem e infra de produção" saiu do `07`. `privacy-policy.md` § 4 reescrito com a tabela de processamento nominal e `CURRENT_CONSENT_VERSION` incrementada para 1.1. *(Registro histórico — em 2026-08-09 a **ADR-0010** trocou o provedor da demo pública para free tier fora do Brasil, com escopo restrito a demonstração; a conclusão de "nenhuma transferência internacional" registrada aqui **deixou de valer** para o ambiente publicado. O stack brasileiro continua implementado no repositório como o Caminho B do `DEPLOY.md`, e é o destino da migração antes de qualquer usuário real.)*

**Dívida deixada explicitamente — a premissa da ADR-0008 ainda não tem controle.** A conclusão de conformidade de #158 vale **enquanto o ambiente público não tratar dado pessoal real**, o que exige o cadastro público fechado (só contas de demonstração sobre o seed sintético). Esse controle é item da **Fase 13** e ainda não existe: até lá, a ADR-0008 não autoriza o deploy público. Os demais gates de go-live (credenciais demo fora do bundle, perímetro do simulador, CSP, redirect HTTPS, `pg_dump` agendado, rotação de chaves) estão listados na própria ADR e majoritariamente já alocados na Fase 13.

**Estado final:** backend `lint`/`build`/`test` limpos (129/129 arquivos · 1547/1547 testes); frontend idem (70/70 · 610/610); `.agents/log/CHANGELOG.md` com uma entrada por sub-issue. Um erro factual do ROPA (#156) foi encontrado e corrigido durante a #157 — o endereço de `properties` **é** cifrado em repouso, ao contrário do que o documento afirmava; registrado no changelog por ser exatamente o risco que a #156 advertia.

## Fase 12 — Travas mecânicas de qualidade + correções sem trade-off

> **Gate que esta fase destrava:** impedir regressão. O diagnóstico central da auditoria de qualidade é que o problema **não é o código escrito** — a arquitetura de módulos é consistente, `any` é praticamente inexistente, os comentários explicam o porquê, e a direção de dependência está substancialmente correta hoje. O problema é que **4 das 5 travas obrigatórias do `06-code-quality-standards.md` não existem**, e as violações que elas pegariam mecanicamente já estão acumulando: uma função de 188 linhas, um arquivo de 662 linhas com 7 classes, 31 repetições do mesmo bloco, 143 valores arbitrários de Tailwind.
>
> **Por que antes das fases de refatoração (16–18):** as regras vão apontar exatamente o que refatorar, **com número em vez de opinião**. Instalar a trava depois de refatorar é pagar o trabalho duas vezes. E, como a direção de dependência já está correta, o `dependency-cruiser` entra **verde** — congelando um estado bom em vez de gerar uma lista de dívida.
>
> Junto vão as correções que o laudo de desempenho classifica como "sem trade-off, custo baixo" — erros objetivos, não decisões de engenharia, que não precisam de medição prévia.

### Enforcement automatizado — ESLint, dependency-cruiser, husky, Prettier

- **Comportamento:** nenhum — infraestrutura de qualidade. Uma violação de complexidade, formatação ou direção de dependência passa a quebrar o CI em vez de depender de revisão manual.
- **Cobre:** `06-code-quality-standards.md:40-46` (as 4 travas ausentes); OWASP indiretamente (a direção de dependência é o que impede o domínio contornar `shared/crypto`).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - ESLint dos 4 pacotes com `complexity: ["error", 12]`, `max-depth: ["error", 4]`, `max-lines-per-function: ["error", {max: 60, skipBlankLines: true, skipComments: true}]`. As violações existentes são **catalogadas e endereçadas nas Fases 16–18, não silenciadas com `eslint-disable`** — se for preciso um alívio temporário, que seja um override explícito por arquivo, com prazo e link para a issue da fase que o remove.
  - `dependency-cruiser` com a regra que o `03-arquitetura.md` mais valoriza: proibir `^backend/src/modules/.*\.(service|repository)\.ts$` → `express|helmet|cors|cookie-parser`. **Uma regra que se paga vale mais que dez especulativas** (YAGNI). Step `npx depcruise src` no job `backend-lint` — fechando o gate que o `PULL_REQUEST_TEMPLATE.md:19` declara obrigatório e que hoje é assinado sem verificação.
  - `husky` + `lint-staged` rodando `eslint --fix` e `prettier --write` no que está staged.
  - Prettier no `backend/` e nos dois pacotes do `iot-simulator/` (hoje só o `frontend/` tem) + job `format:check` no CI.
- **Depende de:** —
- **Risco/observações:** médio — o risco não é técnico, é de escopo: ligar as regras vai acender violações reais em código que funciona. A disciplina que decide o sucesso da fase é **não silenciar**; catalogar e mandar para a fase certa.

### `iot-simulator` nos gates de CI e Dependabot

- **Comportamento:** nenhum — um PR que quebre o simulador passa a falhar o CI.
- **Cobre:** OWASP A03; `03-arquitetura.md:35-39` (o simulador é um dos três pacotes do monorepo).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** jobs `lint`/`build`/`test`/`audit` para `iot-simulator/server` e `iot-simulator/ui` no `ci.yml` (a raiz é workspace npm — `npm ci && npm run lint -w server -w ui` cobre os dois); entrada `directory: "/iot-simulator"` no `dependabot.yml`; os **14 arquivos de teste** que já existem no pacote passam a rodar.
- **Depende de:** —
- **Risco/observações:** baixo. O que dá peso ao item: é o único pacote do monorepo sem `npm audit`, **apesar de subir um broker MQTT (`aedes`) e um servidor Express**. As dependências já divergiram em silêncio (`@types/node` em `^25.3.0` no server contra `^26.1.1` na ui).

### Flags de tipagem e lint com informação de tipo

- **Comportamento:** nenhum — o compilador e o lint passam a pegar classes de erro que hoje passam.
- **Cobre:** `06:42`.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** `noImplicitReturns` ligado nos 4 pacotes (custo praticamente zero); `noUncheckedIndexedAccess` ligado no `frontend/` e no `iot-simulator/ui` — **em branch dedicada**, porque vai gerar erros reais e cada um é um bug latente de `undefined` em runtime (ex.: `res.items[0]` em `PropertyComparisonSection.tsx:50`); ESLint migrado para `tseslint.configs.recommendedTypeChecked`, ou no mínimo com `no-floating-promises` e `no-misused-promises` ativas — as duas regras de maior valor num codebase com handlers Express assíncronos, listeners de worker, schedulers e o padrão `void alertEvaluator.evaluate(...)` que hoje depende de disciplina manual.
- **Depende de:** —
- **Risco/observações:** médio — `noUncheckedIndexedAccess` no frontend é o item com maior chance de gerar trabalho não previsto. Por isso branch dedicada e fora do mesmo commit das outras travas.

### Secret scanning no CI

- **Comportamento:** nenhum — um segredo commitado passa a quebrar o CI.
- **Cobre:** OWASP A03.
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:** job `secret-scan` (gitleaks) bloqueante; se o repositório for público, Secret Scanning + Push Protection do GitHub habilitados.
- **Depende de:** —
- **Risco/observações:** baixo. O hook do `.claude/settings.json` bloqueia o **agente** de ler `.env*`, mas não impede um commit humano de vazar chave — e o repositório **já contém credenciais hardcoded** (as contas demo, tratadas na Fase 13), então o risco não é teórico.

### Bug do `Rs485Connection` — quebra de frame por caractere

- **Comportamento:** leituras RS-485 passam a ser decodificadas corretamente. Hoje **nenhuma** é.
- **Cobre:** RF09, RF10 no protocolo RS-485.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** `split("")` → `split("\n")` em `ModbusTcpConnection.ts:626`, alinhando com o `Rs232Connection` (`:525`) que o próprio comentário do RS-485 diz replicar; **teste de regressão escrito primeiro** (skill `correcao-bugs`) alimentando o handler `"data"` com dois chunks parciais que formam uma linha JSON e assertando **uma** chamada de `dataHandler` com o objeto parseado; teto nomeado de crescimento do buffer nos **dois** adaptadores (ex.: 64 KB) — um dispositivo que nunca envie `\n` hoje faz o buffer crescer sem limite, que é vetor de exaustão de memória.
- **Depende de:** —
- **Risco/observações:** o achado tem duas faces e as duas importam. É **bug funcional** (nenhuma linha JSON é jamais montada) e **amplificação de carga**: a 9600 baud são ~960 invocações do pipeline por segundo por medidor, cada uma com `JSON.parse` que falha e um `log.warn` com payload serializado — ~1000× o esperado. A extração do parser para uma função pura compartilhada (Fase 16) é o que fecha isso estruturalmente; aqui vai a correção pontual com teste, porque não deve esperar uma refatoração.

### Correções sem trade-off e limpeza de código morto

- **Comportamento:** nenhum — remoção de erro objetivo e de peso morto.
- **Cobre:** vários achados Baixos/Médios de qualidade e desempenho, agrupados por serem todos XS e sem decisão envolvida.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - **`QueryClientProvider` duplicado** (M-11): `main.tsx` monta um provider cuja configuração inteira é código morto (o de `App.tsx`, aninhado, vence por contexto) — e o comportamento efetivo é o **oposto** do que o comentário de `main.tsx:10-14` documenta quanto a `refetchOnWindowFocus`. Manter só o de `App.tsx` e decidir conscientemente se `refetchOnWindowFocus: true` compensa, dado o fan-out do Painel.
  - **Índices redundantes** (B-01): remover `@@index([token])` de `auth_tokens`, `refresh_tokens` e `password_resets` — as três colunas já têm `@unique`, que cria o índice B-tree; o segundo é puro custo de escrita.
  - **Dependência morta `profibus@0.0.0`** (Q-24 + B-05): remover de `dependencies` (zero imports em todo o código) e corrigir `04-tech-stack.md:12`, registrando PROFIBUS como stub deliberado.
  - **Decorators especulativos** (Q-38): remover `experimentalDecorators`/`emitDecoratorMetadata` do `backend/tsconfig.json` — zero decorators no código, com o comentário "(futuro uso...)" que é exatamente a abstração especulativa que o `06:5` proíbe.
  - **Regras mortas de `.gitignore`**: `prisma/migrations/` na raiz e `/generated/prisma` em `backend/` estão ancoradas errado e por isso são inócuas hoje — mas expressam intenção **oposta** ao estado real. Remover ou reescrever com intenção explícita (as migrações **devem** ser versionadas).
  - **`DATABASE_TEST_URL`/`DATABASE_HTTP_TEST_URL` no `envSchema`**, com `refine` impedindo que apontem para a mesma URL de `DATABASE_URL` — o `.env.example` avisa que a suíte **apaga os dados** desses bancos, e hoje isso está fora do fail-fast de config.
  - **`PlaceHolderPage.tsx`** renomeado para bater com o export (`PlaceholderPage`).
- **Depende de:** —
- **Risco/observações:** baixo por construção — o critério de entrada neste lote foi "é erro, não trade-off". Qualquer item que exija decisão saiu daqui e foi para a fase temática correspondente.

**Fechamento (2026-08-07):** entregue nas 6 sub-issues planejadas (#160–#165), épico #159, branch `chore/159-travas-qualidade-correcoes-sem-trade-off`. **Fecha a Fase 12.** Nenhuma redução de escopo — as 6 issues fecharam exatamente como descritas nos laudos, com achados adicionais tratados dentro do próprio critério "sem trade-off" da fase (não geraram desvio):

- **#160** — as 4 travas ausentes instaladas (ESLint com complexidade, `dependency-cruiser`, `husky`+`lint-staged`, Prettier em `backend/iot-simulator/`); violações pré-existentes catalogadas em overrides nomeados, não silenciadas — as sem fase prevista viraram a issue **#168**.
- **#161** — `iot-simulator` ganhou os 4 jobs de CI que faltavam; uma vulnerabilidade alta real (`brace-expansion`) e a divergência de `@types/node` corrigidas no caminho.
- **#162** — `noImplicitReturns`/`noUncheckedIndexedAccess` + lint tipado (`no-floating-promises`/`no-misused-promises`) nos 4 pacotes; 73 achados reais corrigidos, incluindo um risco de `unhandledRejection` silencioso no boot do servidor (`server.ts`).
- **#163** — `secret-scan` (gitleaks) bloqueante no CI; 13 falsos positivos triados e allowlistados especificamente, e uma regra própria criada só para o achado real conhecido (credenciais de demo) aparecer na varredura em vez de ficar invisível.
- **#164** — bug funcional confirmado: `Rs485Connection` nunca decodificava uma leitura sequer (`split("")` em vez de `split("\n")`); teste de regressão escrito primeiro, confirmado falhando contra o código original antes da correção.
- **#165** — os 7 itens "sem trade-off": provider duplicado do TanStack Query removido (com decisão consciente e documentada sobre `refetchOnWindowFocus`), 3 índices redundantes removidos via migração reversível, dependência morta `profibus` removida, decorators especulativos removidos, `.gitignore` corrigido (e 24 arquivos do client Prisma gerado destrackeados — nunca deveriam ter sido versionados), `DATABASE_TEST_URL`/`DATABASE_HTTP_TEST_URL` entraram no fail-fast do `envSchema`, `PlaceHolderPage.tsx` renomeado.

**Achado que expandiu o escopo, dentro do próprio critério da fase (#165):** o `.gitignore` de `backend/` nunca casava com o path real do client Prisma gerado (`src/generated/prisma`, não `backend/generated/prisma`) — por isso 24 arquivos de um build artifact estavam versionados por engano. Corrigir só o padrão do `.gitignore` teria sido cosmético sem também destrackear os arquivos já commitados; confirmado antes que `npm run db:migrate` (passo já documentado no README de setup) regenera o client via `prisma generate` como efeito colateral, então nenhuma instrução de onboarding precisou mudar.

## Fases 13–18 (objetivo — serão detalhadas ao chegar)

> Planejamento just-in-time, mesmo YAGNI do `06`: fase futura detalhada agora é reescrita antes de ser executada. Cada fase abaixo lista os achados que cobre, para rastreabilidade — **nenhum achado dos quatro laudos ficou fora do roadmap**.

## Fase 13 — Endurecimento de segurança (P1)

> **Gate que esta fase destrava:** expor a demo pública. A **ADR-0008** (hospedagem, Fase 11) condicionou explicitamente a autorização do deploy público a este conjunto — a conclusão de "sem transferência internacional" só vale enquanto o ambiente público não tratar dado pessoal real, e o controle que garante isso ainda não existe.
>
> **Origem:** bloco "Antes de expor a demo pública (P1)" + parte de "Endurecimento contínuo (P2)" do laudo `2026-08-05-seguranca-audit.md` (itens 6–10, 12–14 da lista de próximos passos), mais o gate de go-live #1 (fechamento do cadastro público) e #5 (host canônico/CSP) da ADR-0008 — que a ADR liga explicitamente a esta fase.
>
> **Achado que a ADR-0008 torna P0 e o laudo de segurança sozinho não deixava explícito:** fechar o cadastro público (`POST /api/users`) é premissa distinta de deixar as 2 contas demo somente-leitura — sem isso, um visitante pode criar conta com dado pessoal real e a conclusão de conformidade da ADR-0008 cai no primeiro cadastro.

### Fechamento do cadastro público + contas demo somente-leitura

- **Comportamento:** com o ambiente de demo configurado, `POST /api/users` recusa criação de conta nova; as 2 contas de demonstração (`DEMO_ACCOUNT_EMAILS`, já existente em `shared/config/demoAccounts.ts`) ficam protegidas contra troca de e-mail, troca de senha e configuração/desativação de MFA.
- **Cobre:** ADR-0008 (premissa de validade + gate de go-live #1); achado [MÉDIA] "Credenciais de demonstração hardcoded" (agravante de tomada de conta permanente da conta pública).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Env `REGISTRATION_ENABLED` (default `true`; `false` no deploy da demo pública) no `envSchema`, com `POST /api/users` respondendo 403 quando desligado.
  - `UserService.update`, troca de senha autenticada (quando existir) e `verifyMfaSetup`/`disableMfa` recusam a operação com 403 quando `user.email` está em `DEMO_ACCOUNT_EMAILS` — reaproveitando o guard que `forgotPassword` já aplica (`auth.service.ts:229`), não duplicando a lista.
  - Teste que falha se qualquer um dos guards for removido (registro real, troca de e-mail/senha/MFA numa conta demo).
- **Depende de:** —
- **Risco/observações:** baixo tecnicamente — é composição de guards sobre serviços já existentes. O risco é de esquecimento de superfície: qualquer novo endpoint mutável em `user`/`auth` precisa lembrar do guard de conta demo; vale um teste de integração que cubra os 3 fluxos juntos, não 3 arquivos isolados.

### Reautenticação, verificação e revogação de sessão na troca de e-mail

- **Comportamento:** trocar o e-mail da conta exige a senha atual, o novo endereço só passa a valer após confirmação por link, o endereço anterior recebe um aviso, e as sessões existentes são revogadas após a troca.
- **Cobre:** [MÉDIA] "Troca de e-mail sem reautenticação, sem verificação, sem revogação de sessão" (`user.schema.ts:101-107`, `user.service.ts:89-97`) — hoje encadeia com o forgot-password numa tomada de conta completa a partir de sessão sequestrada.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `updateUserSchema`/`UserService.update` exigem `currentPassword` quando `email` muda.
  - Novo endereço só é gravado após confirmação (token de confirmação, mesmo padrão de `PasswordReset` — token hasheado, TTL curto); até lá o e-mail antigo continua ativo.
  - E-mail de aviso disparado ao endereço **anterior** no início do fluxo (mesmo `MailerService` do forgot-password, mockável no teste como já é lá).
  - Sessões (`AuthToken`/`RefreshToken`) revogadas quando a troca é efetivada.
  - Teste de integração cobrindo o fluxo completo e o cenário de ataque (troca de e-mail → forgot-password no e-mail antigo continua funcionando; no novo, só após confirmação).
- **Depende de:** —
- **Risco/observações:** médio — é o item de maior superfície funcional nova da fase (fluxo de confirmação por e-mail não existe hoje para troca de e-mail, só para reset de senha). Reaproveitar ao máximo a infraestrutura de `PasswordReset`/`MailerService` em vez de criar um segundo mecanismo paralelo.

### Credenciais demo fora do bundle do frontend

- **Comportamento:** o bundle de produção do frontend não contém e-mail/senha das contas demo em texto claro, mesmo com `VITE_DEMO_MODE` desligado.
- **Cobre:** [MÉDIA] "Credenciais de demonstração hardcoded no código-fonte e embarcadas no bundle" (`frontend/src/config/demoUsers.ts:5-16`, `LoginPage.tsx:10`); ADR-0008 gate de go-live #2.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - `DEMO_USERS` deixa de ser importado estaticamente com a senha em claro em `LoginPage.tsx`.
  - Substituído por um destes (decidir na execução, registrar a escolha): (a) endpoint `POST /api/auth/demo-login` gated por `REGISTRATION_ENABLED === false`/env de demo, sem senha no cliente; ou (b) variáveis `VITE_DEMO_EMAIL_*` injetadas só no build específico do ambiente de demo, nunca no build padrão.
  - Build de produção padrão (sem env de demo) sem nenhuma credencial válida no bundle — conferir com `grep`/`strings` no artefato final, não só no código-fonte.
- **Depende de:** Fechamento do cadastro público (mesmo `REGISTRATION_ENABLED`, se a opção (a) for escolhida).
- **Risco/observações:** baixo — muda o transporte da credencial, não a existência das contas demo. Cuidado para não quebrar o botão "Entrar como demo" da Landing/Login, que é parte do valor de portfólio do produto.

### Perímetro mínimo do `iot-simulator`

- **Comportamento:** a API de controle do simulador e o broker MQTT deixam de aceitar qualquer cliente sem credencial, e passam a escutar por padrão só em localhost.
- **Cobre:** [MÉDIA] "`iot-simulator` exposto sem autenticação, sem helmet e sem rate limit; broker MQTT anônimo em `0.0.0.0`" (`iot-simulator/server/src/api/app.ts:18-33`, `broker.ts:16-38`, `index.ts:11,21`); ADR-0008 gates de go-live #3/#4.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `helmet` + rate limiter na API do simulador (`iot-simulator/server/src/api/app.ts`).
  - Token estático obrigatório via header (`SIMULATOR_API_TOKEN` no env schema do simulador), validado em todas as rotas de `/api/networks` e `/api/devices`.
  - Hook `authenticate`/`authorizePublish` no `Aedes` (usuário/senha via env).
  - Bind default em `127.0.0.1` para a API e para o broker, host configurável por env para quem precisar expor deliberadamente.
  - `IOT_ALLOWED_HOSTS=localhost` (ou `127.0.0.1/32`) documentado no `.env.example` do backend como o valor de produção — fecha o gate #4 da ADR-0008 sem afrouxar a allowlist SSRF da issue #150.
  - README do `iot-simulator` atualizado: nunca expor fora de localhost.
- **Depende de:** —
- **Risco/observações:** médio — é o item com mais chance de quebrar o fluxo de demo se o token/porta não forem propagados corretamente para o backend que se conecta ao broker; testar a integração ponta a ponta (simulador → broker → backend → SSE) depois da mudança, não só os testes unitários do simulador.

### Rate limiter dedicado em `POST /api/users` + mensagens de conflito genéricas

- **Comportamento:** tentativas repetidas de cadastro público passam a ser limitadas por IP, e a resposta de conflito não revela se o e-mail, CPF ou CNPJ enviados já existem na base.
- **Cobre:** [MÉDIA] "Cadastro público sem rate limit dedicado e com enumeração de contas por 409" (`user.routes.ts:22`, `user.service.ts:29-49`, `app.ts:134-136`).
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:**
  - `authRateLimiter` (ou instância dedicada, mesma chave IP) aplicado a `POST /api/users`.
  - Mensagens de conflito de CPF/CNPJ unificadas numa resposta genérica (sem distinguir qual documento colidiu) — mesmo padrão de minimização já aplicado ao `forgot-password`.
  - Teste cobrindo 429 no limite e a mensagem genérica no conflito.
- **Depende de:** —
- **Risco/observações:** baixo — mesmo padrão de rate limiter já usado em `/login`/`/forgot-password`, só uma nova montagem de rota.

### Cifra de `Meter.extra.password` + omissão do `MeterResponse`

- **Comportamento:** a senha de credencial MQTT/protocolo informada no cadastro do medidor deixa de ser devolvida em texto claro pela API e passa a ser cifrada em repouso.
- **Cobre:** [MÉDIA] "Credenciais MQTT do usuário armazenadas em texto claro no `extra` do medidor e devolvidas pela API" (`meter.schema.ts:26`, `meter.repository.ts:37,123,139`, `IoTConnectionManager.ts:76-86`).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - `extra` tipado explicitamente por protocolo (substituindo `z.record(z.string(), z.unknown())`).
  - `extra.password` cifrado em repouso com uma chave dedicada (mesmo padrão AES-256-GCM já usado para CPF/CNPJ/endereço/TOTP — chave própria, não reaproveitada).
  - `toMeterResponse` nunca devolve o valor decifrado — expõe `passwordSet: boolean` no lugar.
  - Teste que lê a coluna do banco e assere ciphertext (mesmo padrão dos testes de cripto existentes) + teste de rota assertando ausência do campo na resposta.
- **Depende de:** —
- **Risco/observações:** baixo-médio — mudar o schema de `extra` é o ponto de atenção: qualquer medidor MQTT existente no seed/demo com `extra.password` em claro precisa de migração de dados, não só de schema.

### CSP do SPA + redirect HTTPS com host canônico

- **Comportamento:** o navegador aplica a Content-Security-Policy do LumiTrack ao abrir o app, e um `Host` forjado numa requisição HTTP não gera mais um redirect 301 para um domínio arbitrário.
- **Cobre:** [MÉDIA] "SPA sem Content-Security-Policy" (`frontend/index.html:1-35`) e [MÉDIA] "Redirect HTTP→HTTPS usa `Host` do cliente sem validação" (`backend/src/app.ts:66-72`); ADR-0008 gate de go-live #5 (explicitamente ligado à decisão de hospedagem da Fase 11, já tomada).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - Redirect HTTP→HTTPS usa um host canônico de uma env fixa (ex.: `PUBLIC_API_ORIGIN`) em vez de `req.headers.host`; requisição com `Host` fora da allowlist responde 400.
  - CSP definida em `frontend/index.html` via `<meta http-equiv="Content-Security-Policy">`: `default-src 'self'; script-src 'self' 'sha256-<hash do script anti-FOUC>'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'` (ajustar o hash ao script real de `index.html:8-29`).
  - Decisão registrada junto da ADR-0008 (aditivo ou nota, não nova ADR — a decisão de hospedagem já está tomada, isto é a implementação dela).
- **Depende de:** decisão de hospedagem — **já resolvida** (ADR-0008, Fase 11).
- **Risco/observações:** baixo-médio — CSP quebrando silenciosamente uma dependência de runtime (ex. um script/estilo inline não previsto) é o modo de falha típico; testar build de produção completo no navegador antes de fechar o item, não só revisão de código.

### Revalidação de sessão no SSE + lacunas de teste do laudo

- **Comportamento:** um stream SSE aberto para de entregar dados assim que a sessão que o abriu é revogada (logout, reset de senha); os controles de segurança que hoje só existem "de fato" passam a ter teste que falha se forem removidos.
- **Cobre:** [BAIXA] "Stream SSE não revalida a sessão" (`iot-stream.routes.ts:72-121` — implementação, não só teste); [BAIXA] "Nenhum teste cobre os controles de A02" (`app.ts:75-96`); [BAIXA] "Nenhum teste garante que CPF/CNPJ e endereço estão cifrados na coluna do banco" (`encryption.test.ts`, `addressEncryption.test.ts`, `user.repository.ts:96-112`).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - `iot-stream.routes.ts` revalida o token no mesmo intervalo do `membershipRefresh` (linha 103-107) — consulta `findActiveToken`/`revokedAt`/`expiresAt` e encerra a resposta quando a sessão deixou de ser válida.
  - `app.security-headers.test.ts` novo: supertest assertando `content-security-policy`, `strict-transport-security`, `x-frame-options`/`frame-ancestors`, ausência de `x-powered-by`, e `Access-Control-Allow-Origin` para origem permitida vs. não permitida.
  - Teste espelhando `user.service.test.ts:87-101` (que já valida o hash de senha lendo a coluna): criar usuário/propriedade via service, ler pelo `prismaTest`, assertar que `users.cpf`/`users.cnpj`/`properties.address` não contêm o valor em claro e decifram corretamente.
- **Depende de:** —
- **Risco/observações:** baixo — os dois achados de teste são cobertura pura (o controle já existe); a revalidação do SSE é o único código novo do item, pequeno e isolado.

**Fechamento (2026-08-08):** entregue nas 8 sub-issues planejadas (#177–#184), épico #185, branch `fix/185-endurecimento-seguranca-p1`. **Fecha a Fase 13.** Nenhuma redução de escopo — as 8 issues fecharam exatamente como descritas no roadmap; dois itens tiveram escopo **ampliado** por decisão do usuário durante a execução, registrado em detalhe em cada entrada do `CHANGELOG.md`:

- **#177** — cadastro público fechado (`REGISTRATION_ENABLED`) + contas demo somente-leitura, incluindo `deleteUser` (achado que expandiu o escopo original da issue, dentro do próprio critério "somente-leitura").
- **#178** — reautenticação + verificação por e-mail + revogação de sessão na troca de e-mail; escopo ampliado para o frontend (campo de senha + página de confirmação) porque a issue original era só backend, mas `ProfilePage` já tinha um fluxo de troca de e-mail funcional sem senha nenhuma — sem o frontend, a tela quebraria no dia do deploy.
- **#179** — credenciais demo fora do bundle: endpoint `POST /api/auth/demo-login` sem senha no cliente, opção mais forte que as duas listadas na issue original.
- **#180** — perímetro mínimo do `iot-simulator`: token de API + credenciais MQTT + bind em `127.0.0.1`, com verificação ponta a ponta manual real (simulador → broker autenticado → consumidor).
- **#181** — rate limiter dedicado em `POST /api/users` + mensagem de conflito genérica (CPF/CNPJ/e-mail).
- **#182** — cifra de `Meter.extra.password` com chave própria + omissão do `MeterResponse`; achado que mudou o desenho do plano original: leitura pública (redigida) precisou ser separada de leitura de conexão (decifrada, uso interno do worker IoT), mesmo princípio já usado em `UserRepository` para senha de usuário.
- **#183** — host canônico no redirect HTTPS (fecha um open redirect via Host forjado) + CSP do SPA, com verificação num browser real (Playwright headless) contra o build de produção.
- **#184** — revalidação de sessão no SSE (sessão revogada por logout/reset de senha agora encerra o stream) + as 2 lacunas de cobertura de teste do laudo (cabeçalhos de segurança A02, cifra de CPF/CNPJ/endereço em repouso).

Com a Fase 13 fechada, os gates de go-live #1–#5 da ADR-0008 estão implementados (fecho do cadastro público, credenciais fora do bundle, perímetro do simulador, `IOT_ALLOWED_HOSTS`, host canônico + CSP) — restam #6 (`pg_dump` agendado) e #7 (rotação de chaves), fora do escopo desta fase (operacionais, não código). São eles que abrem a **Fase 13.5**, abaixo.

---

## Fase 13.5 — Primeiro deploy (go-live)

> **Por que 13.5 e não 14:** inserir como Fase 14 obrigaria a renumerar 14→15 até 22→23, invalidando as referências a "Fase 14" e "Fases 19–22" que já existem nos milestones do GitHub, nos quatro laudos de auditoria e no `CHANGELOG.md`. O número fracionário custa uma linha de estranheza e preserva todas as referências externas.
>
> **Trade-off declarado — esta fase não é fatiada verticalmente.** Ela não atravessa banco → API → UI porque não entrega comportamento novo nenhum: o que ela entrega é **o produto que já existe, acessível**. É o segundo ponto do roadmap onde a regra cede a uma dependência inescapável (o primeiro foi "Fundação de tokens", na Fase 1, já registrado nas justificativas de sequenciamento). Nenhum RF novo.
>
> **Gate que esta fase fecha:** go-live #6 e #7 da ADR-0008 — os únicos que a Fase 13 não podia fechar, porque são operacionais e não de código.
>
> **Dois blocos independentes.** O Bloco A (infraestrutura) e o Bloco B (documentação pública) não dependem um do outro e podem avançar em paralelo — B não espera a VM existir. Mas os dois pertencem ao mesmo marco: publicar o sistema com um wiki que descreve um projeto acadêmico em ASP.NET seria pior do que não ter wiki.

### Bloco A — Infraestrutura de go-live

#### Provisionamento da VM e do runtime

- **Comportamento:** existe um ambiente de produção capaz de rodar o sistema.
- **Cobre:** ADR-0010 (provedor vigente) e ADR-0008 (topologia lógica).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite (Caminho A — vigente):** os dois serviços do `render.yaml` sobem a partir do repositório; o banco Neon responde com `sslmode=require`; `POST /api/users` responde 403 (cadastro fechado); o simulador publica no mesmo container e o painel mostra dado ao vivo depois de um despertar.
- **Critérios de aceite (Caminho B — migração futura):** SSH aceita apenas chave, nunca senha; firewall expõe somente 80 e 443; `psql` a partir de fora da VM é recusado; o broker MQTT do simulador escuta em `127.0.0.1` e não responde do exterior.
- **Depende de:** —
- **Risco/observações:** **replanejado em 2026-08-09 (ADR-0010).** O risco de capacidade ARM (Ampere A1) da Oracle, que era o maior risco externo desta fase, **deixou de existir** — a demo saiu para free tier gerenciado. Em troca entraram riscos de plataforma: cota de 750 horas-instância/mês no Render, hibernação com cold start de ~60–90s, e o limite de 0,5 GB do Neon, que **exige reduzir a janela do seed de demonstração** (o seed atual geraria ~650 MB). O Fly.io citado como fallback na ADR-0008 não tem mais free tier.

#### Publicação com processo supervisionado

- **Comportamento:** o backend roda como serviço gerenciado, reinicia sozinho após falha ou reboot, e as migrações são aplicadas por um caminho próprio de produção.
- **Cobre:** ADR-0008 (backend always-on é premissa: sem isso os três schedulers param e o `MinuteBuffer` se perde).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** unidade `systemd` com `enable` — reboot da VM traz backend, banco e simulador de volta sem intervenção; **SIGTERM é respeitado e o graceful shutdown roda o flush do `MinuteBuffer`**, de modo que `systemctl restart` não perde leitura já ingerida; script novo `db:migrate:deploy` (`prisma migrate deploy`) no `backend/package.json`, já que hoje só existe `migrate dev`; `/health` responde 200.
- **Depende de:** Provisionamento da VM.
- **Risco/observações:** matar o processo abruptamente perde as leituras do minuto corrente ainda não persistidas — o flush no shutdown não é refinamento, é requisito.

#### Reverse proxy, TLS e host canônico

- **Comportamento:** o sistema responde por HTTPS num domínio real, com o SPA e a API atrás do mesmo proxy.
- **Cobre:** gate de go-live #5 da ADR-0008 (a metade de configuração; a de código saiu na #183).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** certificado Let's Encrypt válido e renovação automática verificada; `http://` responde 301 para o host canônico; requisição com `Host` forjado recebe 400; `curl -I` mostra HSTS e um header `Content-Security-Policy` **do proxy** contendo `frame-ancestors`, `base-uri` e `object-src` — as três diretivas que a CSP via `<meta>` do `frontend/index.html` não consegue entregar, conforme a nota técnica da própria ADR-0008.
- **Depende de:** Publicação com processo supervisionado.
- **Risco/observações:** a CSP passa a existir em dois lugares (meta e header). O header do proxy precisa ser superconjunto coerente do `<meta>`, senão o SPA quebra por diretiva mais restritiva.

#### Checklist de `.env` de produção e rotação de chaves

- **Comportamento:** o ambiente sobe com configuração de produção deliberada, não com defaults de desenvolvimento.
- **Cobre:** gate de go-live #7 da ADR-0008; premissa de validade da ADR (cadastro fechado).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `REGISTRATION_ENABLED=false`, `DEMO_LOGIN_ENABLED=true`, `IOT_ALLOWED_HOSTS=127.0.0.1/32`, `CORS_ORIGIN` e `PUBLIC_API_ORIGIN` com o domínio real; `JWT_SECRET` e as **cinco** chaves de cifra geradas novas, nenhuma delas vinda do `.env.example`; `POST /api/users` responde 403 em produção; `POST /api/auth/demo-login` funciona; o checklist fica versionado no `DEPLOY.md`.
- **Depende de:** Provisionamento da VM.
- **Risco/observações:** à época desta fase, `REGISTRATION_ENABLED` tinha default `true` no código — subir sem trocá-lo derrubaria a conclusão de conformidade inteira da ADR-0008 no primeiro cadastro de uma pessoa real. Era o item da fase com maior consequência e menor esforço. *(Nota de 2026-08-23: o default do código passou a ser `false` pela ADR-0014 — o risco descrito aqui não se aplica mais a partir dela, registro histórico preservado.)*

#### Backup do PostgreSQL com restauração testada

- **Comportamento:** existe um backup automático do banco e uma restauração que já foi provada funcionar.
- **Cobre:** gate de go-live #6 da ADR-0008.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `pg_dump` agendado (timer do `systemd` ou cron) com política de retenção definida; **restauração executada ao menos uma vez num banco descartável, reproduzindo os dados** — a ADR exige o teste, não só o dump; procedimento no `DEPLOY.md`.
- **Depende de:** Provisionamento da VM.
- **Risco/observações:** a VM não tem backup gerenciado. Backup não testado é backup que não existe.

#### Seed de demonstração e verificação ponta a ponta em produção

- **Comportamento:** a demo pública funciona de verdade — alguém entra pela conta de demonstração e vê dado vivo.
- **Cobre:** RF02, RF09–RF16 (verificação, não implementação).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `db:seed:demo` executado; simulador co-locado publicando; login demo entra; o painel mostra potência ao vivo via SSE; um alerta dispara e gera notificação; nenhuma conexão de saída bloqueada pelo guard de SSRF.
- **Depende de:** Checklist de `.env`; Reverse proxy.
- **Risco/observações:** é a verificação que fecha a fase — se algo do endurecimento da Fase 13 quebrou o caminho feliz, aparece aqui.

#### Observabilidade mínima de produção

- **Comportamento:** a queda do sistema gera alerta em algum canal que o mantenedor de fato lê.
- **Cobre:** item "Observabilidade de produção" de `07-decisoes-em-aberto.md`.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** monitor de uptime externo apontando para `/health`; alerta chegando; a escolha da ferramenta registrada em **ADR-0009**.
- **Depende de:** Reverse proxy.
- **Risco/observações:** decisão restrita antes de ser técnica — a ADR-0008 barra APM/agregador estrangeiro, que reintroduziria a transferência internacional. A ferramenta precisa ser região Brasil/UE ou auto-hospedada. **Item cortável:** subir sem observabilidade é aceitável para portfólio, desde que seja risco assumido explicitamente e não esquecimento.

#### Documentação de operação (`DEPLOY.md`)

- **Comportamento:** o deploy é reproduzível por escrito, não por memória.
- **Cobre:** custo "ops manual" aceito na ADR-0008.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** `.agents/docs/DEPLOY.md` com topologia real, comandos de deploy e rollback, o checklist de `.env` e o procedimento de restauração de backup; `04-tech-stack.md` deixa de afirmar que nenhum artefato de deploy existe.
- **Depende de:** todos os itens anteriores do Bloco A.
- **Risco/observações:** —

### Bloco B — Documentação pública

> Independe do Bloco A. Pode avançar enquanto a VM é provisionada.

#### `README.md` da raiz

- **Comportamento:** quem chega ao repositório entende o que é o projeto, o que ele faz, para onde vai e como participar — sem precisar abrir o wiki.
- **Cobre:** —
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** seção **Sobre** com resumo, funcionalidades e roadmap resumido, terminando com o link do wiki; subseção **Como participar** cobrindo as duas vias (contribuir aqui ou criar fork) com a atribuição exigida ao repositório e ao autor; bloco de conformidade para fork comercial com as duas obrigações reais — **GPL-3.0** (copyleft forte: o fork permanece aberto sob GPL-3.0, com código modificado publicado e atribuição preservada) e **LGPD** (o fork que abrir cadastro real vira controlador e assume base legal por operação, canal do titular, ROPA, DPA com cada operador e SCC se hospedar fora do Brasil — apontando para a ADR-0008, que já mapeia esse limite, em vez de inventar orientação jurídica); seção **Documentação** logo após, com backend, frontend, mobile e `iot-simulator`; **nenhum link quebrado** — hoje `mobile/README.md` é link morto.
- **Depende de:** —
- **Risco/observações:** o bloco de conformidade descreve obrigações legais, não dá parecer — mesma ressalva que o `09` já carrega.

#### `README.md` do backend

- **Comportamento:** o pacote é compreensível ponta a ponta por quem nunca o viu.
- **Cobre:** —
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:** cobre os 16 módulos, a cadeia `routes → controller → service → repository`, todos os endpoints (incluindo `demo-login` e a confirmação de troca de e-mail, da Fase 13), as cinco chaves de cifra e as variáveis novas (`REGISTRATION_ENABLED`, `DEMO_LOGIN_ENABLED`, `IOT_ALLOWED_HOSTS`, `PUBLIC_API_ORIGIN`), setup local e de produção. **Diagramas em mermaid:** arquitetura em camadas, ERD do schema Prisma, sequência da ingestão IoT (FNC001), ciclo de vida de um alerta (FNC002), fluxo de autenticação com refresh rotacionado e MFA, e o pipeline de CI. Nenhuma afirmação contradiz o código.
- **Depende de:** —
- **Risco/observações:** são 1.767 linhas existentes — o risco é drift silencioso, não falta de conteúdo. Reconciliar contra o código, não reescrever por cima.

#### `README.md` do frontend

- **Comportamento:** idem, para o SPA.
- **Cobre:** —
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** migração Industry registrada como concluída (Fases 1–7), páginas novas (`ConfirmEmailChangePage`, "Sobre o projeto"), CSP do `index.html`, variáveis `VITE_*` reais, estratégia de testes. **Diagramas em mermaid:** árvore de rotas com guardas de autenticação, fluxo de dados TanStack Query ↔ API, ciclo do SSE no cliente (conexão, reconexão, consumo) e hierarquia de contextos.
- **Depende de:** —
- **Risco/observações:** —

#### `README.md` do `iot-simulator` (novo)

- **Comportamento:** o simulador deixa de ser a única parte do monorepo sem porta de entrada documentada.
- **Cobre:** —
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** arquivo criado na raiz do pacote (hoje só existe `server/README.md`, com 44 linhas); cobre o workspace `server` + `ui`, o token de API e as credenciais MQTT introduzidos pela #180, o bind em `127.0.0.1`, como rodar e como plugar no backend. **Diagramas em mermaid:** topologia simulador → broker `aedes` → backend, e sequência de uma publicação até a leitura aparecer no painel.
- **Depende de:** —
- **Risco/observações:** é o pacote que um avaliador de portfólio mais provavelmente tenta rodar primeiro, e hoje é o menos documentado.

#### Verificação do `O-Sistema-Eletrico-Brasileiro.md`

- **Comportamento:** o documento de referência do domínio deixa de carregar valores regulatórios não verificados.
- **Cobre:** insumo das Fases 19–22 (é o oráculo dos cálculos de Grupo A, ACL e Branca).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** valores conferidos contra fonte oficial (ANEEL, Planalto) — bandeiras vigentes, ICMS por estado, Lei 15.235/2025 e REN 1.147/2025, transição PIS/COFINS→CBS, e se a proposta ANEEL de nov/2025 sobre Tarifa Branca automática virou norma; cruzamento com a bandeira que a aplicação já sincroniza da fonte oficial (ADR-0007); correção de `Parceça`→`Parcela` (2 ocorrências) e `anúncia`→`anuncia`; **valor não confirmável vira "aproximado, referência {data}", nunca fato**. A aritmética dos 7 exemplos práticos já foi conferida e fecha.
- **Depende de:** —
- **Risco/observações:** o documento existe em dois lugares (`.agents/docs/` e o wiki). A partir daqui, **a cópia em `.agents/docs/` é a fonte de verdade** e a do wiki é cópia sincronizada — registrado no `CLAUDE.md`.

#### Wiki completo

- **Comportamento:** o wiki descreve o produto que existe hoje.
- **Cobre:** —
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** editado direto no clone em `~/Development/lumitrack.wiki/` (repositório git separado; commit e push são do usuário). `Home.md` reescrita a partir do produto atual; **`História-do-projeto.md` nova**, recebendo íntegra a origem acadêmica (PUC-MG, equipe de seis, orientação, stack ASP.NET original e a virada para desenvolvimento solo) — preserva o crédito sem que a primeira tela descreva um projeto que não existe mais; `Contextualização.md` revisada; `O-Sistema-Elétrico-Brasileiro.md` sincronizado com a fonte de verdade; `_Sidebar.md` novo. Remoção do arquivo duplicado `O Sistema Elétrico Brasileiro` (sem extensão, 34.944 bytes, idêntico ao `.md`). **Nenhuma afirmação do wiki contradiz o código** — hoje contradiz em cinco pontos: histórico de consumo inserido manualmente, distribuidora com `kwhPrice` único (é TUSD+TE decomposto), alerta por threshold de kWh (é faixa de potência kW ± tolerância%), rollup horário (é por minuto) e token mobile sem expiração (são 90 dias).
- **Depende de:** Verificação do `O-Sistema-Eletrico-Brasileiro.md` (para sincronizar já corrigido).
- **Risco/observações:** o drift do wiki é anterior à reformulação IoT inteira — é reescrita, não revisão.

#### Metadados do repositório no GitHub

- **Comportamento:** quem encontra o repositório pela busca vê a descrição certa e o link da demo.
- **Cobre:** —
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:** descrição atualizada (hoje: *"Projeto do 2º período do curso de Análise e Desenvolvimento de Sistemas - PUC-MG"*) e campo *homepage* preenchido com a URL da demo.
- **Depende de:** Reverse proxy (para existir URL).
- **Risco/observações:** —

**Fechamento (2026-08-20):** épico #187, 15 sub-issues fechadas. **Fecha a Fase 13.5.** A infraestrutura de go-live saiu como planejada no Bloco A/B, com uma mudança de rota já registrada na ADR-0010: em vez do Caminho B (VM Oracle Cloud) desta seção, o primeiro go-live foi o Caminho A (Render + Neon, free tier gerenciado) — a VM Oracle continua o alvo de conformidade plena (ADR-0008) e migra numa fase futura, fora deste roadmap por ora. Última sub-issue, #202 (metadados do repositório): descrição já estava correta, homepage definida como `https://lumitrack.onrender.com`.

Depois do fechamento, o uso real da demo pública expôs bugs que nenhuma auditoria estática ou suíte de teste local pegou — todos corrigidos antes de abrir a Fase 14, fora do escopo de qualquer fase (correção de defeito, não roadmap):

- SSE cross-origin do painel (ticket de uso único — o rewrite do Render não sustenta streaming; depois um header CSRF faltando no fetch do ticket).
- `IOT_ALLOWED_HOSTS` sem cobrir o IPv6 loopback (`localhost` resolve dual-stack).
- `deepmerge-ts` — vulnerabilidade alta transitiva do Prisma, via `overrides` no `package.json`.
- `MeterRepository.update()` apagava `extra` (credencial MQTT) quando o payload não reenviava o campo — formulário de edição do medidor nunca reenvia senha, então todo `PUT` sem isso destruía a credencial em silêncio.
- Bootstrap do `iot-simulator` marcava os devices da demo como ligados só no `SimulationStore`, sem nunca chamar `engine.powerOn()` — nenhum `DeviceRunner` rodava, então nenhum device publicava dado nenhum, em todo boot, desde sempre (causa raiz de "painel sem consumo em tempo real").

## Fase 13.6 — Correções críticas pós-go-live

> **Origem:** os quatro laudos de **2026-08-22** (pós-deploy) em `.agents/docs/` — `2026-08-22-seguranca-audit.md` (27 achados), `2026-08-22-conformidade-audit.md` (22), `2026-08-22-qualidade-audit.md` (38) e `2026-08-22-desempenho-audit.md` (31). Ver a tabela de sobreposição adicional logo abaixo da tabela de 2026-08-05.
>
> **Gate que esta fase fecha:** a demo pública já está no ar tratando dado de visitante real (IP, user-agent) desde a Fase 13.5 — os gates que a ADR-0008/ADR-0010 condicionavam ao deploy não fecharam de fato. Diferente das Fases 10/11/13 (que bloquearam o deploy *antes* de acontecer), aqui o deploy já ocorreu — a urgência é fechar a lacuna, não represar o lançamento. Continua necessária mesmo com a separação de ambientes da Fase 13.7: o Render permanece público como staging.

### Canal de comunicação com o titular, de fato funcional em produção

- **Comportamento:** o endereço de privacidade exibido em produção (Landing, Perfil, Política) resolve para um e-mail real, monitorado — não para o placeholder `privacidade@seu-dominio.com.br` que o build atual publica.
- **Cobre:** Res. CD/ANPD 2/2022 Art. 11; LGPD Art. 18 §1º. Reabre o mesmo achado que a issue #155 (Fase 11) já havia fechado no código — a falha é de configuração de deploy, não de implementação.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** `VITE_PRIVACY_CONTACT_EMAIL` definida no `render.yaml` com um endereço real, redeploy do site estático confirmado; teste (build-time ou smoke test pós-deploy) que falhe se o valor publicado for igual ao placeholder — trava mecânica, não checklist manual.
- **Depende de:** o endereço real a usar.
- **Risco/observações:** baixíssimo esforço, mesma classificação do laudo de 2026-08-05 sobre o item original: "melhor relação custo/risco removido de todo o roadmap".

### Aviso de privacidade sem autocontradição + reaceite

- **Comportamento:** a Política de Privacidade publicada não afirma duas coisas incompatíveis sobre onde os dados ficam hospedados.
- **Cobre:** LGPD Art. 6º VI, Art. 9º. `privacy-policy.md` § 5 ainda tem o bullet "Infraestrutura hospedada exclusivamente no Brasil" sobrevivente da versão 1.1, três parágrafos depois do § 4 dizer corretamente que a demo está nos EUA (Render/Neon).
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** § 5 corrigido; `CURRENT_CONSENT_VERSION` incrementada para `1.3`.
- **Depende de:** —
- **Risco/observações:** baixo — edição de texto + 1 constante. O risco é reputacional/legal por continuar publicado errado, não técnico.

### Trava de somente-leitura das contas demo estendida a toda escrita de domínio

- **Comportamento:** nenhum visitante consegue gravar dado pessoal real via conta demo — hoje a trava cobre só a entidade `User` (troca de e-mail/senha/MFA); `Property.address/city/state/zipCode` e as demais entidades de domínio ficam abertas para qualquer visitante escrever.
- **Cobre:** LGPD Art. 33-35, Art. 46, Art. 6º VII — é a premissa que sustenta a conclusão de conformidade inteira da ADR-0010 ("nenhum dado pessoal de pessoa real é armazenado"), hoje falsa na prática.
- **Priority:** P0 · **Size:** S/M
- **Critérios de aceite:** guard central (`req.user.isDemo`, aplicado uma vez no `authenticate` ou num middleware dedicado às rotas de mutação) cobrindo `property`/`area`/`device`/`meter`/`alert` — não um `if` replicado por service; teste de integração cobrindo pelo menos a escrita de `Property.address` pela conta demo, que hoje passa e não deveria.
- **Depende de:** —
- **Risco/observações:** médio — é o item de maior superfície da fase. Decidir na execução entre "somente-leitura total" (mais simples) e "permite campos sem PII, bloqueia os com PII" (mais fiel ao valor de portfólio de deixar a demo brincável).

### Privilégio do usuário de runtime do banco

- **Comportamento:** o usuário que a aplicação usa em produção não consegue executar DDL (`CREATE`, `DROP`) — hoje ele é o mesmo superusuário que roda as migrações.
- **Cobre:** OWASP A04/defesa em profundidade; DoD de `11-seguranca-infraestrutura.md` ("usuário de runtime do banco não consegue executar DDL").
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** papel `lumitrack_app` no Neon com `SELECT/INSERT/UPDATE/DELETE` + `USAGE` na sequência, sem `CREATE`, sem ownership; `DATABASE_URL` de runtime (Render) aponta pra ele; `DATABASE_URL` de migração continua no usuário administrativo; teste negativo (`CREATE TABLE t(x int)` deve falhar com o usuário de runtime), documentado no `DEPLOY.md`.
- **Depende de:** —
- **Risco/observações:** baixo-médio — mudança de infraestrutura, não de código; testar em ambiente descartável antes de aplicar no Neon de produção. O mesmo padrão entra **já correto** no provisionamento da VPS (Fase 13.7), sem precisar de correção lá.

### Backup cifrado + restauração testada

- **Comportamento:** existe um backup que, se vazado, não expõe e-mail/nome/hash de senha/IP em texto claro; e existe um registro de que já foi restaurado com sucesso ao menos uma vez.
- **Cobre:** LGPD Art. 16, Art. 46; DoD de `11-seguranca-infraestrutura.md` ("restauração de backup testada, com data registrada").
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `pg_dump | gzip | age -r <chave-pública>` (ou `gpg --encrypt`) no pipe de `deploy/backup-postgres.sh`, chave privada fora da VM; `deploy/BACKUP-RESTORE-LOG.md` novo com a data do primeiro teste de restauração.
- **Depende de:** —
- **Risco/observações:** baixo — script já existe, é inserir um passo no pipe. Mesmo script (já cifrado) reaproveitado tal e qual na Fase 13.7 para o backup da VPS.

### Housekeeping em lote (P1, dentro da mesma branch)

Itens de custo trivial, empacotados por já estarem tocando os mesmos arquivos/contexto — não justificam item próprio:

- `DEMO_PASSWORD` sai do código-fonte para env var sem default (fecha a regra + o allowlist correspondente no `.gitleaks.toml`).
- Drift de documentação viva encontrado pela auditoria de qualidade (Q-29 a Q-36): ~~indexar ADR-0011 (e, ao concluir esta fase, ADR-0012) em `03`/`04`/`07`/`.agents/docs/README.md`~~ **feito** (2026-08-23, junto da ADR-0013 — os três ADRs estão presentes nos quatro índices); corrigir "15 jobs" → 14; corrigir "um adaptador por protocolo"; listar as 4 feature flags (não 1); acrescentar ANEEL em "integrações externas" (**não** o UptimeRobot — o monitor foi removido pela ADR-0013, e `03` já reflete isso); remover a pendência já resolvida do `07`; completar os inventários de `shared/`.

**Concluída (PR #250)** — a nota acima ("não detalhada como fechamento") descrevia o momento do planejamento, anterior à execução; corrigida em 2026-08-23 junto da tabela de status, que já registrava a fase como concluída.

## Fase 13.7 — Separação de ambientes: VPS (produção) + Render/Neon (staging)

> **Origem:** decisão do usuário, 2026-08-22 — VPS (Ubuntu 24.04, no Brasil) contratada para hospedar a produção real; o ambiente Render+Neon atual é rebaixado a staging/integração, mantendo-se público. Registrada em **ADR-0012**, que retoma a conclusão de conformidade da ADR-0008 (sem operador estrangeiro, sem transferência internacional) para o ambiente de produção — a região no Brasil confirma isso — e mantém a ADR-0010 vigente com o escopo redefinido para o staging.
>
> **Gate que esta fase fecha:** existe um ambiente de produção brasileiro, sob controle próprio, servindo a branch `main`. Reaproveita quase integralmente os artefatos já versionados e nunca executados de verdade (`docker-compose.yml`, `deploy/Caddyfile`, `deploy/provision-vm.sh`, `deploy/backup-postgres.sh` — o Caminho B do `DEPLOY.md`) — a fase é executar e adaptar de Oracle-específico para VPS genérico, e plugar o fluxo de branches novo.
>
> **Assunção a confirmar na execução:** a VPS herda a mesma postura de hoje (cadastro fechado, contas sintéticas) até haver decisão explícita de abrir cadastro real.
>
> **Fluxo de branches (novo — atualiza `08-convencoes-git.md`):** `feat/fix/epic` → PR → `staging` (deploy automático no Render) → validação online → PR → `main` (deploy na VPS).

### Domínio, DNS e acesso SSH

- **Comportamento:** `lumitrack.com.br` (ou `.app.br`) resolve para o IP da VPS; acesso remoto só por chave SSH, nunca senha.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** domínio registrado (registro.br); registro `A` (e `AAAA` se houver IPv6) apontando pro IP da VPS; usuário não-root com sudo criado; autenticação por senha desabilitada no `sshd_config`; `ufw` liberando só 22/80/443.
- **Depende de:** —
- **Risco/observações:** baixo, mas é a única dependência **externa** de todo o resto — sem DNS resolvendo, o Caddy não consegue emitir certificado Let's Encrypt (desafio HTTP-01 precisa do domínio já apontando).

### Provisionamento do sistema base + Docker

- **Comportamento:** a VPS tem Docker/Docker Compose, atualizações de segurança automáticas, e nada além de 22/80/443 exposto.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `deploy/provision-vm.sh` revisado e executado (hoje escrito pensando em Oracle Cloud — remover qualquer passo específico da Oracle); Docker Engine + Compose plugin instalados; `unattended-upgrades` ativo; swap avaliado (2-4 GB como rede de segurança para Postgres+Node+simulador+Caddy simultâneos).
- **Depende de:** Domínio/SSH.
- **Risco/observações:** baixo — a VPS paga tem folga de recurso que a Oracle Always Free nunca teve; o script original foi desenhado sob restrição de 1 OCPU/6GB, aqui sobra margem.

### PostgreSQL com separação de privilégio desde o início

- **Comportamento:** o Postgres roda na própria VPS (container do `docker-compose.yml`), e a aplicação nunca se conecta como superusuário.
- **Cobre:** o mesmo achado ALTO de segurança da Fase 13.6 (usuário de runtime = superusuário) — aqui a lição já entra corrigida na fundação, não como remendo.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** dois papéis desde a primeira subida — `lumitrack` (administrativo, roda `prisma migrate deploy`) e `lumitrack_app` (runtime, sem `CREATE`, só DML) — `DATABASE_URL` do backend em produção aponta pro segundo; teste negativo de DDL documentado no `DEPLOY.md`.
- **Depende de:** Provisionamento do sistema base.
- **Risco/observações:** baixo — mais fácil fazer certo agora (banco vazio) do que migrar depois.

### Reverse proxy, TLS e host canônico

- **Comportamento:** `https://lumitrack.com.br` responde com certificado válido, renovado automaticamente; HTTP redireciona pra HTTPS; nenhum `Host` forjado passa.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `deploy/Caddyfile` ajustado pro domínio real (renovação automática via Let's Encrypt); `PUBLIC_API_ORIGIN=https://lumitrack.com.br` no `.env` de produção; header `Content-Security-Policy` do Caddy incluindo `frame-ancestors`/`base-uri`/`object-src` (as 3 diretivas que a tag `<meta>` do SPA não cobre); `curl -I` confirma HSTS.
- **Depende de:** Domínio/DNS resolvendo; PostgreSQL provisionado.

### `.env` de produção e paridade com os controles críticos da Fase 13.6

- **Comportamento:** a VPS sobe com a mesma postura de segurança/conformidade que a Fase 13.6 fixou no Render — não uma versão nova a auditar do zero.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `REGISTRATION_ENABLED=false`, `DEMO_LOGIN_ENABLED=true`, `VITE_PRIVACY_CONTACT_EMAIL` real, trava de somente-leitura das contas demo (já existe no código desde a 13.6, é só configuração), `IOT_ALLOWED_HOSTS=localhost` (a execução provou que `127.0.0.1/32`, previsto aqui, **não funciona**: dentro do container "localhost" resolve IPv4 **e** IPv6, e um CIDR só de IPv4 deixa o `::1` de fora — a checagem SSRF nega a conexão do medidor); **cinco chaves de cifra geradas novas** — nunca as do Neon/Render; `CORS_ORIGIN`/`PUBLIC_API_ORIGIN` com o domínio real.
- **Depende de:** Reverse proxy; separação de privilégio do banco.
- **Risco/observações:** reaproveitar chave de outro ambiente é o erro mais caro e mais fácil de cometer aqui — checklist explícito no `DEPLOY.md`.

### Backup cifrado, testado, desde o primeiro dia

- **Comportamento:** existe backup automático do Postgres da VPS, cifrado, com uma restauração já comprovada.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `deploy/backup-postgres.sh` (já existe, já cifrado desde a Fase 13.6) + timer `systemd` agendado; restauração testada uma vez num banco descartável; `deploy/BACKUP-RESTORE-LOG.md` com a data.
- **Depende de:** PostgreSQL provisionado.

### Seed e verificação ponta a ponta

- **Comportamento:** a produção funciona de verdade — login demo entra, painel mostra potência ao vivo, alerta dispara.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `db:seed:demo` executado; simulador co-locado publicando; SSE funcionando através do Caddy — aqui não deveria ter o problema de rewrite que o Render teve (é reverse proxy de verdade, não static-site rewrite), mas testar explicitamente.
- **Depende de:** `.env` de produção; reverse proxy.

### Branch `staging` e replumbing de CI/CD

- **Comportamento:** o fluxo de duas branches funciona ponta a ponta — PR de feature vai pra `staging`, valida no Render, promove pra `main`, sobe na VPS.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Branch `staging` criada a partir de `main`, protegida contra push direto (mesma regra de `main`).
  - Render reconfigurado: branch de auto-deploy passa de `main` para `staging`.
  - `ci.yml` roda em PR para `staging` **e** para `main`.
  - `08-convencoes-git.md` atualizado: "Base: `staging`, salvo o PR de promoção `staging`→`main`".
  - Deploy em `main` → VPS: **manual no início** (`git pull && docker compose up -d --build` via SSH, documentado passo a passo no `DEPLOY.md`) — automação via GitHub Actions com SSH fica registrada como item futuro (P2), não bloqueia esta fase.
- **Depende de:** VPS funcionando ponta a ponta (itens anteriores).
- **Risco/observações:** baixo tecnicamente, mas muda o hábito de trabalho — vale um teste real (uma branch de feature pequena passando pelo fluxo completo) antes de considerar a fase fechada.

### Documentação

- **Comportamento:** `DEPLOY.md`, `04-tech-stack.md` e `03-arquitetura.md` descrevem o par de ambientes real, não mais "Caminho A vigente / Caminho B futuro".
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** `DEPLOY.md` reescrito com a VPS como produção; `04-tech-stack.md` com os dois ambientes e suas URLs; `07-decisoes-em-aberto.md` recebe a ADR-0012 na lista de resolvidas.
- **Depende de:** todos os itens anteriores.

## Fase 14 — Conformidade P1: formalizar a postura permanentemente demo + monitor externo (P1)

**Rescopada em 2026-08-23 pela [ADR-0014](adr/0014-ambientes-permanentemente-demonstracao.md).** O escopo original desta fase (retenção de `MeterReading`/`AlertTriggerEvent`/`MfaBackupCode`/`TariffFlagHistory` por titular, export DSAR completo, base legal formal por operação, reaceite de consentimento, DPA de Render/Neon/VPS, SCC do staging) foi desenhado assumindo que a produção do LumiTrack poderia um dia operar com titular real. O dono do projeto decidiu que **os dois ambientes publicados (VPS produção + Render/Neon staging) nunca vão tratar dado real de titular — é permanentemente demonstração.** Isso reduz a fase a formalizar essa decisão e fechar a documentação de conformidade em torno dela, em vez de executar o trabalho operacional que só se justificaria havendo titular real.

Escopo atual:

- **ADR-0014** registrada: os dois ambientes são declarados permanentemente demonstração; o risco residual já existente (registro de acesso de visitante no staging, sem SCC) é assumido explícita e permanentemente; `REGISTRATION_ENABLED` passa a ter default `false` no código (fail-closed); abrir cadastro real um dia exigiria uma `auditoria-conformidade` completa antes de `REGISTRATION_ENABLED=true` — não está planejado.
- **ROPA reescrito** — corrige a autocontradição que o laudo de 2026-08-22 apontou (7 operações afirmavam "sem operador, sem transferência internacional" enquanto a tabela de operadores lista Render/Neon nos EUA); passa a declarar os 3 operadores (VPS, Render, Neon) com DPA/SCC deliberadamente não celebrados, por decisão permanente, não por pendência.
- **RIPD reavaliado** — risco 6.2 (credencial de medidor em claro) fechado (issue #182, já corrigido); risco 6.3 (transferência internacional) passa de "a reavaliar" para "aceito permanentemente"; risco 6.1 (retenção de `MeterReading`) reclassificado para a Fase 15 como questão de armazenamento/performance, não mais conformidade; 6.4/6.5 (base legal, DSAR) deferidos pela ADR-0014.
- **`09-conformidade-legal.md` e `privacy-policy.md`** atualizados para não sugerir mais uma trajetória "ainda não, mas em breve" rumo a titular real — a ressalva jurídica de completar o documento antes de operar com dado real passa a valer para quem fizer **fork**, não para o roadmap deste projeto. `CURRENT_CONSENT_VERSION` incrementada (1.4 → 1.5).
- **Monitor externo de disponibilidade para a produção — decidido ([ADR-0015](adr/0015-monitor-externo-producao-vps.md)).** Reaproveita o raciocínio de conformidade da ADR-0011 (ping não-autenticado em `/health` não configura transferência internacional), verificado no código (`app.ts`: sem auth, sem PII, sem log de acesso) antes de reaplicar a conclusão. `deploy/Caddyfile` passou a expor `/health` (antes só `handle /api/*`, com `/health` caindo no fallback do SPA). Falta só ação do usuário fora do repositório: aplicar a mudança em produção (deploy) e criar o monitor externo (ex.: UptimeRobot) apontando para `https://lumitrack.app.br/health`.

**Fora de escopo, deferido pela ADR-0014 (não reaberto sem decisão nova):** DPA de Render/Neon/provedor da VPS; SCC do staging; retenção de dado pessoal por titular; export DSAR completo; atribuição formal de base legal; reaceite de consentimento via `consentVersion`.

**Não coberto por esta fase, achado próprio (issue #269 reaberta):** guarda de registros de acesso (Marco Civil Art. 15) — `audit_logs` (730 dias) cobre eventos de autenticação/CRUD, **não** o conjunto de registros de acesso à aplicação (`pinoHttp` vai para stdout sem retenção garantida). Diferente do resto desta fase, o titular aqui é o visitante real — não depende de cadastro fechado, então a ADR-0014 não resolve isso sozinha. Correção registrada em `.agents/log/CHANGELOG.md` (revisão de código do PR #274).

**Fechamento (2026-08-24):** entregue nas 3 sub-issues que sobraram do rescopo (#260 ROPA, #261 RIPD, #265 monitor externo), épico #259, branch `epic/259-governanca-dados-ropa-ripd-dpa`, PR #274. **Fecha a Fase 14.** A fase não teve redução de escopo durante a execução — o escopo já tinha sido reduzido *antes* dela começar, pela ADR-0014, que fechou #262/#263/#264 (DPA/SCC) sem objeto. Duas observações que não cabem em nenhuma sub-issue:

- **Duas ações permanecem pendentes, ambas fora do repositório e ambas do usuário** (ADR-0015): aplicar o `deploy/Caddyfile` novo na VPS de produção (deploy + restart do Caddy) e criar o monitor externo apontando para `https://lumitrack.app.br/health`. A fase é dada por concluída porque tudo que é código e documentação está entregue e mesclado — o mesmo critério que fechou a Fase 13.5 com itens operacionais em aberto. Até a primeira ação acontecer, `/health` continua devolvendo o HTML do SPA em produção e o monitor não teria o que vigiar.
- **Duas issues de conformidade P1 ficam abertas sem fase atribuída, por decisão do usuário:** #272 (correções do `RUNBOOK_INCIDENTES.md` — prazo em dobro do regime de pequeno porte, canal vigente da ANPD, guarda de 5 anos incluindo incidentes não comunicados) e #269 (guarda de registros de acesso, Marco Civil Art. 15). Nenhuma das duas é resolvida pela ADR-0014 e nenhuma bloqueia a Fase 15; serão alocadas quando houver uma próxima fase de conformidade a detalhar.

## Fase 15 — Desempenho: instrumentação, índices, multiplicadores e infraestrutura (P1)

**Entrega (milestone):** `Conformidade P1, desempenho e robustez`

Remediação dos achados de desempenho de 2026-08-22 (6 Alto · 13 Médio · 12 Baixo), na ordem de ataque que o próprio laudo sugere: medir, depois desligar o que cresce sozinho, depois reduzir o custo unitário, depois eliminar a multiplicação. Nenhum RF novo.

**Três correções de premissa em relação ao parágrafo-objetivo que esta seção substitui**, apuradas no detalhamento de 2026-08-24:

1. **O objetivo anterior afirmava que o laudo isentava de medição prévia tanto a compressão HTTP quanto o pool de conexões. Não é o que o laudo diz.** A §6 isenta apenas **A-05** (compressão/cache — "configuração ausente, não trade-off"); **M-12** (pool) aparece na tabela da mesma §6 *exigindo* medição (`pool.totalCount`/`idleCount`/`waitingCount` durante um flush do minuto) e na §7 item 7, entre os "só com número na mão". O pool foi reposicionado como P2 dependente da instrumentação.
2. **Não existe volume para medir.** A produção na VPS subiu em 2026-08-23 — são ~1–2 dias de `meter_readings`, e o staging hiberna por desenho desde a ADR-0013. `EXPLAIN` nesse volume responde "seq scan" para tudo e não decide nada. Por isso a instrumentação **inclui geração de massa sintética** num banco descartável: sem isso a fase mede o nada e otimiza no escuro.
3. **A premissa do A-04 (retenção) mudou de lugar, não de tamanho.** O laudo elevou o achado a Alto por causa do teto de 0,5 GB do Neon com o keep-alive mantendo tudo acordado. A ADR-0013 removeu o keep-alive e a ADR-0012 moveu a produção para a VPS, onde `docker-compose.yml` roda `postgres` + `simulator` com `restart: unless-stopped` — o acúmulo de ~15.840 linhas/dia agora é no disco da VPS, não contra o teto do Neon. Continua real; deixou de ter data de validade curta.

A retenção de `meter_readings` (issues #236/#267) é escopo próprio desta fase desde a ADR-0014 — deixou de ser conformidade (sem titular real, sem prazo LGPD a cumprir) e passou a ser questão de armazenamento/performance.

### Instrumental de medição de banco + massa sintética

- **Comportamento:** passa a ser possível responder com número, e não com opinião, quantas queries cada requisição faz e quanto custa cada agregação sobre volume realista.
- **Cobre:** decide A-01, A-02, A-03, A-04, M-02, M-11, M-12 (laudo de desempenho 2026-08-22, §6).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** `pg_stat_statements` habilitado no Postgres da VPS e no banco local; script que gera N meses de `meter_readings` sintéticas num banco descartável, com o mesmo perfil do simulador (11 medidores × 1.440 linhas/dia); `EXPLAIN (ANALYZE, BUFFERS)` de `findAggregated` e `countBuckets` (`consumption.repository.ts`) sobre 1 ano de dados de 1 medidor; `prisma.$on('query')` atrás de flag de ambiente, contando queries por requisição de `/api/alerts` e `/api/consumption`; `pool.totalCount`/`idleCount`/`waitingCount` logados durante um flush do `MinuteRollupScheduler`; `pg_total_relation_size('meter_readings')` e taxa de crescimento/dia medidos na VPS. Consolidado em `.agents/docs/{DATA}-baseline-desempenho.md`.
- **Depende de:** —
- **Risco/observações:** o log de query **não pode ir para produção ligado** — `prisma.$on('query')` em caminho quente vira o próprio gargalo. Flag desligada por padrão, fail-closed, no mesmo padrão das demais variáveis de ambiente do `env.ts`.

### Compressão HTTP + cache de assets

- **Comportamento:** bundle e JSON passam a trafegar comprimidos nos dois ambientes; assets com hash de conteúdo são servidos do cache em vez de revalidados a cada carregamento.
- **Cobre:** A-05.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `encode zstd gzip` no bloco do site do `deploy/Caddyfile`; `@static path /assets/*` com `Cache-Control: public, max-age=31536000, immutable` (seguro — o Vite gera nome com hash); `compression()` no Express **antes das rotas**, com `filter` excluindo `/api/iot/stream`; teste garantindo que o SSE continua entregando chunk a chunk; `curl -H "Accept-Encoding: gzip,br" -I` contra os dois ambientes confirmando o cabeçalho.
- **Depende de:** —
- **Risco/observações:** único item da fase que não depende da instrumentação — o laudo o isenta explicitamente. O risco real é comprimir SSE e quebrar o streaming (o buffer de compressão segura o chunk); por isso o filtro tem teste próprio, não confiança.

### Índices de FK

- **Comportamento:** nenhuma mudança visível ao usuário; as travessias de posse e as cascatas `ON DELETE` deixam de fazer seq scan.
- **Cobre:** A-01, B-05.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** `@@index([userId])` em `Property` e `Alert`; `@@index([distributorId])` em `Property`; `@@index([propertyId])` em `Area`; `@@index([areaId])` em `Device`; índice de suporte ao expurgo em `MeterReading.minuteStart` isolado. Migração puramente aditiva e reversível; `EXPLAIN` de `resolveUserMeterIds` antes e depois sobre a massa sintética, anexado à issue.
- **Depende de:** Instrumental de medição.
- **Risco/observações:** o Prisma Migrate cria a *constraint* de FK mas não o índice no PostgreSQL (difere do MySQL) — é a razão de nenhuma dessas colunas estar indexada hoje, confirmada na varredura das migrações.

### Retenção de `meter_readings` e das outras três entidades

- **Comportamento:** o banco para de crescer indefinidamente; `PurgeSummary` ganha uma entrada por entidade nova.
- **Cobre:** A-04 etapa 1 · issues #236, #267.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** `RetentionService` estendido para `MeterReading`, `AlertTriggerEvent`, `MfaBackupCode` e `TariffFlagHistory`, cada uma com seu `DATA_RETENTION_*_DAYS` em `env.ts` (nunca hardcoded, mesmo padrão das quatro já cobertas); prazo de `MeterReading` decidido a partir do crescimento real medido na instrumentação; `RIPD.md` §3.3 atualizado com o resultado; testes por entidade no padrão de `retention.service.test.ts`; `RetentionPurgeScheduler` sem mudança de contrato para as entidades já cobertas.
- **Depende de:** Instrumental de medição; Índices de FK (índice de suporte ao expurgo).
- **Risco/observações:** as duas issues foram reescritas na criação do épico #275 (removido o apoio jurídico e a política de conta inativa, sem objeto sem titular real). **#236 concluído (2026-08-24):** prazo decidido em **365 dias**, com o crescimento real medido em #276 (~2 GiB/ano, teto conhecido e estável) — `RIPD.md` §3.2/§3.3 atualizados com a decisão final. Falta só #267 implementar `DATA_RETENTION_METER_READING_DAYS=365` e estender o `RetentionService`.

### Cache in-process de bandeira tarifária e distribuidoras

- **Comportamento:** o custo por requisição de consumo cai sem mudar nenhuma resposta.
- **Cobre:** M-03.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** `TariffFlagConfig` e o catálogo de distribuidoras servidos de cache em processo, com invalidação amarrada ao job de sincronização da ANEEL; teste de que a mudança de bandeira propaga sem reiniciar o processo.
- **Depende de:** Instrumental de medição.
- **Risco/observações:** elimina 2 das 6–8 queries de *cada* chamada de consumo — o ganho é multiplicativo sobre o fan-out, e é a razão de vir antes dos itens que atacam o fan-out em si.

### `resolveRootProperty` / `resolveMeterTarget` em uma query

- **Comportamento:** a resolução de posse deixa de custar até 3 round trips sequenciais.
- **Cobre:** M-11.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** `include` aninhado no lugar dos lookups encadeados device → area → property; contagem de queries por requisição medida antes e depois; **teste dedicado de `resolveRootProperty`** entregue junto.
- **Depende de:** Instrumental de medição.
- **Risco/observações:** `resolveRootProperty` é a primitiva central de autorização de posse e hoje não tem cobertura dedicada — o teste que a Fase 15.5 prevê é **antecipado para cá**, não deixado para depois. Refatorar sem rede uma primitiva de autorização troca risco de performance por risco de segurança, que é o pior negócio possível.

### N+1 de `AlertService.findAll` + `enabledCount` no envelope

- **Comportamento:** listar alertas deixa de custar até 124 queries por página; a `AlertsPage` para de fazer uma segunda listagem só para contar um KPI.
- **Cobre:** A-02, B-08.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** `resolveMeterTarget` resolvido em lote (`findMany({ where: { id: { in: meterIds } } })` + `Map<meterId, target>`) ou `include` aninhado único; `enabledCount` exposto no envelope paginado (ou `GET /api/alerts/stats`); `AlertsPage` passa a consumir esse campo e a segunda chamada `useAlerts(1, 31)` é removida; contagem de queries por requisição medida antes e depois.
- **Depende de:** Instrumental de medição; `resolveRootProperty`/`resolveMeterTarget` em uma query.
- **Risco/observações:** a amplificação real vem do `RealtimeContext`, que invalida `queryKeys.alerts.all` a **todo** evento `alert-firing` — ~150 queries por episódio, por aba aberta. Sem este item, cada alerta que dispara é uma tempestade de queries.

### Endpoint batch de consumo

- **Comportamento:** o painel e as páginas de propriedade/área param de disparar uma requisição por filho e passam a resolver a comparação inteira numa chamada.
- **Cobre:** A-03.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:** `GET /api/consumption/summary?targetType=&ids=&granularity=` resolvendo em 1 requisição e 1 query com `GROUP BY "meterId", bucket`; validação Zod na borda incluindo teto de itens em `ids`; **autorização de posse verificada por id da lista**, não só para o primeiro; adoção nos três pontos de fan-out (`PropertyComparisonSection`, `PropertyDetailsPage`, `AreaDetailsPage`); o `pageSize: 3` que existe só para não colidir `queryKey` desaparece junto.
- **Depende de:** Instrumental de medição; cache in-process; `resolveRootProperty`/`resolveMeterTarget` em uma query.
- **Risco/observações:** maior ganho da fase e maior superfície — **endpoint novo é superfície de autorização nova**, não só de performance. Se ficar grande demais na execução, quebrar em "endpoint + testes" e "adoção no frontend"; é o único item L da fase e a trava de tamanho do `06` se aplica.

### `countBuckets` com `COUNT(*) OVER ()`

- **Comportamento:** paginar consumo deixa de custar uma segunda varredura agregada idêntica.
- **Cobre:** M-02.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** contagem obtida via window function na própria `findAggregated` em vez da subquery duplicada de `countBuckets`; resultado idêntico ao atual verificado por teste; `EXPLAIN` antes e depois.
- **Depende de:** Instrumental de medição.
- **Risco/observações:** classificado pelo laudo como "só com número na mão" — se a medição mostrar que a segunda varredura é barata no volume real, o item vira YAGNI e é fechado com justificativa, não implementado por ritual.

### Pool de conexões explícito

- **Comportamento:** o pool passa a ter tamanho e timeout deliberados em vez de default implícito.
- **Cobre:** M-12.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** `max`, `connectionTimeoutMillis` e `idleTimeoutMillis` configurados no `PrismaPg` (`shared/database/prisma.ts`, hoje instanciado só com `connectionString`), vindos de `env.ts`, dimensionados pelo número medido na instrumentação — não por chute.
- **Depende de:** Instrumental de medição.
- **Risco/observações:** dimensionar pool sem medir troca um default razoável por um número inventado. É por isso que é P2 e depende da medição, ao contrário do que o objetivo anterior desta fase afirmava.

**Fora do escopo desta fase, com destino:**

| Achado | Destino | Por quê |
|---|---|---|
| A-06 (React Compiler), M-04 (code-splitting), B-02, B-07, B-11, B-12 | **Fase 17** | Já é o escopo declarado da 17 — e o baseline de bundle/render (`rollup-plugin-visualizer`, React DevTools Profiler) vai junto, para medir e corrigir na mesma fase |
| M-01, M-05, M-06, M-07, M-09, M-13 | **Fase 16** | Worker IoT e simulador, escopo declarado da 16 |
| A-04 **etapa 2** (rollup materializado por hora/dia) | **Adiado, com gate** | Tabela/componente novo exige ADR (`03-arquitetura.md`). Só se `findAggregated` sobre 1 ano medido estourar o orçamento de latência — senão a etapa 1 sozinha resolve e o resto é YAGNI |
| M-10 (export LGPD sem limite, PDF síncrono) | **Adiado sem fase** | Sem titular real (ADR-0014), o export não tem volume que justifique o trabalho |
| B-01, B-03, B-04, B-06, B-09, B-10 | **Fase 18** | Polimento de baixo impacto |

**Justificativa de sequenciamento (o que não é óbvio):** a compressão vem antes de tudo apesar de não ser o maior ganho, porque é a única coisa da fase que não depende de medição e entrega no primeiro dia. Os índices e o expurgo vêm antes de cache, N+1 e endpoint batch porque são o que impede o custo de **crescer** — otimizar query antes de indexar mede o cenário errado e leva à conclusão errada sobre o que otimizar depois.

**Fechamento (2026-08-26):** os 10 itens da fase entregues em três branches. **Épico #275** (fundação — instrumental de medição #276, compressão HTTP + cache #277, índices de FK #278, retenção de `meter_readings` e as outras três entidades #236/#267), branch `epic/275-fundacao-desempenho`, PR #286. **Épico #279** (redução de custo unitário — cache in-process de bandeira/distribuidoras #280, `resolveRootProperty`/`resolveMeterTarget` em uma query #281, N+1 de `AlertService.findAll` + `enabledCount` #282, endpoint batch de consumo #283), branch `epic/279-reducao-custo-unitario`, PR #287. **Issues avulsas #284/#285** (`countBuckets` via `COUNT(*) OVER ()` e pool de conexões explícito — as duas P2, sem épico próprio, dependentes do instrumental do #275), branch `perf/284-285-countbuckets-pool-conexoes`, PR #288. **Fecha a Fase 15.**

- Nenhum item da fase virou YAGNI na execução — `countBuckets`/`COUNT(*) OVER()`, o único candidato explicitamente sinalizado como "só com número na mão", mediu ~3,4× mais rápido e ~8,4× menos buffer, então foi implementado.
- **Achado próprio da revisão de código do PR #288, issue nova sem fase atribuída:** #289 (`statement_timeout`/`query_timeout` explícito no pool — a outra metade do controle P1 do `11-seguranca-infraestrutura.md` sobre exaustão de conexões, que o #285 só cobriu pela metade). Não bloqueia a Fase 15 nem tem medição própria feita ainda; mesmo tratamento dado a #269/#272 ao fim da Fase 14 — fica em aberto até uma fase de robustez/infra futura reivindicá-la.

## Fase 15.5 — Enforcement de qualidade + comentários de rastreabilidade

**Entrega (milestone):** `Conformidade P1, desempenho e robustez` (mesma milestone da Fase 15 — fecha com ela).

> Mesmo raciocínio que já colocou a Fase 12 antes das Fases 16–18: fechar a lacuna entre o que os padrões declaram enforçado e o que a ferramenta de fato verifica, **antes** que mais código complexo (Fase 16, Fases 19–22) se acumule por trás de travas que não travam.
>
> **Correção de premissa em relação ao parágrafo-objetivo que esta seção substitui (detalhamento de 2026-08-26):** o objetivo anterior listava "teste de `resolveRootProperty` (hoje sem cobertura dedicada)" como parte do escopo. Não é mais verdade — o critério de aceite do item `resolveRootProperty`/`resolveMeterTarget` em uma query da Fase 15 (issue #281) já antecipou esse teste, entregue em `backend/src/shared/targetResolution.test.ts` (6 casos, PROPERTY/AREA/DEVICE × happy-path/`NotFoundError`). **Este item sai do escopo da 15.5.** Os números do laudo de qualidade de 2026-08-22 também mudaram ao medir de novo agora: comentários de rastreabilidade eram ~310/192 arquivos, hoje são 266 ocorrências em 159 arquivos nos 4 diretórios `src/` dos pacotes (+59 ocorrências em 17 arquivos fora de `src/`, se o épico incluir esse escopo auxiliar); arquivos com regra de complexidade desligada eram 54, hoje são 57 (48 frontend, 7 backend, 2 `iot-simulator/ui`).

### JSDoc real: instalar `eslint-plugin-jsdoc` ou corrigir o `06`

- **Comportamento:** nenhum para o usuário final — ferramenta de qualidade interna.
- **Cobre:** Q-04 (laudo de qualidade 2026-08-22, Alta) — fecha a lacuna entre o `06` (afirma "`eslint-plugin-jsdoc` valida presença e forma dos blocos em exports públicos") e a realidade: o pacote não consta em nenhum dos 5 `package.json` nem em nenhuma `eslint.config.js`.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Medir primeiro (mesmo princípio "meça antes de otimizar" já aplicado na Fase 15): contar quantos exports públicos hoje não têm bloco JSDoc, por pacote, antes de decidir a severidade da regra.
  - `eslint-plugin-jsdoc` instalado nos 4 `package.json`; `jsdoc/require-jsdoc`/`require-param`/`require-returns` configuradas em cada `eslint.config.js`, escopadas a exports públicos (classes, funções/métodos exportados de `service`/`repository`/`controller` — não cada helper interno, para não gerar ruído desproporcional ao valor).
  - Débito pré-existente tratado no mesmo padrão já usado para a regra de complexidade: override explícito e catalogado por arquivo, nunca a regra inteira desligada globalmente — se o volume for grande, abre o mesmo tipo de issue de acompanhamento que a #168 já é para complexidade.
  - Se a medição mostrar que o custo de anotar o débito existente é desproporcional ao valor imediato, a alternativa é corrigir o `06` para não afirmar o que a ferramenta não faz — decisão a registrar no fechamento desta fase, não assumida agora.
- **Depende de:** —
- **Risco/observações:** baixo tecnicamente (config), mas é a mesma armadilha da regra de complexidade: ligar a regra `error` sem debitar o legado quebra o build inteiro no primeiro commit.

### Complexidade: teto decrescente com prazo (issue #168) em vez de `off` puro

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** issue #168 (aberta na Fase 12), débito de complexidade real em **57 arquivos** (número atualizado — o laudo antigo dizia 54: 47 frontend, 5 backend, 2 simulador).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Substituir os overrides `"off"` por um teto acima do valor real de cada arquivo hoje, mas abaixo do desligamento total, com uma data/fase de revisão registrada no próprio comentário do override (ex.: "teto 25 até a Fase 18, então reavaliar") — não fixar a refatoração em si, que é escopo das Fases 16/18.
  - `IoTConnectionManager.ts` e `consumption.service.ts` (backend) citados explicitamente por já terem fase de destino conhecida (16 e 18, respectivamente, conforme comentário existente no config) — o teto desses dois pode já refletir essa data.
  - Issue #168 atualizada com a contagem real (57, não 54) e a lista por arquivo.
- **Depende de:** —
- **Risco/observações:** baixo — é mudança de configuração, não de código; risco é só escolher um teto tão frouxo que equivale a `off` disfarçado.

### `dependency-cruiser`: regra de ciclo no backend + cobertura no frontend

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** promessa não cumprida do `03-arquitetura.md` ("sem dependência circular entre módulos... verificável por regra do dependency-cruiser"); achado Q-20 do laudo de qualidade.
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:**
  - `no-circular` adicionado a `backend/.dependency-cruiser.cjs` (hoje só tem 1 regra, `no-express-in-domain`), rodando limpo — a arquitetura já é modular, a expectativa é que entre verde.
  - `frontend/.dependency-cruiser.cjs` novo, com pelo menos a regra de ciclo e uma regra direcional equivalente (ex.: `services`/`hooks` não importar de `pages`/`components`).
  - Decidir na execução se os 2 pacotes do `iot-simulator` recebem config própria ou ficam de fora por proporcionalidade — registrar a decisão, não assumir.
  - CI (`ci.yml`) ganha o job de `depcruise` para o frontend, no mesmo padrão do `backend-lint` já existente (hoje o dependency-cruiser só roda para o backend).
- **Depende de:** —
- **Risco/observações:** baixo-médio — se houver ciclo real hoje "escondido" pela ausência da regra, corrigi-lo pode tocar imports em múltiplos arquivos; medir o tamanho real do problema faz parte do próprio item antes de estimar o esforço final.

### Type-check no pre-commit — decisão + correção do `06`

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** `06` afirma que o pre-commit roda "lint, format e type-check"; hoje o `.husky/pre-commit`/`lint-staged.config.js` roda só `eslint --fix` + `prettier --write` (`scripts/lint-staged-run.mjs`) — type-check só acontece no CI.
- **Priority:** P2 · **Size:** XS/S
- **Critérios de aceite:**
  - Decisão a tomar na execução, documentada com o porquê: (a) adicionar `tsc -b`/`tsc --noEmit` ao pre-commit, aceitando o custo de latência por commit num projeto solo; ou (b) corrigir o `06` para refletir que type-check é só gate de CI.
  - Se (a): usar build incremental (`tsconfig.tsbuildinfo`) para não pagar o custo de type-check completo a cada commit.
  - Se (b): `06-code-quality-standards.md` editado para remover a afirmação incorreta.
- **Depende de:** —
- **Risco/observações:** baixo — decisão de ergonomia de desenvolvimento, sem risco técnico em qualquer dos dois caminhos.

### ADR: padrão de acesso cross-módulo (service → repository de outro módulo)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** lacuna entre o `03-arquitetura.md` (não documenta o padrão) e o código real — 14 arquivos `*.service.ts` importam `*.repository.ts` de outro módulo diretamente (`consumption`, `simulation`, `meter-reading`, `meter`, `area`, `property`, `alert-event`, `device`, `export`).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - ADR registrando que o padrão já em uso pervasivamente (service de um módulo lendo repository de outro diretamente, incluindo os helpers compartilhados `resolveRootProperty`/`resolveMeterTarget` desenhados exatamente para isso) é o padrão sancionado — não um desvio a corrigir.
  - `03-arquitetura.md` atualizado para documentar essa regra explicitamente, com um exemplo real (`consumption.service.ts`) citado.
  - Critério negativo: o que continua proibido é service importar framework/infra de outro módulo ou pular a camada de repository (acessar Prisma direto) — a regra `no-express-in-domain` já cobre a primeira parte; não é escopo deste item recriar essa regra.
- **Depende de:** —
- **Risco/observações:** baixo — é documentação alcançando a realidade do código, não mudança de código.

### Épico: limpeza de comentários de rastreabilidade

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** regra inegociável do `06`/`CLAUDE.md` — proibição de comentário de rastreabilidade (issue/PR/achado/auditoria/Fase N/data/autor no código-fonte).
- **Priority:** P1 · **Size:** L (épico com sub-issues por módulo/pacote)
- **Critérios de aceite:**
  - Escopo confirmado: **266 ocorrências em 159 arquivos** nos 4 diretórios `src/` dos pacotes (backend 144/70 arquivos, frontend 110/79, `iot-simulator/server` 10/8, `iot-simulator/ui` 2/2). Decisão a bater na criação das issues: incluir ou não as **+59 ocorrências em 17 arquivos** fora de `src/` (`backend/scripts/`, `backend/prisma/seed-demo/`, `frontend/tests/e2e/**`, `iot-simulator/server/vitest.config.ts`).
  - Sub-issues por módulo/diretório, agrupando os menores para não fragmentar demais:
    - Backend: `auth` (31 ocorrências, maior concentração), `user` (18), `meter`+`iot` (16 cada), `export` (8); módulos com 1-4 ocorrências (`property`, `alert`, `consumption`, `tariff-flag`, `simulation`, `distributor`, `area`, `admin`, `device`, `notification`) agrupados em 1-2 sub-issues "módulos menores"; `shared`/`config`/raiz (15 arquivos) como sub-issue própria.
    - Frontend: 79 arquivos/110 ocorrências — quebrar por diretório (`components/`, `pages/`, `hooks/`, `types/`) na criação das issues.
    - `iot-simulator/server` (10/8) e `iot-simulator/ui` (2/2): 1 sub-issue cada, dado o volume pequeno.
  - **Cada sub-issue exige revisão manual linha a linha antes de remover** — um grep automatizado gera ruído real (12 falsos positivos confirmados na medição de 2026-08-26: cor hex capturada por `#\d+`, data de exemplo em docstring de formatação, "auditoria" como termo de domínio/trilha de auditoria do sistema, não laudo). Nada de `sed` em massa.
  - `TODO(design)` (1 ocorrência, `AboutPage.tsx`) preservado — é categoria própria do kit, não rastreabilidade.
  - Cada comentário removido some ou vira comentário funcional (explica o quê/como/por quê) — não é "apagar tudo", é diferenciar rastro (proibido) de contexto funcional (permitido) linha a linha.
- **Depende de:** nenhuma dependência técnica com os itens de enforcement acima — pode rodar em paralelo. Ordem sugerida (não obrigatória): depois de fechar as configs de enforcement, para as sub-issues já nascerem sob as travas novas.
- **Risco/observações:** maior item da fase em volume, mas risco técnico baixo (é remoção/reescrita de comentário, não lógica) — o risco real é humano: decidir mal o que é "rastro" vs. "contexto funcional" em massa. Por isso a revisão linha a linha é critério, não sugestão.

## Fase 16 — Worker IoT: robustez, estrutura e cobertura

**Entrega (milestone):** `Robustez e Polimento` (nova — cobre as Fases 16, 17 e 18; fecha antes da maior expansão de domínio do roadmap, a Fase 19).

> **Correção de premissa em relação ao parágrafo-objetivo que esta seção substitui (detalhamento de 2026-08-28):** a investigação desta rodada encontrou a realidade **mais grave** do que o achado de 2026-08-22 registrava. São **8 adaptadores de protocolo**, não 6 (o stub de Profibus e o Profinet não tinham sido contados). E o mapeamento de payload dos adaptadores não-MQTT não é "ad hoc" — é **estruturalmente quebrado**: `IoTDataProcessor.isValidPayload` (`backend/src/modules/iot/iot-worker/IoTDataProcessor.ts:64-76`) só aceita `{voltage, current, powerW, powerFactor}`, formato que só o MQTT emite (por coincidência, porque bate com o payload do simulador). Modbus TCP/RTU, EtherNet/IP, Profibus, Profinet, RS232 e RS485 emitem formatos nativos (`{register, value}`, `{tag, value}`, `{db, data: number[]}`...) que a validação rejeita — **toda leitura desses 6 protocolos é descartada silenciosamente hoje** (`log.warn("Leitura inválida descartada")`). Isso eleva o item de mapeamento/schema de "estrutura" para "correção de bug ativo" e muda sua prioridade de P2 para P0.
>
> **Issue #168 (tetos de complexidade, 57 arquivos) dobrada para esta fase** por decisão do usuário em 2026-08-28 — não fazia parte da branch que fechou o resto da Fase 15.5 (#296–#299) e continuava aberta. Ver item 6 abaixo.

### 1. Fix isolado: MQTT `reconnectPeriod: 0`

- **Comportamento:** nenhum para o usuário final diretamente — mas evita o modo de falha mais caro de diagnosticar do worker: painel que parece funcionar e nunca mais atualiza.
- **Cobre:** achado de 2026-08-22, confirmado em `backend/src/modules/iot/iot-worker/protocols/MqttConnection.ts:52` — `reconnectPeriod: 0` desabilita a reconexão automática, contradizendo o comentário do `deploy/demo-entrypoint.sh:60-62` ("o cliente MQTT do backend reconecta sozinho quando o broker subir"). Contraste: o publisher MQTT do próprio simulador (`iot-simulator/server/src/mqtt/internalPublisher.ts:38`) já usa `reconnectPeriod: 1000` corretamente.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:**
  - `reconnectPeriod` do `MqttConnection` passa a ter um valor positivo (alinhado ao do simulador, 1000ms, salvo razão em contrário encontrada na execução).
  - Teste pinando o valor da opção passada ao client MQTT — mesmo padrão já usado para travar comportamento de configuração em outras partes do worker.
- **Depende de:** — (isolado, mesmo tratamento que o bug do RS-485 recebeu na Fase 12 — bug funcional confirmado não espera o resto da fase).
- **Risco/observações:** baixo — mudança de uma constante, com teste de regressão.

### 2. Caracterização + split do `ModbusTcpConnection.ts`

- **Comportamento:** nenhum para o usuário final — pré-requisito estrutural para os itens 3–5.
- **Cobre:** `backend/src/modules/iot/iot-worker/protocols/ModbusTcpConnection.ts`, 805 linhas, 7 classes num arquivo só (`ModbusTcpConnection`, `ModbusRtuConnection`, `EthernetIpConnection`, `ProfibusConnection` — stub que só lança erro —, `ProfinetConnection`, `Rs232Connection`, `Rs485Connection`); `Rs232Connection._handleSerialData` e `Rs485Connection._handleSerialData` duplicam a mesma lógica de buffering de linha.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - **Caracterizar antes de mover** (regra do skill `refatoracao`): hoje só `ModbusTcpConnection.test.ts` (116 linhas) existe, cobrindo `EthernetIpConnection` e o buffering de `Rs232Connection`/`Rs485Connection` — não cobre `ModbusTcpConnection`, `ModbusRtuConnection`, `ProfibusConnection` nem `ProfinetConnection`. Escrever teste de caracterização do comportamento atual dessas 4 classes **antes** de tocar no arquivo.
  - Split em 1 arquivo por adaptador (8 arquivos, incluindo o já isolado `MqttConnection.ts` como modelo) + `serialLineParser.ts` compartilhado, absorvendo o buffering hoje duplicado entre RS232/RS485.
  - Nenhuma mudança de comportamento neste item — verificado pelos testes de caracterização passando antes e depois do split. A correção do payload (item 3) é item separado de propósito, para não misturar refactor estrutural com bugfix no mesmo diff.
- **Depende de:** —
- **Risco/observações:** médio — é o arquivo mais complexo do worker IoT sendo movido com cobertura ainda fina; a caracterização é o que torna o risco aceitável.

### 3. Schema Zod por protocolo + correção do mapeamento de payload (bug crítico)

- **Comportamento:** os 6 protocolos não-MQTT passam a entregar leitura de verdade ao invés de serem descartados silenciosamente — pré-condição para qualquer medidor não-MQTT funcionar de ponta a ponta.
- **Cobre:** as 12 non-null assertions de `IoTConnectionManager.createConnection()` (uma por campo obrigatório por protocolo — MQTT `host!`/`port!`/`topic!`, MODBUS_RTU `address!`, ETHERNET_IP `host!`, PROFIBUS `address!`, PROFINET `host!`, RS232/RS485 `address!`) e o mapeamento real do payload nativo de cada adaptador para `{voltage, current, powerW, powerFactor}`, hoje inexistente para os 6 protocolos não-MQTT. Inclui teto de sanidade (upper bound) nos valores — `isFiniteNonNegative`/`isValidPayload` (`IoTDataProcessor.ts:60-76`) hoje só validam `Number.isFinite` e `>= 0` (fora `powerFactor`, já limitado a 0–1); não há teto superior para voltagem/corrente/potência.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Schema Zod por protocolo validando o payload nativo antes do mapeamento (substitui as non-null assertions por validação real, com erro claro se um campo obrigatório faltar).
  - Mapeamento de cada um dos 6 formatos nativos (`{register, value}`, `{port, value}`, `{tag, value}`, `{db, data: number[]}`, `{raw}` para RS232/RS485 quando a linha não é JSON) para o formato interno — decisão de execução sobre onde esse mapeamento é físico/unidade-dependente (ex.: registrador Modbus para tensão pode exigir escala) vs. onde é estrutural.
  - Teto de sanidade adicionado a `isValidPayload` para voltagem/corrente/potência, com valor plausível para instalação residencial/comercial (a definir na execução, documentado no código).
  - Teste cobrindo pelo menos um payload real de cada um dos 8 protocolos chegando íntegro em `IoTDataProcessor`, e um payload fora do teto sendo rejeitado.
- **Depende de:** item 2 (fix limpo, em arquivo por adaptador, não no monólito de 805 linhas).
- **Risco/observações:** alto valor, risco médio — é o item que efetivamente liga 6 de 8 protocolos que hoje não funcionam; o risco é mapear a unidade/escala errada de um registrador e produzir leitura plausível porém incorreta (pior que descartar, porque não é visível).

### 4. Polling robusto: reentrância por tick, timeout, backoff, reconexão

- **Comportamento:** medidor que fica temporariamente inacessível (rede lenta, timeout, queda de conexão) volta a reportar sozinho, sem intervenção manual.
- **Cobre:** hoje a reentrância só é tratada no nível de conexão (`IoTConnectionManager.start()` recusa reabrir uma conexão já registrada), não no tick do `setInterval` de cada adaptador — uma leitura mais lenta que o intervalo de polling empilha execuções concorrentes. Não há timeout no `await` das chamadas de leitura (um socket travado bloqueia o tick indefinidamente). Não há backoff nem reconexão automática se o transporte cair depois de estabelecido.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Guard de reentrância por tick em cada adaptador (skip ou fila, decisão de execução — skip é mais simples e alinhado ao padrão de polling já usado).
  - Timeout explícito envolvendo cada chamada de leitura, com erro tratado (não exceção não capturada).
  - Backoff exponencial com teto e reconexão automática ao detectar queda do transporte, mesmo espírito do fix do item 1 para o MQTT.
  - Teste cobrindo: tick sobreposto sendo descartado, timeout disparando, reconexão acontecendo após queda simulada.
- **Depende de:** item 2 (adaptadores já em arquivos próprios).
- **Risco/observações:** médio — toca o coração do worker; mitigado pela cobertura de teste do item 5 vindo logo em seguida.

### 5. Cobertura de teste dos 8 adaptadores

- **Comportamento:** nenhum para o usuário final — rede de segurança para os itens 2–4 e para mudanças futuras.
- **Cobre:** hoje só `ModbusTcpConnection.test.ts` existe, cobrindo parcialmente `EthernetIpConnection` e o buffering de `Rs232Connection`/`Rs485Connection`. Sem teste: `ModbusTcpConnection`, `ModbusRtuConnection`, `ProfibusConnection`, `ProfinetConnection`, `MqttConnection`.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Um arquivo de teste por adaptador (acompanhando o split do item 2), cobrindo pelo menos: conexão bem-sucedida, leitura válida chegando ao listener, comportamento do item 3 (payload mapeado) e do item 4 (timeout/reconexão) para aquele protocolo especificamente.
  - `ProfibusConnection` (stub que só lança erro): teste confirmando o comportamento de stub documentado, não implementação especulativa do protocolo.
- **Depende de:** itens 2, 3 e 4 (evita escrever teste que seria reescrito).
- **Risco/observações:** baixo — é teste, não mudança de comportamento.

### 6. Complexidade: tetos por arquivo (issue #168, 57 arquivos)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** issue #168 — substituir os 57 overrides `"off"` de `complexity`/`max-lines-per-function` por um teto numérico acima do valor real de hoje, com data/fase de revisão registrada no comentário. Dentro do escopo desta fase está só `IoTConnectionManager.ts` (o único dos 57 arquivos que pertence ao worker IoT); os outros 56 (48 frontend, 6 backend restantes, 2 `iot-simulator/ui`) seguem o mesmo tratamento em paralelo, sem dependência técnica com o resto da Fase 16.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - `IoTConnectionManager.ts` recebe teto refletindo o tamanho **depois** dos itens 3–4 (schema + polling robusto vão alterar esse arquivo) — medir de novo antes de fixar o número, não usar o valor pré-mudança.
  - Os demais 56 arquivos recebem teto acima do valor real medido em cada um, abaixo do que equivaleria a desligar a regra, com comentário citando a fase de reavaliação (`consumption.service.ts` já tem destino conhecido, Fase 18).
  - Issue #168 fechada com a lista final por arquivo.
- **Depende de:** item 4 (para o teto do `IoTConnectionManager.ts`).
- **Risco/observações:** baixo — mudança de configuração, não de código.

### 7. SSE: serialização única + backpressure

- **Comportamento:** o painel em tempo real continua responsivo mesmo com múltiplas abas abertas ou uma conexão lenta.
- **Cobre:** `iot-stream.routes.ts:139-143` — cada assinante SSE faz seu próprio `JSON.stringify(sample)`, ao invés de serializar uma vez e reusar entre assinantes. `res.write()` nunca verifica o retorno — sem tratamento de `drain`, um consumidor lento não é freado (backpressure ausente).
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:**
  - Serialização do payload uma vez por amostra, compartilhada entre todos os assinantes daquele evento.
  - Tratamento do retorno de `res.write()` — pelo menos detectar e desconectar um consumidor persistentemente lento, para não acumular memória em buffer.
  - Teste cobrindo múltiplos assinantes recebendo a mesma amostra sem re-serialização (verificável por contagem de chamadas a `JSON.stringify`, ou reestruturação equivalente que torne o comportamento testável).
- **Depende de:** —
- **Risco/observações:** baixo-médio — é caminho quente (toda leitura passa por aqui), mas mudança isolada ao roteamento SSE.

### 8. Simulador: coalescer notificações de snapshot

- **Comportamento:** o simulador continua respondendo com o mesmo número de devices/clientes simultâneos sem degradar.
- **Cobre:** confirmado O(D²×C) — `iot-simulator/server/src/simulation/store.ts` `recordSample()` emite 1 evento `"changed"` por device por tick (D eventos/segundo); `status.routes.ts:20-25` registra 1 listener por cliente SSE, cada um reconstruindo o snapshot completo (`store.snapshot()`, O(D)) e serializando de novo a cada evento — D eventos × C listeners × O(D) por segundo.
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:**
  - Coalescer eventos de múltiplos devices no mesmo tick numa única notificação (debounce/batch por ciclo de simulação), reduzindo para O(D) + O(C) por tick.
  - Teste cobrindo múltiplos devices atualizando no mesmo tick gerando 1 notificação por cliente, não D.
- **Depende de:** —
- **Risco/observações:** baixo — isolado ao simulador (ferramenta de dev/demo, não produto final).

### 9. `upsertMinute` em `INSERT ... ON CONFLICT`

- **Comportamento:** nenhum para o usuário final — corrige uma janela de corrida interna.
- **Cobre:** `backend/src/modules/meter/meter-reading.repository.ts:30-79` — hoje é check-then-write (`findUnique` seguido de `create`/`update` com média ponderada), padrão TOCTOU-prone. A lógica de média ponderada (documentada nas linhas 23-28, para o caso de reinício do servidor no meio do minuto) é legítima e deve ser preservada.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:**
  - Reescrito como `INSERT ... ON CONFLICT DO UPDATE`, preservando a média ponderada dentro da cláusula de conflito.
  - Testes existentes de `upsertMinute` continuam verdes sem alteração de resultado.
- **Depende de:** —
- **Risco/observações:** baixo — Prisma suporta `ON CONFLICT` via `$queryRaw` ou `upsert` nativo, dependendo de como a chave de conflito está modelada; verificar na execução qual API do Prisma cobre o caso sem SQL cru.

### 10. Issues #255, #257 e #316 (topologia de rede do simulador, script de deploy e campos do MeterForm) — Concluído

- **Comportamento:** reiniciar o `backend` sozinho não derruba a rede do `simulator`; promover `staging`→`main` deixa de ser procedimento manual de 5 comandos; MODBUS_TCP/MODBUS_RTU/ETHERNET_IP/PROFINET voltam a ser configuráveis pela UI.
- **Cobre:** #255/#257 já detalhadas com critérios de aceite completos nas próprias issues. **#316 entrou nesta mesma branch por decisão do usuário (2026-08-29)** — não fazia parte do item 10 original; nasceu como achado da revisão do PR #314 (issue #307): `MeterForm.tsx` nunca expôs os campos de `extra` que o schema do backend passou a exigir para esses 4 protocolos, tornando-os impossíveis de criar/editar pela interface.
- **Priority:** P2 (herdada de #255/#257) · **Size:** conforme as issues
- **Status:** Concluído — PR #321. #255: `docker-compose.yml` com rede própria para o `simulator` + ADR-0017. #257: `deploy/update-production.sh` novo. #316: campos de endereço por grandeza no `MeterForm.tsx` (versão utilitária provisória, `TODO(design)` — sem handoff no bundle para esses campos).
- **Depende de:** #255 antes de #257 (a automação de deploy assume a topologia de rede corrigida) — respeitado na execução.
- **Risco/observações:** validação real contra a VPS de produção fica pendente para #255/#257 (sem ambiente disponível nesta execução, como as próprias issues já registravam); #316 sem cobertura e2e contra o backend real (mocks via `page.route()`, mesmo padrão já em uso no arquivo).

## Fase 17 — Frontend: tempo real e bundle

**Entrega (milestone):** `Robustez e Polimento` (mesma das Fases 16 e 18).

> **Correção de premissa em relação ao esboço de 2026-08-24 que esta seção substitui:** o item "buffer de potência circular com downsampling, até 86.400 pontos" está desatualizado — o backend já resolveu isso (`useMeterReadingHistory.ts`/`buildDenseWindowBuckets` entregam ≤60 baldes agregados por minuto; o `useMemo` de `RealtimePowerChart.tsx` já acerta), confirmado pelo próprio achado A-06 do laudo de 2026-08-22 ("o que já melhorou"). O item 5 abaixo substitui isso pelo achado real remanescente (B-07: reconciliação do recharts sem memo). **As issues #319 e #320, abertas na mesma janela do fechamento da Fase 16, entram no escopo** (decisão do usuário, 2026-08-29) — ver itens 3 e 6.

### 1. Baseline de medição (movido da Fase 15)

- **Comportamento:** nenhum para o usuário final — mede antes de decidir, para não separar o número da correção que ele orienta.
- **Cobre:** M-04 (nenhum `manualChunks`/visualizer hoje) e A-06 (medir renders antes do React Compiler).
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:**
  - `rollup-plugin-visualizer` instalado e configurado no `vite.config.ts`, gerando relatório no build.
  - Gzip do chunk inicial registrado como baseline (documento de fechamento da fase).
  - Sessão do React DevTools Profiler ("why did this render", 60s no Painel) gravada, com contagem de renders de `Header.tsx`, `MeterSection.tsx` e `RealtimeChartCard.tsx` como baseline.
- **Depende de:** —
- **Risco/observações:** baixo — é só instrumentação, sem mudança de comportamento.

### 2. React Compiler habilitado

- **Comportamento:** nenhum direto — mas é o que resolve a maior parte dos itens seguintes por baixo, conforme ordem de recomendação do laudo.
- **Cobre:** achado A-06 (`RealtimeContext.tsx` mistura `readingsByMeterId`/`isConnected` num único `value` recriado a cada render; todo consumidor de `useRealtime()` re-renderiza a 1Hz) — recomendação (1) do laudo.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - `babel-plugin-react-compiler` instalado e configurado via `@vitejs/plugin-react` no `vite.config.ts`; `eslint-plugin-react-compiler` ativado (formaliza o gate — o lint já era compiler-clean, mas nada verificava isso).
  - Build, lint e suíte de testes existente permanecem verdes.
  - Nova sessão do Profiler mostra queda mensurável de renders em `Header.tsx` (que só lê `isConnected`) comparado ao baseline do item 1.
- **Depende de:** item 1.
- **Risco/observações:** médio — primeira adoção do compiler no projeto; risco de memoização incorreta em algum componente não coberto por teste. Mitigado por comparar comportamento antes/depois via a suíte existente.

### 3. Separar `RealtimeContext` em conexão/leituras + fallback REST (fecha #319)

- **Comportamento:** o card "Potência agora" e a seção "Medidor" mostram a última leitura conhecida mesmo quando o SSE ainda não entregou o primeiro evento (hoje ficam em "sem leitura" indefinidamente).
- **Cobre:** issue #319 (prioridade alta) + achado A-06. Arquivos: `RealtimeContext.tsx`, `useLiveMeterReading.ts`, `MeterSection.tsx`, `DeviceDetailsPage.tsx`.
- **Priority:** P1 (herda a prioridade alta da issue — é bug de comportamento visível, não só desempenho) · **Size:** M
- **Critérios de aceite:**
  - `RealtimeConnectionContext` (`isConnected`) e `RealtimeReadingsContext` (`readingsByMeterId`) separados; `Header.tsx` passa a consumir só o de conexão.
  - `MeterSection`/`DeviceDetailsPage` buscam a leitura mais recente via REST quando ainda não há entrada em `readingsByMeterId` para aquele medidor, e trocam para o valor do SSE assim que chegar (confirmar na execução se já existe endpoint reutilizável de "última leitura" ou se precisa criar um).
  - Teste cobrindo: `Header` não re-renderiza quando chega leitura de um medidor (só quando `isConnected` muda); `MeterSection` mostra valor do REST antes do primeiro evento SSE.
  - Issue #319 fechável pelos critérios acima.
- **Depende de:** item 2 (evita reconstruir a separação de um jeito que o compiler tornaria redundante).
- **Risco/observações:** médio-alto — é o item que mais toca arquivos compartilhados entre 4 telas; a existência (ou não) do endpoint REST de última leitura só se confirma na execução.

### 4. `useLiveMeterReading` sem render a cada 2s (B-02)

- **Comportamento:** nenhum direto — elimina uma segunda fonte constante de re-render nas 3 páginas que usam o hook.
- **Cobre:** `setInterval(() => setNow(Date.now()), 2_000)` incondicional (linha do hook).
- **Priority:** P2 · **Size:** XS/S
- **Critérios de aceite:**
  - `setInterval` trocado por `setTimeout` agendado para `receivedAt + 10s` (expiração exata), reagendado a cada leitura nova.
  - Teste com fake timers garantindo zero disparos enquanto a leitura está fresca.
- **Depende de:** item 3 (mesmo hook).
- **Risco/observações:** baixo.

### 5. Memoização dos gráficos de tempo real (B-07 — substitui o item desatualizado do buffer circular)

- **Comportamento:** nenhum direto.
- **Cobre:** B-07 — `RealtimePowerChart`/`ConsumptionChart` reconciliados pelo recharts a cada render mesmo com `buckets` idênticos (o `useMemo` já acerta; o problema é a falta de memo no componente).
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:**
  - Medir via Profiler se o item 2 (compiler) já eliminou o re-render redundante dos dois gráficos.
  - Só adicionar `React.memo` explícito se ainda houver reconciliação sem mudança de props após o item 2.
- **Depende de:** item 2.
- **Risco/observações:** baixo.

### 6. Corrigir retenção de cache na virada de hora (#320)

- **Comportamento:** o gráfico "Consumo em tempo real" deixa de mostrar "aguardando leituras" por ~1min na virada de hora.
- **Cobre:** issue #320 — `useMeterReadingHistory.ts`/`RETENTION_MAX_AGE_MS` e `buildDenseWindowBuckets`.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:**
  - Teste reproduzindo o bug (simulação de virada de hora).
  - Correção da causa raiz na janela de retenção/geração de baldes.
  - Teste de regressão cobrindo a virada de hora.
- **Depende de:** — (arquivos isolados dos itens 2-5, pode ser feito em paralelo).
- **Risco/observações:** baixo.

### 7. Code-splitting por rota + `manualChunks` (M-04)

- **Comportamento:** `/login` e as rotas que não usam gráfico/markdown carregam mais rápido (bundle inicial menor).
- **Cobre:** 22 rotas estáticas em `AppRouter.tsx`; `recharts` e `react-markdown`+`remark-gfm` inteiros no bundle inicial mesmo sem uso em `/login`.
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:**
  - `React.lazy`+`Suspense` nas rotas do `AppRouter.tsx`, reaproveitando um padrão de fallback (spinner/skeleton) já existente no app.
  - `manualChunks` no `vite.config.ts` isolando `recharts` e a stack markdown.
  - Relatório do visualizer mostra queda no chunk inicial comparado ao baseline do item 1.
- **Depende de:** item 1 (comparação).
- **Risco/observações:** baixo-médio.

### 8. Fechamento: re-medição

- **Comportamento:** nenhum.
- **Cobre:** fecha o baseline do item 1.
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:** novo relatório do visualizer + nova sessão do Profiler; números antes/depois registrados no "Estado final" do fechamento da fase.
- **Depende de:** todos os anteriores.
- **Risco/observações:** baixo.

### Estado final (fechamento da Fase 17)

Mesma metodologia do baseline do item 1 (`.agents/docs/2026-08-30-fase17-baseline-frontend.md`), reaplicada após os 8 itens: `ANALYZE=true npm run build` para o bundle, `<Profiler>` temporário (revertido em seguida) + backend descartável simulando 60 leituras reais de SSE em 60s para os renders de `Header.tsx`/`MeterSection.tsx`/`RealtimeChartCard.tsx` em `/propriedades/prop-1`.

**Bundle (chunk inicial, gzip):**

| Momento | Tamanho |
|---|---|
| Antes da fase (baseline, item 1) | 382,84 kB |
| Após o React Compiler (item 2) | 418,77 kB |
| **Após code-splitting + `manualChunks` (item 7, estado final)** | **103,55 kB** |

Queda de ~75% em relação ao pico pós-compiler, e ~73% em relação ao baseline original — `recharts` (`vendor-charts`, 111,65 kB gzip) e `react-markdown`+`remark-gfm` (`vendor-markdown`, 45,90 kB gzip) saíram do bundle inicial, carregados só nas rotas que os usam.

**Contagem de renders (60 leituras SSE em 60s, `/propriedades/prop-1`):**

| Componente | Baseline (sem compiler) | Pós-compiler (item 2) | Estado final (após itens 3-7) |
|---|---|---|---|
| `Header.tsx` | 64 | 4 | 4 |
| `MeterSection.tsx` | 124 | 94 | 64 |
| `RealtimeChartCard.tsx` | 189 | 10 | 9 |

`Header` e `RealtimeChartCard` já tinham despencado com o compiler sozinho (achado A-06) e seguem estáveis. `MeterSection` continuou caindo depois do compiler (94→64) — o item 4 (fim do `setInterval` incondicional de 2s) e o item 3 (contexto separado) removeram as duas fontes de re-render que não vinham de dado genuinamente novo; os ~64 renders restantes correspondem 1:1 às 60 leituras reais recebidas (a parte que só uma leitura nova pode explicar, não mais desperdício de reconciliação).

**Fechamento:** os 8 itens da fase (issues #323–#328, épico #322) estão implementados, testados e mesclados em `staging` via PR #333 (revisado pela `revisao-codigo`, com 4 bloqueios corrigidos e 5 sugestões aplicadas antes do merge). Duas falhas E2E pré-existentes de `page.clock.install()` (não relacionadas ao escopo desta fase, investigadas e confirmadas por A/B) ficaram registradas como issue própria (#329) em vez de bloquear o fechamento.

## Fase 18 — Design system, cobertura e polimento

**Entrega (milestone):** `Robustez e Polimento` (mesma das Fases 16 e 17 — fecha o milestone).

> **Detalhamento de 2026-08-30, que substitui o parágrafo-objetivo anterior.** Os números do laudo de 2026-08-22 mudaram ao medir de novo agora: valores arbitrários eram 291 em 44 arquivos, hoje são **372 em 44 arquivos** (mesmos arquivos, dívida cresceu dentro deles); hex hardcodado segue em **66 ocorrências/17 arquivos**, igual ao laudo; a paleta pré-Industry encolheu de ~15-16 para **13 arquivos**; o idioma `parseOrThrow` (Q-12) é hoje **35 repetições em 15 arquivos** (o laudo dizia 33/14 — `env.ts` entrou na contagem). O ramo morto do `UserMenu` foi confirmado por grep: `variant="header"` (default) só é exercitado por `UserMenu.test.tsx` — o único consumidor de produção é `Sidebar.tsx` com `variant="sidebar"`, desde que o menu de usuário migrou pro rodapé da Sidebar na Fase 6.
>
> **Issues abertas absorvidas por decisão do usuário (2026-08-30):** #329 (E2E `page.clock.install()` não processa corpo de SSE mockada — diferida do fechamento da Fase 17 exatamente para cá) e #318 (tetos de complexidade sem plano de redução real em `AlertsPage`/`RegisterPage` — mesmo alvo da recomendação Q-06 desta fase). Avaliadas e mantidas **fora** do escopo, com destino registrado: #315 (fator de escala Modbus/Profinet — IoT/backend, fora do escopo de design/cobertura desta fase, fica como débito próprio); #303 (JSDoc — 48 arquivos backend — já tem decisão própria da Fase 15.5/Q-04, épico grande demais para entrar de carona); #289 (`statement_timeout`/`query_timeout` no pool — infra/backend, mesmo tratamento do fechamento da Fase 15: fica em aberto para uma fase de robustez/infra futura); #302, #272, #269 (conformidade/LGPD — fora do escopo declarado da fase; #302 já tem destino explícito, adiado pela ADR-0014).

### 1. Escala de tokens (tipografia/espaçamento) no `@theme` + promoção de cor

- **Comportamento:** nenhum para o usuário final — decisão de token que destrava os itens 2–4.
- **Cobre:** Q-26 do laudo de qualidade 2026-08-22 (372 valores arbitrários/44 arquivos — o `@theme` já mapeia cor/fonte/raio/sombra, mas não a escala tipográfica e de espaçamento que o protótipo de fato usa); Q-25 parte 2 (`#3f8f52`, cor órfã do ponto "ao vivo" em 9 pontos, promovida a `--color-status-live`; as 4 cores da bandeira tarifária em `tariff-flag.types.ts:66-76`, hoje hex arbitrário puro, promovidas a `--color-flag-green/yellow/red-p1/red-p2`); Q-36 (nota do `10-design-system.md:69`, datada de 2026-08-09, subestima a dívida em ~2,5×).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Levantar no bundle (`design-system/styles.css`/`.dc.html`) a escala de espaçamento e tipografia que o protótipo de fato usa — não inventar uma nova.
  - Mapear a escala no `@theme` (`frontend/src/styles/industry.css`); `--color-status-live` e as 4 `--color-flag-*` criadas e documentadas.
  - `/design-sync` executado, refletindo os tokens novos de volta no Claude Design.
  - `10-design-system.md:69` reescrito com os números reais (372/44, 66/17) e a nota de que a dívida de espaçamento foi resolvida na raiz — não mais "~143 valores".
- **Depende de:** —
- **Risco/observações:** baixo-médio — é decisão + infraestrutura de token, a aplicação em massa é o item seguinte.

### 2. Épico: aplicar a escala nos arquivos com valor arbitrário/hex

- **Comportamento:** nenhum direto — as telas passam a usar só a escala de tokens, sem hex nem valor arbitrário entre colchetes.
- **Cobre:** os 372 valores arbitrários (Q-26, 44 arquivos) e o restante das 66 ocorrências de hex (Q-25, 17 arquivos) depois das 5 substituições mecânicas (hex com token equivalente já existente) e das cores promovidas no item 1.
- **Priority:** P1/P2 · **Size:** L (épico com sub-issues por concentração — mesmo padrão de fragmentação já usado no épico de comentários de rastreabilidade da Fase 15.5)
- **Critérios de aceite:**
  - Sub-issues por arquivo/concentração: `LandingPage` (55 valores) · `ProfilePage` (26) · `PropertyDetailsPage` (18) · `ConfirmEmailChangePage` (16) · `ResetPasswordPage` (14) · `AreaDetailsPage` (13) · `LoginPage` (12) · `ForgotPasswordPage` (12) · `RegisterPage` (11) · `MeterSection` (10) · resto (34 arquivos) agrupado por diretório.
  - `frontend/src/types/tariff-flag.types.ts:66-76` migrado para os 4 tokens `--color-flag-*` do item 1 — é o caso mais grave por ser dado, não markup.
  - Nenhuma mudança de comportamento — só substituição de valor por token/classe equivalente; conferido visualmente contra o bundle onde houver handoff.
- **Depende de:** item 1 (escala definida antes de aplicar — evita escrever o que seria reescrito).
- **Risco/observações:** maior volume de arquivos tocados da fase, mas puramente mecânico/visual — mesma classe de risco baixo do épico de comentários da Fase 15.5.

### 3. Paleta pré-Industry restante (13 arquivos)

- **Comportamento:** nenhum direto.
- **Cobre:** Q-27 — `slate-*`/`gray-*`/`amber-*` em `ConsumptionChart.tsx`, `ConsumptionTable.tsx`, `AlertRowMenu.tsx`, `AreaForm.tsx`, `AreaMenu.tsx`, `PropertyForm.tsx`, `PropertyMenu.tsx`, `DeviceMenu.tsx`, `DeviceForm.tsx`, `MeterForm.tsx`, `UserMenu.tsx`, `ReportsPage.tsx`, `PlaceholderPage.tsx` (medição atual — encolheu de ~15-16 para 13 desde o laudo).
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:** `ConsumptionChart`/`ConsumptionTable` primeiro (miolo do Histórico de Consumo, acabou de ser retrabalhado — custo marginal baixo de migrar agora); os demais 11 arquivos migrados para os tokens Industry equivalentes; `UserMenu.tsx` coordenado no mesmo PR do item 5 (mesmo arquivo).
- **Depende de:** item 1 (tokens).
- **Risco/observações:** baixo — migração já repetida 4 fases seguidas, padrão conhecido.

### 4. `.lt-live-dot` compartilhado + `LiveKpiCard` adotado nas details pages

- **Comportamento:** nenhum direto — elimina 8 cópias textualmente idênticas do bloco do ponto verde "ao vivo".
- **Cobre:** Q-13 — `PropertyDetailsPage.tsx:117`, `AreaDetailsPage.tsx:135`, `DeviceDetailsPage.tsx:132`, `LoginPage.tsx:120`, `LandingPage.tsx:174`, `LiveKpiCard.tsx:27`, `MeterSection.tsx:168`, `RealtimeChartCard.tsx:57`.
- **Priority:** P2 · **Size:** S/M
- **Critérios de aceite:** `<LiveBadge label="..." />` extraído (classe `.lt-live-dot` em `industry.css` + componente React fino); `PropertyDetailsPage`/`AreaDetailsPage`/`DeviceDetailsPage` — as 3 páginas que copiaram o padrão do `LiveKpiCard` — passam a consumir o componente central em vez de reimplementar; `LandingPage`/`LoginPage`/`MeterSection`/`RealtimeChartCard` migrados junto, já que a extração cobre os 8 pontos de uma vez.
- **Depende de:** item 1 (`--color-status-live`).
- **Risco/observações:** baixo — resolve Q-13 e parte de Q-25 no mesmo movimento, como o próprio laudo recomenda.

### 5. Remover o ramo morto do `UserMenu` (`variant="header"`)

- **Comportamento:** nenhum funcional — código morto confirmado por grep: desde a Fase 6, `UserMenu` só é montado com `variant="sidebar"` (`Sidebar.tsx:97`); o branch `variant === "header"` (o default do componente) não tem nenhum consumidor de produção — só `UserMenu.test.tsx`, que hoje valida exclusivamente o ramo morto.
- **Cobre:** achado do detalhamento desta fase (não estava em nenhum dos 4 laudos — a Fase 6 introduziu o resíduo ao migrar o trigger para a Sidebar sem remover o branch antigo).
- **Priority:** P2 · **Size:** XS/S
- **Critérios de aceite:** prop `variant` e o branch `"header"` removidos do componente; `UserMenu.test.tsx` reescrito para cobrir o único comportamento real (`sidebar`); nenhuma referência residual a `rounded-md`/`bg-slate-100`/`bg-accent rounded-full`/`focus-visible:ring-brand-500` (tokens pré-Industry do branch morto).
- **Depende de:** —
- **Risco/observações:** baixo — exclusão de código morto verificado, não refatoração especulativa.

### 6. Decisão única: `Blueprint` vs. cantos manuais

- **Comportamento:** nenhum direto.
- **Cobre:** 29 arquivos usam a classe `.blueprint` hoje, sem critério documentado no `10-design-system.md` sobre quando usá-la vs. compor o efeito de canto cortado manualmente — divergência que cresce a cada tela nova sem uma regra explícita.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** levantamento dos casos que hoje implementam o efeito manualmente (fora de `.blueprint`); decisão registrada — um critério só (ex.: `.blueprint` sempre que o elemento for um cartão/painel de destaque) — documentada no `10-design-system.md`; arquivos divergentes migrados para o critério escolhido.
- **Depende de:** —
- **Risco/observações:** baixo — decisão de convenção + migração pontual dos divergentes.

### 7. Lint anti-regressão de tokens

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** protege o investimento dos itens 1–4 — a dívida de valor arbitrário já dobrou uma vez sem trava nenhuma (143 → 291 → 372 em 3 semanas, notas de 2026-08-09 e 2026-08-22).
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** regra de lint (ESLint customizada ou equivalente) bloqueando `\[\d+(px|rem|em|%)\]` e hex de 6 dígitos em `.tsx` de produção fora de `industry.css`, com exceção catalogada por arquivo onde necessário (mesmo padrão de override explícito já usado para complexidade/JSDoc); regra rodando no CI.
- **Depende de:** itens 1–4 fechados — ligar a regra antes quebra o build no débito legado, mesma armadilha já registrada para `eslint-plugin-jsdoc` e para a trava de complexidade na Fase 15.5.
- **Risco/observações:** baixo — configuração, não código de produto.

### 8. Namespace próprio de `queryKey` para "último(s) bucket(s)"

- **Comportamento:** nenhum direto — reduz o risco de um bug de cache já visto se repetir.
- **Cobre:** `DashboardKpiRow.tsx:54-56` chama `useConsumption("PROPERTY", propertyId, "hour", 1, 3)` / `(..., "day", 1, 5)` / `(..., "month", 1, 1)` — reaproveitando o namespace `list` (paginação) da `queryKey` para um propósito diferente ("me dê os últimos N baldes"), com `pageSize` arbitrário fazendo esse papel. É a mesma classe do bug real corrigido às pressas no fechamento da Fase 4 (colisão de `queryKey` entre `PropertyComparisonSection` e `DashboardKpiRow`, resolvida alinhando `pageSize` a 3 em vez de separar por propósito).
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** nova entrada em `queryKeys.consumption` (ex.: `latest(targetType, targetId, granularity, count)`), distinta de `list`, consumida pelo `DashboardKpiRow`; teste garantindo que um consumidor "latest" e um "list" com a mesma combinação targetType/granularity/pageSize não compartilham cache.
- **Depende de:** —
- **Risco/observações:** baixo-médio — já causou 1 bug real; hoje é mitigado só por convenção (`pageSize` coincidindo), não por estrutura.

### 9. Cobertura de Alertas (RF14–RF16)

- **Comportamento:** nenhum novo para o usuário final — rede de segurança para o único mecanismo que avisa sobre consumo anômalo.
- **Cobre:** `AlertsPage.tsx` sem teste próprio — hoje só `AlertRowMenu.test.tsx` (menu de contexto) e `useAlerts.test.tsx` (hook) existem; nada cobre o fluxo de criar/editar/habilitar/excluir alerta via `AlertFormDialog`, nem a página inteira.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:** `AlertsPage.test.tsx` novo cobrindo listar, criar, editar, habilitar/desabilitar e excluir; teste de `AlertFormDialog` isolado se a página ficar grande demais para um arquivo só.
- **Depende de:** —
- **Risco/observações:** baixo tecnicamente, mas é a maior lacuna de sinal da fase — RF14–16 sem nenhum teste de fluxo até aqui.

### 10. Cobertura do cliente SSE (`appStream.ts`)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** `frontend/src/lib/sse/appStream.ts` (parsing de evento, reconexão) sem teste próprio — hoje só exercitado indiretamente via `RealtimeContext.test.tsx`.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** teste unitário do client isolado (mock de `EventSource`) cobrindo evento válido, evento malformado e reconexão.
- **Depende de:** —
- **Risco/observações:** baixo.

### 11. Cobertura do CRUD de Medidor

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** os hooks relacionados a medidor já têm teste (`useLiveMeterReading`, `useLatestMeterReading`, `useMeterReadingHistory`), mas `MeterForm`/`MeterFormDialog` (criar/editar/excluir medidor) não tem teste de fluxo.
- **Priority:** P2 · **Size:** S/M
- **Critérios de aceite:** teste cobrindo criar, editar e excluir medidor pelo formulário, incluindo os campos de `extra` por protocolo adicionados em #316 (Fase 16).
- **Depende de:** —
- **Risco/observações:** baixo.

### 12. `parseOrThrow` — eliminar as repetições (Q-12)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** Q-12 — idioma `safeParse`→`ValidationError` repetido **35× em 15 arquivos** backend (contagem atual — o laudo dizia 33/14; `env.ts` passou a repetir o padrão também).
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** `parseOrThrow<T>(schema: ZodType<T>, input: unknown): T` em `shared/validation/`; os 15 arquivos migrados; nenhuma mudança na mensagem de erro que chega ao usuário (a decisão de qual erro do Zod vira mensagem continua a mesma, só centralizada); testes de erro de validação existentes continuam verdes.
- **Depende de:** —
- **Risco/observações:** baixo — mudança mecânica, mas toca 15 arquivos de validação; a suíte existente é o critério de regressão.

### 13. Complexidade: `consumption.service.ts` (issue #168, parte prometida para esta fase)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** o override de complexidade em `backend/eslint.config.js` já cita este arquivo com destino "até a Fase 18, então reavaliar" (registrado nas Fases 15.5 e 16). Q-09 já recomenda o caminho: extrair `computeYearlyPropertyCosts()` e `resolveBucketCost()` como métodos privados de `ConsumptionService.list()` (117 linhas, 5 responsabilidades em sequência).
- **Priority:** P1 · **Size:** S/M
- **Critérios de aceite:** os 2 métodos extraídos e testados em isolamento; teto de complexidade do arquivo revisado para refletir o tamanho real pós-extração — se não sair da lista de exceção, o teto é numérico (nunca `off`) com nova data registrada no comentário; issue #168 fechada para este arquivo.
- **Depende de:** —
- **Risco/observações:** baixo-médio — é a regra de negócio de custo (RF13); extrair sem mudar comportamento é o próprio critério de aceite, verificado pelos testes existentes.

### 14. Complexidade: `AlertsPage`/`RegisterPage` (fecha #318)

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** issue #318 — os 2 arquivos frontend têm teto de complexidade sem plano de redução real, mesmo alvo da recomendação Q-06 desta fase ("mover as ~15 telas de maior valor para fora da lista na Fase 18").
- **Priority:** P2 · **Size:** S/M
- **Critérios de aceite:** sub-componentes/hooks extraídos que reduzam a complexidade ciclomática real dos 2 arquivos — não só levantar o teto; issue #318 fechável pelos critérios acima.
- **Depende de:** item 9 (cobertura de Alertas) — mexer em `AlertsPage` sem teste de fluxo antes é o mesmo risco que a Fase 16 evitou ao caracterizar antes de mover.
- **Risco/observações:** baixo-médio — extração de UI, mitigada pela cobertura do item 9 vindo antes.

### 15. Fix isolado: E2E `page.clock.install()` não processa SSE mockada (fecha #329)

- **Comportamento:** nenhum para o usuário final — infraestrutura de teste.
- **Cobre:** issue #329, registrada no fechamento da Fase 17 como "não relacionada ao escopo daquela fase, investigada e confirmada por A/B", diferida explicitamente para cá.
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:** causa raiz corrigida (mock de SSE compatível com `page.clock.install()`); as 2 falhas E2E pré-existentes voltam a passar; issue #329 fechada.
- **Depende de:** —
- **Risco/observações:** baixo — isolado à infraestrutura de teste E2E, não ao produto.

### 16. Drift de documentação viva remanescente

- **Comportamento:** nenhum para o usuário final.
- **Cobre:** Q-35 — `.agents/docs/README.md` não lista `DEPLOY.md` nem `O-Sistema-Eletrico-Brasileiro.md`; `03-arquitetura.md:107-109` inventaria `shared/` mas omite `errors/`, `targetResolution.ts`, `database/timeBucket.ts` e `test/`. (A nota do `10-design-system.md:69`, Q-36, já é critério de aceite do item 1 — não repetida aqui.)
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:** os 2 inventários completados conforme Q-35.
- **Depende de:** —
- **Risco/observações:** baixo — edição de texto.

**Justificativa de sequenciamento (o que não é óbvio):** o token (item 1) vem antes de tudo porque aplicar em massa (2–4) sem a escala definida seria escrever o que será reescrito — mesmo raciocínio já usado nas Fases 13–18 antes desta. O lint anti-regressão (7) só entra depois de 1–4 fecharem, pela mesma armadilha já vivida com `eslint-plugin-jsdoc` e a trava de complexidade na Fase 15.5: ligar a regra `error` sem debitar o legado quebra o build no primeiro commit. Os itens de cobertura (9–11), `parseOrThrow` (12) e os dois itens de complexidade (13–14, exceto a dependência de 14 em 9) são independentes entre si e do bloco de design — podem rodar em paralelo ou em qualquer ordem dentro da fase.

**Fechamento:** os 16 itens fecharam em 3 PRs. #354 (épico #334: itens 1–2, issues #336–#341 e #353 — a última fechando um achado próprio, colisão dos tokens de espaçamento com o namespace numérico do Tailwind, encontrado ao aplicar a escala). #355 (épico #335: itens 3–5, issues #342–#345). #357 (itens 6–16 remanescentes — issues #346–#351, #318, #329 — mais quatro itens que o detalhamento de 2026-08-30 tinha registrado como fora do escopo declarado da fase, mas couberam no mesmo PR por serem pequenos e independentes: #269, #272, #289, #303. #356 foi achado durante a verificação de #329 e fechado no mesmo PR, não estava em nenhum dos 16 itens originais). #302 foi fechada à parte como adiada, formalizando a decisão que a ADR-0014 já cobria — não foi implementada. #315 (fator de escala Modbus/Profinet) segue em aberto, sem destino ainda. Cada PR passou pela `revisao-codigo` antes do merge (#355 com 1 bloqueio + 7 sugestões corrigidos; #357 com 1 bloqueio + 11 sugestões, mais 3 falhas de CI resolvidas à parte). Milestone `Robustez e Polimento` (Fases 16–18) fechada.

---

## Grupo A, Mercado Livre e Tarifa Branca (Fases 19–22)

> **Origem:** `.agents/docs/O-Sistema-Eletrico-Brasileiro.md` (documento de referência do domínio) + pedido do usuário em 2026-08-05.
>
> **O tamanho real do gap.** Hoje o domínio é **exclusivamente Grupo B monômio**, e o próprio schema registra isso (`schema.prisma:86-93`: *"Grupo A (alta/média tensão, tarifa binômia) fica para uma fase futura"*). O `TariffService` calcula `kwhBilled × (tusd + te)` com **uma tarifa única, sem posto tarifário e sem demanda**; o `EnergyDistributor` guarda a tarifa como **duas colunas planas** (`tusdPerKwh`, `tePerKwh`).
>
> O que o Grupo A exige e **não existe em nenhuma camada**: subgrupos A1–AS · modalidade tarifária · demanda contratada (1 valor na Verde, 2 na Azul) · postos tarifários com calendário de feriados · demanda medida (máximo das médias de 15 min) · ultrapassagem · energia reativa excedente. E o catálogo de tarifas precisa deixar de ser duas colunas na distribuidora para virar uma tabela por (subgrupo × modalidade × posto).
>
> **Esta é a maior expansão de domínio desde o MVP** — a primeira que muda a fórmula central do produto (FNC003) em vez de acrescentar tela ou integração.

### Ponto de validação obrigatório antes de escrever cálculo

O documento de referência afirma, na linha 316, que no Mercado Livre *"a bandeira não se aplica à TE (que é negociada bilateralmente), mas se aplica à TUSD"*.

**Isso destoa do mecanismo** e não deve ser implementado sem confirmação: a bandeira tarifária existe para recompor o custo de **compra de energia** da distribuidora — custo que o consumidor ACL não tem, porque compra bilateralmente — e a TUSD é encargo de **fio**, não de energia. As duas leituras possíveis (bandeira sobre a TUSD × bandeira não aplicável ao ACL) produzem contas diferentes.

Tratado como item de spike na Fase 21, validado contra a REN vigente e registrado em ADR **antes** de qualquer linha de cálculo. Uma tarifa errada é pior que uma tarifa tardia — o produto inteiro se apoia na credibilidade desse número.

### Pré-requisito comum: requisitos e design

- **`02-requisitos.md` precisa de RFs novos.** ✅ **Resolvido em 2026-09-06.** RF25–RF36 (Grupo A/ACL/Branca) e RN17–RN28 (fórmulas binômias, postos, calendário) já estão registrados, cada um com o status `[planejado — Fase N]` correspondente.
- ~~**Nenhuma tela destas fases tem handoff de design.**~~ **Deixou de ser verdade em 2026-09-06.** O handoff `2026-09-06-lumitrack-completo` (tela `LumiTrack Home v2`, que substitui `Home` como design-alvo — ver `10-design-system.md`) já cobre: cadastro de Grupo A (subgrupo, modalidade, demanda contratada), detalhamento de conta binômia por posto, **demanda contratada ponta + fora de ponta** (Azul, Fase 20) e contrato ACL — comercializadora, volume contratado, submercado, PLD (Fase 21). Tarifa Branca (Fase 22) tem cobertura indireta via os postos horários configuráveis, compartilhados com a fundação da Fase 19. Continua valendo a regra de ausência do `10` para qualquer detalhe que a tela não especifique.

## Fase 19 — Grupo A: fundação tarifária + Horária Verde (A4)

> **Estratégia de fatiamento (decisão do usuário, 2026-08-05):** a fundação é construída **validada por uma modalidade só** — Verde no A4, o subgrupo mais comum do Grupo A, com 1 demanda contratada. Azul (2 demandas), ultrapassagem e ERE ficam para a Fase 20, reaproveitando uma fundação já exercitada por dado real em vez de projetada no vazio.
>
> É o mesmo raciocínio que a Fase 1 aplicou aos componentes Industry, e que a correção registrada lá ensinou: **cria-se a abstração quando um segundo consumidor real pede a mesma API**, não especulativamente. Aqui a fundação nasce com um consumidor real (Verde) e ganha o segundo (Azul) na fase seguinte.

### Modelo de dados: grupo, subgrupo, classe e catálogo de tarifas

- **Comportamento:** nenhum diretamente — é a mudança estrutural que habilita todo o resto. Ao final, uma propriedade pode ser cadastrada como Grupo A com subgrupo e modalidade, e o catálogo de tarifas comporta valores por posto e por demanda.
- **Cobre:** RF08 (catálogo de distribuidoras, ampliado) e habilita os RFs novos de tarifação binômia.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - **ADR registrando a decisão de modelagem** — é mudança estrutural de domínio, exigida pelo `03-arquitetura.md`. Ponto central: hoje `BillingClass` **conflita dois conceitos ortogonais** (subgrupo B1/B2/B3 **e** classe de uso). O documento de referência os separa explicitamente: subgrupo é definido por **tensão de fornecimento**, classe de uso é transversal aos grupos (residencial, industrial, comercial, rural, poder público...). A ADR decide se viram `TariffGroup` + `TariffSubgroup` + `ConsumerClass` ou outra forma.
  - Catálogo de tarifas migra de **duas colunas planas** em `EnergyDistributor` (`tusdPerKwh`/`tePerKwh`) para tabela própria por (distribuidora × subgrupo × modalidade × posto), com tarifa de **energia** (TUSD + TE) e de **demanda** (TUSD demanda). Migração preserva os dados de Grupo B existentes sem perda.
  - `02-requisitos.md` atualizado com os RFs novos antes da implementação começar.
  - Seed do catálogo cobre pelo menos uma distribuidora real de Grupo A com valores de fonte citada.
  - Testes do `TariffService` para Grupo B **continuam verdes sem alteração** — a refatoração do catálogo não pode mudar o resultado de nenhuma conta existente. Este é o critério que protege o que já funciona.
- **Depende de:** —
- **Risco/observações:** **alto — é o item de maior risco estrutural do roadmap inteiro.** Mexe no modelo de dados que sustenta o cálculo de custo (RF13) de todos os usuários atuais. A mitigação é o critério acima: os testes de Grupo B são o contrato de regressão, e a migração deve ser reversível. Fazer **depois** da Fase 12 não é acaso — as travas de complexidade e o `dependency-cruiser` instalados lá passam a valer justamente para o código mais complexo do projeto.

### Postos tarifários: janelas horárias e calendário de feriados

- **Comportamento:** o consumo passa a ser classificado em ponta, intermediário e fora de ponta conforme o horário e o dia — com fins de semana e **feriados** contando integralmente como fora de ponta.
- **Cobre:** RF12 (agregação de consumo, ampliada por posto).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Janela de ponta configurável **por distribuidora** — o documento registra que é tipicamente 18h–21h "mas varia em alguns locais e estado"; hardcodar 18h–21h seria errado para parte do catálogo.
  - **Calendário de feriados nacionais**, incluindo os **móveis** (Carnaval, Sexta-Feira Santa e Corpus Christi derivam da Páscoa) — não é uma lista fixa de datas, é cálculo. Feriado é fora de ponta o dia inteiro.
  - Agregação por posto no `consumption.repository.ts`, que hoje faz só `date_trunc` — o bucketing passa a considerar a janela horária, mantendo a agregação em SQL (não em JS), como o laudo de desempenho registra ser o padrão correto já estabelecido.
  - Testes cobrindo as bordas que quebram implementações ingênuas: virada de dia dentro da ponta, feriado móvel, fim de semana, e o dia de mudança de horário caso o horário de verão volte (hoje descontinuado desde 2019 — registrar a premissa no código).
- **Depende de:** modelo de dados (item anterior).
- **Risco/observações:** médio. O feriado móvel é a armadilha clássica: uma lista fixa de datas funciona por um ano e silenciosamente erra no seguinte, cobrando ponta num feriado. Como o erro é de **cobrança**, ele mina a confiança no produto inteiro.

### Demanda medida a partir das leituras IoT

- **Comportamento:** o usuário vê a demanda medida do mês (kW) derivada das próprias leituras do medidor, por posto tarifário — sem precisar informar nada.
- **Cobre:** RF10/RF11 (ingestão e tempo real, ampliados) e habilita a tarifação binômia.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Demanda = **maior potência média medida em intervalos de 15 min** (definição do glossário do documento de referência). Derivável do que já existe: `MeterReading` guarda `avgPowerW` por minuto, então a janela de 15 min é a média de 15 registros e a demanda do período é o máximo dessas janelas.
  - Demanda apurada **por posto** (na Verde há 1 demanda contratada, mas a medição por posto já é necessária para a Azul da Fase 20 e para a análise de ultrapassagem).
  - Rollup incremental no mesmo padrão do `MinuteRollupScheduler` já existente — **não** recalcular varrendo `meter_readings` a cada consulta (o laudo de desempenho já registra essa tabela como a maior do sistema, com agregações que a varrem inteira).
  - Teste cobrindo janelas incompletas (medidor que ficou offline parte do intervalo) — o modo de falha a evitar é uma janela de 3 minutos virar "demanda" e inflar a conta.
- **Depende de:** postos tarifários.
- **Risco/observações:** médio-alto — é o **diferencial do produto** (medição própria em vez de dado informado), e é onde a precisão importa mais: a demanda define a maior parcela da conta de um consumidor A4 e, na Fase 20, a multa de ultrapassagem de 3×. Uma janela mal apurada vira erro de centenas de reais.

### Tarifação binômia Horária Verde (A4)

- **Comportamento:** um consumidor A4 na modalidade Verde vê a conta calculada corretamente: demanda contratada + consumo por posto + bandeira + tributos por dentro + CIP, com a decomposição completa.
- **Cobre:** RF13 (ampliado para binômio) — **RF novo** a registrar no `02`.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `Property` ganha demanda contratada (kW) para Grupo A, validada como obrigatória por modalidade.
  - `TariffService` ganha o caminho binômio, seguindo a fórmula do documento de referência: `[demanda contratada × TUSD demanda] + [consumo por posto × (TUSD energia + TE energia) do posto] + [bandeira × consumo total] + tributos por dentro + CIP`.
  - **Bandeira incide sobre o consumo medido, nunca sobre a demanda** — regra explícita do documento (linha 313).
  - **Piso de disponibilidade não se aplica ao Grupo A** — é regra de Grupo B (REN 1.000/2021 art. 291); no Grupo A o papel equivalente é da demanda contratada. O `calculateForProperty` atual aplica o piso incondicionalmente e passa a ramificar por grupo.
  - Decomposição completa no retorno, nunca só o total — mesma regra que a FNC003 já impõe hoje, para a UI poder detalhar.
  - Teste reproduzindo o **Exemplo 6** do documento de referência (metalúrgica A4 Verde em Joinville, 200 kW contratados, 28.800 kWh, ICMS SC 17%, total R$ 22.464,75) — um caso end-to-end com número conferível de fonte externa vale mais que dez asserções sintéticas.
- **Depende de:** demanda medida; postos tarifários; modelo de dados.
- **Risco/observações:** médio — a fórmula é conhecida e o exemplo de referência dá um oráculo de teste. O risco é de **ramificação**: o `TariffService` passa a ter dois caminhos (monômio B, binômio A) e o pior resultado possível é um `if` espalhado que degrada o melhor arquivo do repositório — o laudo de qualidade registra o `TariffService` como *"o melhor arquivo do repositório"* (domínio puro, zero número mágico, regras nomeadas com a norma de origem). Preservar essa qualidade é critério, não bônus.

### UI: cadastro Grupo A e detalhamento da conta binômia

- **Comportamento:** o usuário cadastra uma propriedade de Grupo A (subgrupo, modalidade, demanda contratada) e vê a conta detalhada com a separação por posto tarifário e a parcela de demanda.
- **Cobre:** os RFs novos, na camada de apresentação.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:**
  - Formulário de propriedade ramifica por grupo: Grupo B mantém exatamente os campos de hoje; Grupo A acrescenta subgrupo, modalidade e demanda contratada, com validação por modalidade.
  - Detalhamento da conta mostra as parcelas do binômio separadas (demanda × consumo por posto), não um total agregado — a decomposição é o valor do produto para um consumidor A4, que precisa saber **onde** gastou.
  - Gráfico de consumo passa a distinguir os postos.
  - **Handoff de design disponível** (atualizado em 2026-09-06) — segue a tela `LumiTrack Home v2` (`.agents/design/2026-09-06-lumitrack-completo/`), que mostra o formulário de propriedade com subgrupo/modalidade/demanda e o detalhamento por posto. Qualquer estado ou interação que a tela não especifique cai na regra de ausência do `10`.
  - Nenhuma tela de Grupo B sofre regressão visual ou funcional.
- **Depende de:** tarifação binômia Verde.
- **Risco/observações:** médio — reduzido em relação à avaliação original (2026-08-05), que classificava este item como "o mais afetado pela ausência de design" do roadmap; o handoff de 2026-09-06 resolveu essa lacuna. Risco remanescente é o normal de qualquer tela nova: fidelidade ao protótipo e ausência de regressão no Grupo B.

## Fase 20 — Grupo A: Azul, ultrapassagem e energia reativa excedente

**Entrega (milestone):** `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (mesma da Fase 19, no GitHub).

> Completa o Grupo A sobre a fundação construída na Fase 19. O achado do replanejamento de 2026-09-07: o catálogo (`TariffEnergyRate`/`TariffDemandRate`, ambos já com coluna `post`) e a demanda medida por posto (`MeterDemandRollup`, escrita pelo `DemandRollupScheduler` desde a Fase 19 sem leitor de produção) já existem — o comentário do schema desde o PR #385 já previa "Azul popula PEAK/OFF_PEAK". Esta fase é mais sobre **ligar** o que já está persistido do que sobre criar modelo novo.

### Modelo de dados: demanda contratada por posto (Azul)

- **Comportamento:** nenhum diretamente — habilita o restante da fase. `Property` passa a aceitar duas demandas contratadas (ponta e fora de ponta) para a modalidade Azul.
- **Cobre:** habilita RF30 e RN18 (Azul).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - `Property` ganha `contractedDemandPeakKw`/`contractedDemandOffPeakKw` (nullable), obrigatórios quando `tariffModality = BLUE`; `contractedDemandKw` (Verde) permanece intocado.
  - Validação cruzada por modalidade em `property.service.ts`, mesmo padrão já usado para subgrupo/modalidade desde a Fase 19.
  - Seed do catálogo Azul de uma distribuidora real (Energisa MT — mesma fonte do Exemplo 7: TUSD demanda R$ 45,00/kW ponta, R$ 15,00/kW fora ponta).
  - Testes de Grupo B e da Verde continuam verdes sem alteração — mesmo contrato de regressão da Fase 19.
- **Depende de:** —.
- **Risco/observações:** baixo — diferente do item equivalente da Fase 19 (risco alto, mudança estrutural), aqui o catálogo binômio e a agregação por posto já existem; o trabalho é aditivo (2 colunas + seed), sem ADR nova.

### Ultrapassagem de demanda (RN20)

- **Comportamento:** um consumidor Grupo A — Verde ou Azul — vê a multa de ultrapassagem discriminada na conta quando a demanda medida do mês excede em mais de 5% a contratada, por posto quando houver mais de uma.
- **Cobre:** RF31 (cálculo), RN20.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `ultrapassagem = (demandaMedida − demandaContratada) × 3 × TUSDdemanda` quando `demandaMedida > 1,05 × demandaContratada`, senão zero — por posto.
  - Lê `MeterDemandRollup` (existe desde a Fase 19; este é o primeiro leitor de produção).
  - Entra em `baseSemTributos` **antes** dos tributos (RN17), sem duplicar a extração já usada por Verde/bandeira/CIP.
  - Implementado de forma genérica (lista de postos, não um único valor) para já servir a Azul sem retrabalho quando o item seguinte a ligar.
  - Teste cobrindo a fronteira dos 5% (justo abaixo não cobra, justo acima cobra) e o caso de mais de um posto simultaneamente ultrapassado.
- **Depende de:** modelo de dados (para o caminho Azul; Verde já tem `contractedDemandKw` desde a Fase 19).
- **Risco/observações:** médio-alto — mesma classe de risco da demanda medida (Fase 19): uma leitura imprecisa de `MeterDemandRollup` agora é multiplicada por 3, então o erro de cobrança é maior que o da parcela normal.

### Energia reativa excedente — ERE (RN21)

- **Comportamento:** um consumidor Grupo A com fator de potência abaixo de 0,92 vê a parcela de energia reativa excedente na conta.
- **Cobre:** RF32, RN21.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - FP mínimo 0,92; indutivo medido entre 6h–24h, capacitivo entre 0h–6h — é regra de **janela horária de faturamento**, não de sinal medido, então não depende da decisão em aberto do `07` sobre grandezas medidas × calculadas (diferente da Fase 25): dá para calcular só com `avgPowerFactor` e `kwhConsumed`, já persistidos por minuto desde a fundação do produto.
  - **Fórmula a derivar e documentar:** o documento de referência só dá uma aproximação para o Exemplo 7 ("~2% do consumo... kVArh × tarifa"), não a fórmula exata de energia reativa excedente a partir do FP de referência (ANEEL, REN 1.000/2021). Este item cita a fonte normativa consultada no código/ADR-lite do PR, não só no roadmap.
  - Teste reproduzindo o **Exemplo 7** (FP 0,91, ERE ≈ R$ 772,00) com tolerância, registrando explicitamente que o valor de referência já é aproximado no documento-fonte.
  - Entra em `baseSemTributos` (RN17), mesmo ponto de entrada da ultrapassagem.
- **Depende de:** —.
- **Risco/observações:** médio — é o item de maior risco de especificação da fase (fórmula exata não está no documento de referência); o de menor risco de dado (as grandezas necessárias já existem).

### Modalidade Horária Azul — parcela de demanda dupla (RF30/RN18-Azul)

- **Comportamento:** um consumidor A4 (ou A1/A2/A3, onde a Azul é obrigatória) na modalidade Azul vê a conta calculada com duas parcelas de demanda (ponta e fora de ponta) e quatro tarifas distintas.
- **Cobre:** RF30, RN18 (ramo Azul).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `TariffService.calculateForGroupA` ramifica por modalidade: `parcelaDemanda = Σ_posto (demandaContratadaPosto × TUSDdemandaPosto)` para Azul, mantendo o caminho Verde intocado.
  - Reaproveita a ultrapassagem (item anterior) e a ERE por posto, sem duplicar `applyTaxesByDentro` — mesmo cuidado de não degradar o `TariffService` já registrado como "o melhor arquivo do repositório" nos critérios da Fase 19.
  - `ConsumptionService.calculateMonthCost` deixa de falhar fechado para `BLUE` (guarda existente desde o PR #385, que rejeitava explicitamente esta modalidade para a Fase 20 resolver).
  - Teste reproduzindo o **Exemplo 7** ponta-a-ponta (frigorífico A4 Azul, Cuiabá, FP 0,91, total R$ 101.496,36) — mesmo padrão de oráculo externo da Fase 19.
- **Depende de:** modelo de dados; ultrapassagem; ERE.
- **Risco/observações:** médio — é composição de peças já testadas isoladamente (demanda dupla, ultrapassagem, ERE), não lógica nova; o risco residual é de integração, não de fórmula.

### UI: cadastro Azul e detalhamento (ultrapassagem + ERE)

- **Comportamento:** o usuário cadastra uma propriedade Azul (duas demandas contratadas) e vê a conta detalhada com ultrapassagem e ERE quando houver.
- **Cobre:** os RFs desta fase, na camada de apresentação.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:**
  - `PropertyForm` ganha os dois campos de demanda quando a modalidade selecionada é Azul, reaproveitando a ramificação por grupo já existente desde a Fase 19.
  - `GroupABillCard` ganha as linhas de ultrapassagem e ERE, exibidas só quando o valor for maior que zero.
  - **Handoff parcial:** o `10-design-system.md` confirma que a v2 cobre demanda ponta/fora-ponta e ultrapassagem, mas não menciona ERE explicitamente — onde a tela não especificar, vale a regra de ausência do `10` (mesma saída que o `GroupABillCard` já usou na Fase 19 para a decomposição por posto).
  - Nenhuma tela de Grupo B ou de Verde sofre regressão.
- **Depende de:** os quatro itens anteriores.
- **Risco/observações:** médio — risco normal de tela nova, reaproveitando um dispatcher (`ConsumptionSection`) já existente.

### Alerta de ultrapassagem de demanda contratada (RF31)

- **Comportamento:** um usuário Grupo A configura um alerta e é avisado quando a demanda medida se aproxima ou ultrapassa a contratada.
- **Cobre:** RF31 (configuração do alerta — o cálculo em si é o item de ultrapassagem acima).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Decisão a registrar no próprio item (não é decisão do `07` — não bloqueia nada): estender o modelo `Alert` existente (hoje por medidor/potência instantânea com histerese, RN32) ou usar um mecanismo mais simples direto sobre `MeterDemandRollup` (um agregado por mês, não uma série contínua — a histerese de RN32 foi desenhada para outro tipo de sinal).
  - Notificação (mesmo canal já usado pelos alertas existentes) quando o agregado do mês corrente ultrapassar o limiar configurado.
- **Depende de:** ultrapassagem de demanda (item 2).
- **Risco/observações:** baixo-médio — escopo pequeno se a decisão for não reaproveitar o padrão de episódio/histerese do `Alert` atual.

### Convencional Binômia — decisão de escopo

- **Comportamento:** nenhum ainda — item de decisão, não de código.
- **Cobre:** avaliação de escopo, sem RF associado até a decisão.
- **Priority:** P2 · **Size:** XS
- **Critérios de aceite:** decisão registrada — implementar (com plano próprio de tamanho a estimar então) ou adiar com justificativa (não é ADR, por não ser decisão estrutural).
- **Depende de:** —.
- **Risco/observações:** nenhum — a modalidade está em extinção gradual segundo o documento de referência e restrita a A3a/A4/AS com demanda < 300 kW, o que reduz a urgência.
- **Decisão (2026-09-07, issue #393): adiada.** Justificativa: apesar de ser tarifariamente a modalidade mais simples do Grupo A (demanda única + tarifa de energia única, sem distinção ponta/fora de ponta), não é "religar infraestrutura pronta" como foi a Azul — `TariffEnergyRate.post` é `NOT NULL` (sempre `PEAK`/`OFF_PEAK`) e dar suporte à ausência de distinção horária exige tornar o campo nulável (mirror de `TariffDemandRate.post`) mais um caminho de código novo em `ConsumptionRepository`/`ConsumptionService` para somar kWh sem split de posto e aplicar tarifa única — modelagem nova, não wiring. Nenhum RF numerado do `02-requisitos.md` exige a modalidade (Verde/RF29 e Azul/RF30 cobrem os dois casos reais do produto hoje), e o documento de referência já a trata como em extinção gradual, segmento restrito e encolhendo. Sem ADR — decisão de escopo, não estrutural.

## Fase 21 — Mercado Livre de Energia (ACL)

**Entrega (milestone):** `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (mesma das Fases 19 e 20).

> **Ressalva de sequenciamento (2026-09-07) — resolvida em 2026-09-09:** a fase foi detalhada antes da conclusão da Fase 20, a pedido do usuário, e o item 4 (cálculo ACL) ficou marcado como dependente de como a Fase 20 estruturaria ultrapassagem/ERE dentro de `calculateForGroupA`. A Fase 20 fechou (PR #401) generalizando `calculateForGroupA` para `demandPosts`/`reactiveWindows` (listas), já pensada para servir a Azul sem mudança de assinatura — a mesma generalização serve o ACL: o item 4 só precisa trocar `tePerKwh` do catálogo pelo valor do contrato, sem alteração estrutural adicional. Ver "Replanejamento de 2026-09-09" no fim do documento.
>
> **Lacuna de oráculo:** diferente das Fases 19/20, o documento de referência não traz nenhum exemplo numérico de ACL (sem PLD, submercado ou comparação ACR×ACL resolvidos ponta-a-ponta) — os testes desta fase não têm número externo para conferir contra, só a lógica de composição da fórmula.

### Spike: incidência de bandeira no ACL + ADR

- **Comportamento:** nenhum — é decisão, registrada em ADR antes de qualquer cálculo.
- **Cobre:** pré-requisito de todo RF de cálculo desta fase.
- **Priority:** P0 · **Size:** XS
- **Critérios de aceite:** confirmar contra a REN vigente se a bandeira tarifária incide sobre a TUSD no Mercado Livre (o documento de referência afirma que sim, linha 335, mas isso destoa do mecanismo — a bandeira recompõe custo de compra de energia, que o consumidor ACL não tem; a TUSD é encargo de fio). ADR registrando a fonte normativa consultada e a decisão.
- **Depende de:** —.
- **Risco/observações:** o item existe justamente para eliminar risco antes dele se espalhar pelo cálculo — mesma disciplina de risco/incerteza primeiro já aplicada pela Fase 8 (bandeira na fonte oficial).
- **Decisão (2026-09-09, issue #395, ADR-0021): bandeira tarifária não incide no ACL** — nem sobre a TUSD nem sobre a TE negociada. O documento de referência descrevia incidência sobre a TUSD, mas nenhuma fonte normativa (REN 1.000/2021, Art. 2º, II — bandeira veiculada "por meio da tarifa de energia") ou de mercado sustentava essa leitura; corrigido em `O-Sistema-Eletrico-Brasileiro.md`. Consequência para o item "Cálculo binômio ACL" (#398): não precisa portar `flagPer100Kwh` para o caminho ACL.

### Modelo de dados: ambiente de contratação (ACR × ACL) e contrato de energia

- **Comportamento:** o usuário marca uma propriedade Grupo A como ACL e registra o contrato de energia — comercializadora, volume contratado, submercado, fonte, vigência.
- **Cobre:** RF33.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - `Property` ganha `contractingEnvironment` (`ACR` default, `ACL`).
  - Novo modelo `AclContract` (comercializadora, volume contratado em MWh, submercado — Norte/Nordeste/Sudeste-CO/Sul —, fonte, vigência `validFrom`/`validTo`).
  - Validação de elegibilidade por subgrupo: A1/A2/A3 sempre; A3a/A4/AS sem restrição de demanda desde jan/2024. A regra "residencial a partir de 2028" é proposta, não vigente — não implementar ainda.
  - Sem ADR nova — mudança aditiva, mesmo padrão da Fase 19/20.
- **Depende de:** —.
- **Risco/observações:** baixo — mesmo padrão aditivo já usado nas duas fases anteriores.

### PLD por submercado — catálogo e consulta

- **Comportamento:** o sistema registra e consulta o PLD (Preço de Liquidação das Diferenças) por submercado e período, usado como contexto na comparação da fase.
- **Cobre:** RF34.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:** novo modelo `PldQuote` (submercado, período de referência, valor R$/MWh); rota de consulta; sem ingestão automática da CCEE nesta fase — carga manual/seed, mesmo padrão do catálogo tarifário de Grupo A.
- **Depende de:** —.
- **Risco/observações:** baixo — tabela de apoio, sem lógica de cálculo acoplada.

### Cálculo binômio ACL (TUSD da distribuidora + TE contratada)

- **Comportamento:** uma propriedade Grupo A em ACL tem a conta calculada com a TUSD do catálogo regulado e a TE do contrato negociado, em vez da TE do catálogo.
- **Cobre:** RF novo a registrar no `02` (RN a numerar, resultado do spike).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Extensão de `calculateForGroupA` substitui `tePerKwh` do catálogo pelo valor negociado do `AclContract` — TE única para o contrato, não diferenciada por posto (simplificação a registrar como corte de escopo, não RN).
  - **Bandeira não aplicada** (ADR-0021, spike #395): `flagBrl` fica zerado/omitido no caminho ACL — nem sobre TUSD nem sobre a TE do contrato.
  - Reaproveita `demandPosts`/`reactiveWindows` (ultrapassagem/ERE, generalizados na Fase 20 — PR #401) sem duplicar `applyTaxesByDentro`.
  - **Sem oráculo externo** — teste construído a partir da fórmula documentada, não de um exemplo numérico de terceiros (diferente das Fases 19/20); revisão cuidadosa da fórmula é o único controle de qualidade disponível aqui.
- **Depende de:** spike de bandeira; modelo de dados.
- **Risco/observações:** médio — a forma final de `calculateForGroupA` já fechou na Fase 20 (`demandPosts`/`reactiveWindows` genéricos por lista, sem mudança de assinatura esperada para o ACL), o que elimina o risco de integração que a ressalva original sinalizava; permanece o risco de especificação (sem oráculo externo para conferir o resultado).

### Comparação ACR × ACL — "vale a pena migrar?"

- **Comportamento:** o usuário compara o custo real do próprio consumo no mercado cativo (ACR, cálculo já existente) contra o mercado livre (ACL), respondendo se migrar compensa.
- **Cobre:** RF35 — o maior valor de produto da fase, porque responde com o consumo real do próprio usuário em vez de estimativa.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** usa o consumo real medido do usuário (não estimativa) nos dois cálculos; resultado mostra a diferença e o veredito; considera o PLD como contexto informativo da análise, não como insumo direto da fórmula de custo.
- **Depende de:** modelo de dados; PLD; cálculo ACL.
- **Risco/observações:** médio — depende inteiramente do item de cálculo estar correto; sem oráculo externo, a revisão da fórmula é o único controle de qualidade disponível.

### UI: contrato ACL e comparação ACR × ACL

- **Comportamento:** o usuário cadastra o contrato ACL (comercializadora, volume, submercado, PLD) e vê a comparação de custo.
- **Cobre:** os RFs desta fase, na camada de apresentação.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:** handoff disponível — `10-design-system.md` confirma que a v2 cobre "contrato ACL — comercializadora, volume contratado, submercado, PLD"; a tela de comparação não tem mockup específico registrado, cai na regra de ausência do `10`.
- **Depende de:** os quatro itens anteriores.
- **Risco/observações:** médio — normal de tela nova.
- **Concluído (2026-09-14):** o contrato ACL foi implementado embutido no form de Propriedade (`PropertyForm`), seguindo o handoff — "Ambiente de contratação" ao lado de "Grupo tarifário", contrato colapsável quando Livre. A tela de comparação seguiu a regra de ausência do `10`: versão utilitária provisória (usuário optou por não aguardar handoff), com `// TODO(design)` no topo do arquivo — mesma linguagem visual já usada em `GroupABillCard.tsx` para o mesmo caso (`.blueprint` + grid de estatísticas + tabela).

## Fase 22 — Tarifa Branca (Grupo B)

**Entrega (milestone):** `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (mesma das Fases 19–21) — **última fase da entrega**: ao concluir, fechar a milestone no GitHub.

> Reaproveita integralmente a fundação de postos tarifários da Fase 19 (`classifyPost`, `findKwhByPost*`, `TariffPost`, feriados) — é por isso que entra depois dela e não antes. Cobre: modalidade Branca para B1 e B3 voluntariamente; três postos nos dias úteis (Ponta, **Intermediário** — novo, exclusivo desta fase — e Fora de Ponta) com fins de semana e feriados integralmente fora de ponta; e a particularidade que uma implementação ingênua erra — o **custo de disponibilidade na Branca é calculado com a tarifa Convencional**, não com as horárias (REN 1.098/2024).
>
> **Oráculo disponível** (diferente da Fase 21): **Exemplo 3** do documento de referência (João, casa trifásica em BH, 450 kWh distribuídos em Ponta/Intermediário/Fora de Ponta, total R$ 359,55, incluindo bandeira amarela) cobre o caminho feliz ponta-a-ponta; o próprio documento também traz o **contraexemplo** de quando a Branca fica **mais cara** que a Convencional (100 kWh na ponta + 350 fora → R$ 277,50) — o alerta que o produto precisa dar ao usuário antes de ele aderir (RF36) tem oráculo próprio para os dois lados.
>
> **Decisão de modelagem (2026-09-15):** RN28 veda a Branca a "B4, baixa renda e quem recebe outros descontos" — hoje nada disso é representável: `BillingClass` só tem `B1`/`B2`/`B3` (B4 é iluminação pública faturada à prefeitura, fora do público-alvo do produto, nunca modelado) e não existe campo de subclasse (baixa renda, desconto social, rural). Confirmado com o usuário: modelar agora, não adiar. Decisão tomada — ver item de modelo de dados abaixo — sem taxonomia completa de subclasses (BPC, indígena, quilombola, rural 10–73%): um booleano genérico de desconto, proporcional ao que RN28 pede e ao que nenhum outro RF do roadmap exige hoje.
>
> Contexto de urgência (sem impacto na priorização desta fase): a ANEEL propôs em nov/2025 tornar a Branca automática para consumidores BT acima de 1 MWh/mês em 2026 e acima de 600 kWh/mês em 2027.

### Extensão da classificação de posto: janela Intermediária

- **Comportamento:** nenhum direto — fundação dos demais itens. Um instante de consumo em dia útil, na 1h antes ou na 1h depois da janela de ponta, passa a ser classificado como `INTERMEDIATE` em vez de `OFF_PEAK`.
- **Cobre:** RN novo a registrar no `02` (janela intermediária — 1h antes + 1h depois da ponta, conforme o documento de referência); pré-requisito de RF36/RN27/RN28.
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - `TariffPost` ganha o valor `INTERMEDIATE` (o comentário do schema desde a Fase 19 já antecipa isso como "migração aditiva trivial").
  - `classifyPost` (função pura, `tariffPost.ts`) e as duas queries SQL cruas equivalentes em `consumption.repository.ts` (`findKwhByPost`/`findKwhByPostGroupedByMonth`, cada uma com o mesmo `CASE WHEN` hoje limitado a `PEAK`/`OFF_PEAK`) passam a reconhecer a janela intermediária — os três precisam ficar consistentes entre si.
  - Grupo A **nunca** produz `INTERMEDIATE` (nenhuma modalidade sua usa essa janela) — teste de regressão explícito provando que Verde/Azul continuam recebendo só `PEAK`/`OFF_PEAK` sem alteração.
  - Mesmo padrão de oráculo já usado no teste de repositório da Fase 19: `classifyPost` como função pura valida a query SQL para um conjunto maior de leituras sintéticas.
- **Depende de:** —.
- **Risco/observações:** baixo-médio — mudança aditiva e bem delimitada, mas a lógica de classificação está **duplicada em 3 lugares** (função pura + 2 queries); o risco real é deixar um dos três desalinhado, não a lógica em si.

### Modelo de dados: modalidade do Grupo B (Convencional × Branca), catálogo por posto e elegibilidade

- **Comportamento:** o usuário marca uma propriedade B1/B3 como Branca (em vez de Convencional); o sistema impede a adesão quando a propriedade recebe desconto de faturamento.
- **Cobre:** RF36 (parte de modalidade/elegibilidade), RN28.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Novo enum de modalidade do Grupo B (`CONVENTIONAL` default / `WHITE`) em `Property`, nulo para Grupo A — mesmo padrão de `tariffModality` (Grupo A) desde a Fase 19, sem reaproveitar o enum `TariffModality` (que ADR-0019 já separou como exclusivo do Grupo A; reaproveitá-lo aqui reintroduziria a mesma conflação que aquela ADR corrigiu).
  - Novo booleano em `Property` (ex.: "recebe desconto de faturamento") cobrindo baixa renda e outros descontos (RN28) — validação cruzada em `property.service.ts` bloqueia `WHITE` quando o booleano é verdadeiro, mesmo padrão de regra cruzada já usado para subgrupo/modalidade/demanda do Grupo A.
  - Elegibilidade por `billingClass`: só `B1`/`B3` aceitam `WHITE`; `B2` fica de fora (a norma não veda B2 explicitamente, mas o documento de referência não caracteriza Branca rural — tratado como corte de escopo, não RN, até haver caso real). B4 nunca é uma opção de `BillingClass` — a vedação da RN28 quanto a B4 fica satisfeita pela ausência do valor no enum, sem código adicional.
  - Novo modelo de catálogo (ex.: `GroupBEnergyRate`: distribuidora, modalidade, posto `PEAK`/`INTERMEDIATE`/`OFF_PEAK`, TUSD, TE) — **não** reaproveita `TariffEnergyRate` (chave inclui `TariffSubgroup`, dimensão exclusiva do Grupo A); seed de uma distribuidora real com as tarifas do Exemplo 3 (Cemig Branca: ponta R$ 1,20/kWh, intermediário R$ 0,75/kWh, fora de ponta R$ 0,45/kWh, convencional equivalente R$ 0,60/kWh).
  - Sem ADR nova — separação aditiva, mesma disciplina da ADR-0019, não uma decisão arquitetural nova.
- **Depende de:** —.
- **Risco/observações:** baixo-médio — aditivo, sem migração do catálogo existente do Grupo A; o ponto de atenção é não reintroduzir a conflação subgrupo×modalidade que a ADR-0019 já resolveu.

### Cálculo Branca (TUSD + TE por posto, disponibilidade pela Convencional, bandeira)

- **Comportamento:** uma propriedade B1/B3 em Branca tem a conta calculada por posto (Ponta/Intermediário/Fora de Ponta), com o custo de disponibilidade calculado pela tarifa Convencional em vez das horárias.
- **Cobre:** RF36 (cálculo), RN27.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Novo caminho de cálculo para Grupo B com modalidade `WHITE` em `consumption.service.ts` — soma o consumo por posto (reaproveita a extensão de `findKwhByPost*` do item 1) × tarifa do posto (catálogo do item 2), em vez do monômio plano de sempre.
  - **RN27, a armadilha central da fase:** quando o consumo do mês fica abaixo do piso de disponibilidade (30/50/100 kWh), a diferença é cobrada pela tarifa **Convencional**, nunca pelas horárias da Branca — mesmo quando a modalidade ativa é `WHITE`.
  - Bandeira tarifária aplicada normalmente sobre o total (diferente do ACL — RN38/ADR-0021 —, o Exemplo 3 confirma bandeira incidindo na Branca).
  - Tributos "por dentro" via `applyTaxesByDentro`, mesmo mecanismo já usado por Grupo A e Convencional — sem duplicar.
  - Teste reproduzindo o **Exemplo 3** ponta-a-ponta (450 kWh, R$ 359,55) — mesmo padrão de oráculo externo das Fases 19–20.
- **Depende de:** extensão da classificação de posto; modelo de dados.
- **Risco/observações:** médio — a fórmula tem oráculo externo (diferente do ACL), então o risco real é a RN27 (piso pela Convencional) passar despercebido, não a composição da fórmula em si.

### Comparação Convencional × Branca — "vale a pena aderir?"

- **Comportamento:** o usuário compara o custo real do próprio consumo medido na Convencional contra a Branca, respondendo se a adesão compensa — com alerta explícito quando a Branca sai mais cara.
- **Cobre:** RF novo a registrar no `02` (mesmo papel de RF35 na Fase 21); parte final de RF36 ("incluindo o alerta").
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:** usa o consumo real medido (não estimativa) nos dois cenários, mês a mês; resultado mostra diferença, percentual e veredito; alerta destacado quando a Branca é mais cara para o perfil do usuário.
- **Depende de:** cálculo Branca.
- **Risco/observações:** médio — mesma classe de risco do item equivalente da Fase 21 (RF35: depende do cálculo anterior estar correto), mas com vantagem sobre aquele: o documento de referência já traz o contraexemplo numérico (100 kWh ponta + 350 fora → R$ 277,50, mais caro que a Convencional), então o alerta tem oráculo próprio para os dois lados, o que a comparação ACR×ACL não tinha.

### UI: modalidade Branca, decomposição por posto e comparação

- **Comportamento:** o usuário seleciona a modalidade Branca no cadastro (quando elegível), vê a conta decomposta por posto e acessa a comparação com a Convencional.
- **Cobre:** os RFs desta fase, na camada de apresentação.
- **Priority:** P1 · **Size:** L
- **Critérios de aceite:** **sem mockup específico da Branca no handoff** — o `10-design-system.md` só cobre cobertura indireta via os postos horários configuráveis (compartilhados com a fundação da Fase 19), regra de ausência do `10`. Salvo o usuário indicar o contrário, segue a mesma decisão já tomada na Fase 21 (não esperar handoff): versão utilitária provisória com `// TODO(design)`, reaproveitando o padrão visual já estabelecido (`GroupABillCard.tsx` para a decomposição por posto, `AclComparisonPage.tsx` para a tela de comparação).
- **Depende de:** os quatro itens anteriores.
- **Risco/observações:** médio — normal de tela nova; risco de retrabalho se um handoff da Branca chegar depois.

## App v2: navegação, histórico, relatórios e metas (Fases 23–31)

> **Origem:** revisão do `02-requisitos.md` de 2026-09-06 a partir do handoff `.agents/design/2026-09-06-lumitrack-completo/` (tela `LumiTrack Home v2`, que substitui `Home` como design-alvo do app logado) e da seção "Revisar" absorvida no mesmo documento (FNC004–FNC013).
>
> **Independente do bloco Grupo A/ACL/Branca (Fases 19–22).** Nenhuma fase deste bloco muda `TariffService` nem o modelo tarifário — é redesenho de navegação e features novas (Histórico, Relatórios, Metas, Sessões ativas) mais duas frentes de robustez de IoT. Entra **depois** da Fase 22 por decisão do usuário (2026-09-06): a prioridade de Grupo A/ACL/Branca, já assumida em 2026-08-05, não muda por causa deste achado.
>
> **Milestone:** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30). A Fase 31 usa a milestone `Simulador IoT` (#3), criada para a Fase 5 e sem uso até aqui.

### Fase 23 — Shell v2: navegação redesenhada

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> Mesma classe de mudança estrutural da Fase 6 ("o que todo o resto herda vem antes"). **Design:** `Home v2` (sidebar, topbar, Configurações→Cadastro) no bundle vigente `2026-09-06-lumitrack-completo` — sem dependência de novo export. Nenhuma tela de Grupo A, Grupo B ou Mercado Livre sofre regressão funcional: é rota, menu e uma tela de cadastro, não lógica tarifária.
>
> **Detalhada em 2026-09-19** — ver "Replanejamento de 2026-09-19" no fim do documento para as seis correções em relação ao texto anterior (Conta, Medidor, componente compartilhado, esqueletos, Relatórios, "Cálculos e tarifas"). Nenhuma decisão do `07` bloqueia esta fase.
>
> **Estado de partida:** a sidebar tem 7 itens (Painel · Propriedades · Relatórios · Simulações · Alertas · Distribuidoras · Sobre), o `NavLink` usa `end`, não existe rota `/configuracoes` e o cadastro de Propriedade/Área/Dispositivo só é acessível por cards/menus dentro de `/propriedades`. Não há endpoint de árvore — listar Propriedades→Áreas→Dispositivos hoje exige uma query por nível.

### Navegação v2: sidebar, títulos e menu do usuário

- **Comportamento:** a sidebar mostra **Painel · Análise · Relatórios · Alertas · Distribuidoras · Sobre**. "Análise" aponta para `/propriedades` (URL preservada) e continua ativa nas páginas filhas. "Simulações" sai da navegação e a rota/página são apagadas. O menu do usuário vira **Perfil · Segurança · Configurações · Sair**. Os títulos do Header seguem o `Home v2` (ex.: `/propriedades` → "Suas unidades / Análise de propriedades").
- **Cobre:** RF46 (parcial — ponto de entrada), FNC008 (estrutura).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - Cada item da nav leva à rota certa; o ícone de Análise segue o handoff (linha com eixos).
  - Análise fica ativa em `/propriedades/:id`, `/propriedades/:propertyId/areas/:areaId` e `.../devices/:deviceId` (o `end` do `NavLink` hoje impede isso).
  - `/simulacao` deixa de existir e cai no fallback do router; `SimulationPage` e `PlaceholderPage` (único consumidor) são apagados.
  - Item "Configurações" do menu do usuário navega para `/configuracoes`.
  - Testes de `Sidebar`, `UserMenu`, `pageTitles` e os e2e que citam "Propriedades"/"Simulações" atualizados.
- **Depende de:** —.
- **Risco/observações:** baixo. Histórico e Metas **não** entram na navegação — cada fase seguinte acrescenta seu item junto com o conteúdo (sem rota-esqueleto, sem beco sem saída num ambiente de demo público).

### Configurações: casca + Cadastro (criar)

- **Comportamento:** `/configuracoes` redireciona para `/configuracoes/cadastro`. Layout com sub-nav lateral do design, alimentada por uma lista de configuração (`SETTINGS_NAV_ITEMS`, mesmo padrão do `NAV_ITEMS`) — hoje com uma entrada, **Cadastro**. A tela traz os três cards do design (Propriedade, Área, Dispositivo), cada um com "Nova …", abrindo os `FormDialog` existentes.
- **Cobre:** RF46 (criação), FNC008 (Cadastro).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Criar propriedade pelo card.
  - Criar área escolhendo a propriedade **dentro do modal** (seletor de pai, como no design).
  - Criar dispositivo escolhendo a área num seletor **único "Área", agrupado por propriedade** (`optgroup`), como no design — a propriedade dona da área fica implícita no grupo.
  - Sem propriedade cadastrada, "Nova área" e "Novo dispositivo" ficam desabilitados com explicação; com propriedades mas sem nenhuma área, o modal de dispositivo explica que é preciso criar uma área antes e não oferece o formulário. Os seletores de pai leem a árvore do item seguinte (`usePropertyTree`) — uma única requisição, a mesma fonte da lista "Estrutura cadastrada" (a versão inicial fazia uma consulta de áreas por propriedade e foi trocada na revisão do PR).
  - WCAG 2.2 AA: foco visível, navegação por teclado, rótulos associados aos campos.
- **Depende de:** Navegação v2. **Design:** `Home v2` → Configurações → Cadastro (pronto).
- **Risco/observações:** médio-baixo. `AreaFormDialog` e `DeviceFormDialog` recebem `propertyId`/`areaId` do contexto da rota (`mode.propertyId`, `mode.areaId`); no Cadastro não há contexto de rota, então precisam de seletor de pai — resolvido com um wrapper por entidade sobre o dialog existente, que ganhou um slot para o campo de pai, sem duplicar o formulário. Os seletores herdam o teto de 100 propriedades da árvore.

### Cadastro: estrutura hierárquica com editar/excluir

- **Comportamento:** o bloco "Estrutura cadastrada" mostra Propriedades → Áreas → Dispositivos expansíveis, cada linha com a meta do design (contagem de áreas/dispositivos; potência do dispositivo) e botões de editar e excluir. Editar abre o dialog existente; excluir abre `ConfirmDialog` avisando da cascata (mesmo padrão do `AreaMenu`).
- **Cobre:** RF46 (estrutura completa com edição e exclusão), FNC008 (Cadastro).
- **Priority:** P0 · **Size:** L (backend S + frontend M)
- **Critérios de aceite:**
  - **Backend:** um endpoint único de leitura (`GET /api/properties/tree`) devolve a árvore do usuário (propriedades → áreas → dispositivos) — as contagens de áreas e dispositivos saem do tamanho das listas, sem campo próprio — em número constante de consultas, sem N+1. Vive no módulo `property` (`PropertyTreeService`) e lê área/dispositivo pelos repositories existentes conforme a ADR-0016 (sem ADR nova). **Não** inclui flag "tem medidor" (só a Fase 24 precisa dela).
  - **Frontend:** uma requisição carrega a árvore (`usePropertyTree`, reaproveitável pela árvore de Análise na Fase 24); qualquer escrita em propriedade, área ou dispositivo invalida a chave da árvore.
  - Editar e excluir atualizam a árvore (invalidação de cache); estado vazio quando não há propriedades.
  - **Autorização:** teste provando que a árvore só devolve dados do próprio usuário e falha fechado sem autenticação; contas demo continuam com escrita bloqueada (`blockDemoWrite`) — a leitura é livre, como nas outras listagens.
  - Teto defensivo de 100 propriedades na consulta, com áreas e dispositivos lidos só das propriedades que entraram na árvore; a resposta traz `total` com o número real e a tela avisa "Mostrando N de M propriedades" quando o teto corta. Propriedades e áreas sem filhos não expandem (linha sem botão de expandir), diferente do protótipo, que exibe um botão que não faz nada.
  - Sem dado pessoal novo: a árvore expõe campos que o usuário já enxerga em `/propriedades` — sem impacto no ROPA.
- **Depende de:** Configurações: casca + Cadastro.
- **Risco/observações:** médio — único item com backend. Sem o endpoint, mostrar contagens com as linhas recolhidas exigiria 1 + N + M chamadas no cliente, o mesmo problema que a Fase 15 eliminou em outros pontos.

> **Fase concluída** (PR #427 → `staging`, 2026-09-19; épico #423 fechado manualmente após o merge, convenção de 2026-09-17). A milestone `App v2` só fecha na Fase 30. Ver "Replanejamento de 2026-09-20".

### Fase 24 — Análise: consumo e custos

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> Reestrutura `/propriedades` na aba **"Consumo e Custos"** do handoff: árvore de seleção com busca à esquerda e, à direita, o detalhe do item — dados, medidor, gráfico de consumo em tempo real e comparação em barras (kWh ou R$). **Design:** `Home v2` → Análise, no bundle vigente `2026-09-06-lumitrack-completo` — sem dependência de novo export. Cobre FNC005 itens 1–3 e fecha o "concentrar" do RF46.
>
> **Detalhada em 2026-09-20** — ver "Replanejamento de 2026-09-20 (detalhamento da Fase 24)" no fim do documento para as divergências entre o texto anterior, o `02` e o design (três decididas com o usuário). Nenhuma decisão do `07` bloqueia esta fase.
>
> **Fora do escopo, movido para a Fase 25 (decisão de 2026-09-20):** a área de análise configurável (janela, dia, hora, agregação, grandeza, "Gerar análise") e o seletor de abas. No design essa área vive só na aba **Grandezas Elétricas**, que nasce na Fase 25 — aqui a tela tem uma única visão, sem seletor de abas e sem beco sem saída. RF38 e FNC005 itens 4–6 passam para a Fase 25.
>
> **Estado de partida:** `/propriedades` é uma grade paginada de `PropertyCard`; as três páginas de detalhe (`PropertyDetailsPage`, `AreaDetailsPage`, `DeviceDetailsPage`) trazem menus de criar/editar/excluir, `MeterSection`, `RealtimeChartCard` e `ConsumptionSection`. O endpoint `GET /api/consumption/summary` devolve só o bucket mais recente por alvo e **omite o item inteiro** (kWh incluído) quando o custo não é calculável — caso de área/dispositivo de propriedade Grupo A ou Tarifa Branca. `usePropertyTree` já existe (Fase 23) e é reaproveitável.
>
> **Regras herdadas (Fase 23 e PR #438):** (a) a árvore de seleção é UI própria — não reaproveita a do Cadastro —, mas consome o mesmo hook/endpoint de árvore; (b) listagem paginada nova leva desempate por `id`; (c) nenhum CTA novo no canto inferior direito (toasts ficam ali); (d) teste que clique em painel com animação usa `expandAndSettle`.
>
> **Ordem interna 1 → 2 → 3:** o item 1 concentra a árvore e a única mudança de backend — destrava os demais e carrega o maior risco. A área e o dispositivo reaproveitam os blocos do item 1.

### Análise: árvore de seleção + detalhe da Propriedade

- **Comportamento:** `/propriedades` (URL mantida) mostra, à esquerda, a hierarquia Propriedades → Áreas → Dispositivos com busca "Buscar na hierarquia"; à direita, o estado vazio "Selecione o que deseja analisar" ou o detalhe do item selecionado. A seleção continua nas rotas atuais (`/propriedades/:id`, `.../areas/:areaId`, `.../devices/:deviceId`), então links do Painel e das notificações seguem valendo. O detalhe da propriedade traz: card de dados (distribuidora, UF, TUSD/TE, sistema elétrico, classe de faturamento e CIP no Grupo B), card **Medidor** (nome, conexão, "Editar medidor"; sem medidor, o "Configurar medidor" de hoje), botão "Editar" (modal existente), **gráfico de consumo em tempo real** (`RealtimeChartCard`, minuto a minuto) e **"Comparação de áreas"** — barras horizontais com alternância kWh/R$ do mês.
- **Cobre:** FNC005 itens 1–3 (propriedade), RF46 (parcial — saída dos pontos de entrada).
- **Priority:** P0 · **Size:** L (backend S + frontend L)
- **Critérios de aceite:**
  - **Árvore:** busca por nome (propriedade ou área que casa mostra os descendentes; com busca ativa os nós com resultado expandem); linha selecionada com o destaque do design; área sem dispositivos não tem botão de expandir; "Nenhum resultado para a busca." quando vazio. Acessível: `role="tree"`/`treeitem`, `aria-expanded`, navegação por setas/Enter, foco visível (o protótipo não define — WCAG 2.2 AA). Aviso "Mostrando N de M propriedades" quando o teto de 100 da árvore corta.
  - **Backend:** `GET /api/consumption/summary` devolve `costBrl` **opcional** — o item de quem tem medidor sempre volta com kWh; o custo vem só quando calculável (Grupo B Convencional em área/dispositivo; propriedade mensal/anual). Quem não tem medidor, é de outro usuário ou não existe continua omitido (falha fechada). Teste de autorização por id e teste de que Grupo A/Branca devolve kWh sem custo. **Auditar todos os consumidores** de `ConsumptionSummaryItem` (Painel, páginas de detalhe) e tratar o custo ausente. A consulta continua em número constante de consultas.
  - **Comparação de áreas:** só as áreas com medidor aparecem (o resumo omite as demais); com R$ indisponível (Grupo A/Branca) o botão R$ fica desabilitado com a explicação; sem nenhuma área com medidor, estado vazio dedicado ("Nenhuma área desta propriedade tem medidor."); sem áreas, "Cadastre áreas para comparar o consumo entre elas."
  - **Editar:** o botão "Editar" abre o `PropertyFormDialog` existente. **Removidos:** grade de `PropertyCard` e paginação de `/propriedades`, "Nova propriedade", "Cadastrar primeira propriedade", `PropertyMenu` e o item "Excluir".
  - **Preservados sob os blocos do design (decisão de 2026-09-20):** o histórico de consumo (`PropertyConsumptionSection`, com fatura Grupo A/Branca) e os botões "Comparar ACR × ACL" / "Comparar Convencional × Branca" — componentes atuais, sem layout novo; divergência deliberada, registrada no PR.
  - Estados de carregamento e erro com os padrões existentes; em viewport estreita o aside empilha acima do detalhe (o protótipo não define mobile).
  - Testes de `Sidebar` (Análise ativa nas rotas filhas), `pageTitles`, páginas, e os e2e que usam `/propriedades` (CRUD de propriedade, medidor, consumo, tempo real, navegação) atualizados — o e2e mocka o backend inteiro, então conferir cada `page.route` de `summary`.
- **Depende de:** Fase 23 (`usePropertyTree`). **Design:** `Home v2` → Análise (pronto).
- **Risco/observações:** médio-alto — único item com backend e o que reescreve a página mais usada do app. Tornar `costBrl` opcional muda um contrato consumido por mais de uma tela: o tipo passa a forçar o tratamento do custo ausente em cada consumidor. A flag "tem medidor" na árvore (prevista em 2026-09-19) **não entra**: o resumo já restringe a quem tem medidor, e a árvore só precisaria dela para um recurso que o design não pede.

### Análise: detalhe da Área

- **Comportamento:** selecionar uma área mostra: dados (propriedade e kWh/mês), card **Medidor**, dois KPIs — **"Consumo hoje"** e **"Custo do mês"** —, gráfico de consumo em tempo real e **"Comparação de dispositivos"** (kWh/R$ do mês, só dispositivos com medidor).
- **Cobre:** FNC005 itens 1–3 (área), RF46 (parcial).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - "Consumo hoje" e "Custo do mês" com dado real (o protótipo usa kWh/30 e R$ = kWh × 0,638, valores fictícios; o backend não projeta custo). Custo indisponível (Grupo A/Branca) aparece como "—" com explicação, nunca como zero.
  - Comparação de dispositivos com o consumo **medido** de cada dispositivo (o protótipo divide pela potência nominal); dispositivos sem medidor ficam fora, com aviso; sem dispositivos, "Cadastre dispositivos para comparar o consumo entre eles."
  - Consumo da área é o do medidor da própria área — **não** a soma dos dispositivos (não existe agregação hierárquica; somar divergiria do medidor do nível).
  - "Editar área" abre o `AreaFormDialog` existente; **removidos** `AreaMenu`, "Adicionar dispositivo" e "Excluir". Histórico de consumo preservado (`AreaConsumptionSection`).
  - Autorização: área de propriedade de outro usuário segue respondendo 403, a convenção do módulo (coberta por teste no service e nas rotas); o resumo de consumo omite o id em silêncio. *(Corrigido em 2026-09-21: o critério dizia 404, mas o módulo inteiro — e propriedade e dispositivo — responde 403 por convenção; mudar só a área deixaria a API inconsistente.)*
- **Depende de:** item 1.
- **Risco/observações:** baixo — reaproveita árvore, card de medidor, gráfico e comparação do item 1.

### Análise: detalhe do Dispositivo

- **Comportamento:** selecionar um dispositivo mostra: dados (propriedade, área, marca · modelo, potência), card **Medidor**, KPIs "Consumo hoje" e "Custo do mês" e gráfico de consumo em tempo real. Sem comparativo (o design não tem).
- **Cobre:** FNC005 itens 1–3 (dispositivo), RF46 (fecha: criar e excluir só no Cadastro; editar também aqui).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - "Editar dispositivo" abre o `DeviceFormDialog` existente; **removido** `DeviceMenu` (Excluir). Histórico de consumo preservado (`DeviceConsumptionSection`).
  - **`02-requisitos.md`:** RF46 já descreve o estado final (criar/excluir no Cadastro; editar nos dois); ao concluir o item, conferir que nenhum ponto de criar/excluir sobrou em `/propriedades` (busca por `PropertyMenu`/`AreaMenu`/`DeviceMenu`/"Nova …"/"Adicionar …").
  - E2E dos itens 1–3 verdes, incluindo o CRUD do Cadastro (`settings.spec.ts`), que passa a ser o único caminho de criar/excluir.
- **Depende de:** item 2.
- **Risco/observações:** baixo.

> **Fase concluída** (PR #443 → `staging`, 2026-09-23T22:39:52Z; épico #439 fechado manualmente 24 s após o merge, convenção de 2026-09-17). A milestone `App v2` segue aberta até a Fase 30. Ver "Replanejamento de 2026-09-23 (fechamento da Fase 24)".

### Fase 25 — Telemetria ampliada: grandezas elétricas por fase

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> **Detalhada em 2026-09-23** — ver "Replanejamento de 2026-09-23 (detalhamento da Fase 25)" no fim do documento. **Desbloqueada pelo ADR-0022** (grandezas medidas × calculadas pelo medidor, confirmado contra o datasheet real do CCK 7200D) — o bloqueio do `07` que impedia detalhar esta fase foi resolvido nesta sessão, não é mais um spike a abrir dentro da fase.
>
> Estende a ingestão (`IoTDataProcessor`) e o `MeterReading` para tensão por fase e fase-neutro média, desequilíbrio (calculado), corrente por fase (corrente de neutro fica sempre "-", ADR-0022), potência ativa total e por fase, reativa, aparente, frequência, fator de potência por fase e THD de tensão/corrente por fase — alimenta a aba "Grandezas Elétricas" de Análise (design: `Home v2`, bloco `gzCards`/`gzView`). Cobre RF37, RF38, RN34 e FNC005 itens 4–6.
>
> **Fora do escopo, adiado sem fase (decisão de 2026-09-23):** endereços/registradores por fase para os 4 adaptadores de protocolo por polling (Modbus TCP, Modbus RTU, EtherNet/IP, PROFINET) — `MqttConnection`/`Rs232Connection`/`Rs485Connection` repassam qualquer campo extra do payload/linha sem mudança de parsing (adaptador agnóstico ao shape), mas os 4 de polling exigiriam N endereços novos configuráveis em `extra` por protocolo, e hoje não há como testar isso de ponta a ponta — o `iot-simulator` só fala MQTT (mesma lacuna já registrada em FNC009/RF47 e na issue #315, que segue genuinamente em aberto). Medidor real nesses 4 protocolos simplesmente não populará os campos novos por enquanto; RN34 já cobre isso como ausência, sem quebrar nada. Reavaliar quando a Fase 31 (Modbus no simulador) ou hardware real tornarem isso testável.
>
> **Estado de partida (investigação de 2026-09-23):** `MeterReading` hoje só tem 4 campos escalares agregados (`avgVoltage`/`avgCurrent`/`avgPowerW`/`avgPowerFactor`), sem nada por fase e sem mínimo/máximo — toda a cadeia `MeterReadingSample` → `RawReadingPayload` → `MinuteBuffer` → `MeterReadingRepository.upsertMinute` (SQL raw com merge ponderado por tempo, RN31) está fortemente acoplada a esses 4 campos. `GET /api/meter-readings` é hardcoded para potência, granularidade fixa minuto/hora via `date_trunc`, sem seleção de grandeza nem mínimo/máximo. O frontend não tem nenhum tab selector de seção hoje (as 3 páginas de detalhe de Análise são listas verticais fixas) — a aba "Grandezas Elétricas" é construção nova, mas os 5 cards em tempo real do design consomem o SSE já existente (`processor.addSampleListener` → evento `reading`), então não dependem do endpoint novo do item 3.
>
> **Ordem interna 1 → 2 → 3 → 4 → 5:** o item 1 é a fundação estrutural (schema + pipeline) que todo o resto consome; o item 2 (simulador) valida o item 1 ponta a ponta sem hardware; o item 3 (endpoint) só depende do schema do item 1, podendo rodar em paralelo ao item 2; os itens 4 e 5 são UI, nessa ordem porque o 5 vive dentro da aba que o 4 constrói.

### Telemetria: schema, pipeline e validação das grandezas por fase

- **Comportamento:** qualquer medidor MQTT (ou RS-232/RS-485, mesmo formato JSON livre) que publique os campos novos passa a ter cada grandeza persistida por minuto em `MeterReading`, com a mesma ponderação por tempo (RN31) já usada hoje; medidor que não publica um campo mantém esse campo `NULL` (RN34 mostra "-"), sem quebrar a leitura das demais grandezas nem dos medidores existentes.
- **Cobre:** RF37, RN29 (estendida), RN31 (estendida), RN34, ADR-0022.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - `MeterReading` ganha 22 colunas novas *nullable* (convenção de nome alinhada aos `avgX` já existentes): tensão por fase ×3, desequilíbrio de tensão ×1 (calculado), corrente por fase ×3, potência ativa por fase ×3, potência reativa ×1, potência aparente ×1, frequência ×1, fator de potência por fase ×3, THD de tensão por fase ×3, THD de corrente por fase ×3. **Sem** coluna de corrente de neutro (ADR-0022) — a ausência é tratada só na UI (item 4), não no schema.
  - `MeterReadingSample`/`RawReadingPayload` (`IoTDataProcessor`) crescem com os mesmos campos, todos opcionais.
  - RN29 estendida: cada campo de fase presente é validado (não-negativo para V/A/W/var/VA; FP em [0,1]; frequência num teto plausível ~45–65Hz; THD ≥0) com o padrão já existente ("descarta com log, não derruba conexão"); campo ausente não participa da agregação daquele campo específico e não invalida a amostra inteira.
  - Desequilíbrio de tensão calculado em `IoTDataProcessor.process`, a partir das 3 fases da própria amostra (mesmo padrão de `energyKwh`, calculado por amostra); amostra sem as 3 fases simultâneas não calcula desequilíbrio nessa leitura — permanece ausente ali, sem interromper o processamento das demais grandezas.
  - `MinuteBuffer`/`MinuteBucket`/`MinuteBucketSnapshot` estendidos para acumular soma ponderada por tempo de cada campo novo presente; campo nunca recebido no balde permanece `NULL` no snapshot.
  - `MeterReadingRepository.upsertMinute` (SQL raw) estende o merge ponderado (`CASE WHEN`) para os 22 campos novos — maior risco técnico do item pelo volume de expressões; avaliar na implementação se compensa extrair um helper de merge genérico em vez de repetir o padrão 22 vezes.
  - Evento SSE `reading` (`iot/iot-stream.routes.ts`) carrega os campos novos automaticamente, por já serializar o `MeterReadingSample` inteiro — sem mudança de código além do tipo.
  - Migração Prisma só aditiva (colunas nullable); nenhum dado existente é tocado, medidores em produção continuam funcionando sem alteração de comportamento.
  - Testes: unitários de `IoTDataProcessor` (validação por campo, cálculo de desequilíbrio, amostra parcial), `MinuteBuffer` (ponderação com campos ausentes), `MeterReadingRepository` (merge SQL com campos parciais em dois flushes concorrentes — mesmo padrão de teste já usado para os 4 campos atuais).
- **Depende de:** —.
- **Risco/observações:** alto — mesma classe da Fase 19 (mexe no pipeline de todo medidor já em produção); o merge SQL ponderado é o ponto de maior chance de corromper histórico com um peso errado.

### Telemetria: simulador IoT — geração sintética por fase

- **Comportamento:** o `iot-simulator` passa a publicar, por dispositivo MQTT, as 9 grandezas novas com variação sintética plausível — pequeno desequilíbrio entre fases (ex.: ±3–5% entre A/B/C), THD com ruído realista, frequência com jitter em torno de 60Hz — permitindo testar o pipeline e a UI da fase de ponta a ponta sem hardware real.
- **Cobre:** FNC009 (dado de teste), valida RF37/item 1 end-to-end.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - `ElectricalSample`/`DeviceParams` (`iot-simulator/server/src/simulation/types.ts`) crescem com os campos novos.
  - `signalGenerator.ts` gera cada grandeza nova com a mesma técnica já usada (senoide de período longo + ruído gaussiano + clamps mínimos), sem introduzir `NaN`/`Infinity`.
  - UI do simulador (`iot-simulator/ui/`) permite ver os novos valores por dispositivo, reaproveitando o padrão de injeção de parâmetros já existente (RF47).
  - Dispositivo simulado publica os campos novos via MQTT no mesmo tópico já usado; teste de integração ponta a ponta confirma que `IoTDataProcessor` processa e persiste corretamente.
- **Depende de:** item 1 (shape da amostra).
- **Risco/observações:** médio — trabalho mecânico, mas em volume (9 grandezas × lógica de geração cada).

### Telemetria: endpoint de série configurável com mínimo/média/máximo

- **Comportamento:** dado um alvo (Propriedade/Área/Dispositivo) e uma das 9 grandezas do seletor (tensão, corrente, potência ativa, reativa, aparente, fator de potência, THD de tensão, THD de corrente, frequência), o backend devolve, para a janela **Hora** (agregação configurável 1/5/15/30min) ou **Dia** (fixo, hora a hora — 24 baldes), cada bucket com mínimo, média e máximo — calculados a partir das linhas de `MeterReading` por minuto dentro do bucket, nunca inventados (com agregação de 1 minuto, mín=média=máx do próprio minuto, já que não há sub-minuto persistido).
- **Cobre:** RF38 (leitura), FNC005 itens 5–6.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - Rota nova (ex. `GET /api/meter-readings/series`) com `targetType`, `targetId`, `metric` (enum das 9 grandezas), `window` (`hora`|`dia`), `day`, `hour` (obrigatório se `window=hora`), `aggregationMinutes` (1/5/15/30, só se `window=hora`).
  - `window=dia`: 24 buckets fixos (`date_trunc('hour', ...)`), sem depender de `hour`/`aggregationMinutes` — mesmo padrão de "campos desabilitados" que o design já define (FNC005 item 6).
  - `window=hora`: bucket de N minutos dentro da hora escolhida — expressão SQL nova (não é `date_trunc` puro, que só bucketiza em unidades fixas; precisa de bucket por múltiplo de N minutos) — maior novidade técnica do item, sem precedente direto no código atual.
  - `metric=thdv`/`thdi`: como o seletor não distingue fase, o valor por bucket é a **média das 3 fases** — mesmo tratamento já dado ao fator de potência, que também expõe "Média" em destaque no card (decisão de interpretação registrada aqui para não ficar implícita na implementação).
  - Grandeza sem dado no período (coluna `NULL` em todas as linhas do bucket) devolve `null` no bucket — a UI mostra "-" (RN34), nunca 0.
  - Autorização: mesma cadeia de resolução de alvo/ownership já usada em `/api/meter-readings` (`resolveRootProperty`).
  - Teste de cada combinação (hora com as 4 agregações × dia), grandeza ausente, e o caso de fronteira "minuto único" (mín=média=máx).
- **Depende de:** item 1 (colunas novas).
- **Risco/observações:** médio-alto — bucket configurável por N minutos é construção de query nova, sem padrão existente para copiar.

### Telemetria: aba "Grandezas Elétricas" — seletor de abas + cards em tempo real

- **Comportamento:** as 3 páginas de detalhe de Análise (Propriedade/Área/Dispositivo) ganham o seletor "Consumo e Custos" / "Grandezas Elétricas" (primeira aparição de abas de seção no produto); a aba nova mostra 5 cards ao vivo (Tensão, Corrente, Potência, Fator de potência, Distorção harmônica) atualizados segundo a segundo via SSE, replicando o layout do protótipo (`LumiTrack Home v2`, bloco `gzCards`). Grandeza ausente aparece como "-" em vez de valor ou zero.
- **Cobre:** FNC005 item 4, parte de RF37 (leitura em tempo real).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Tab selector reaproveita o padrão visual/acessível já usado em `GranularityTabs` (`role="tablist"`, `lt-selbtn`, `data-on`), mas trocando o **conteúdo da seção** em vez de granularidade — construção nova (não existe hoje no projeto).
  - Cards consomem o stream SSE já existente, estendido pelo item 1 — sem endpoint novo.
  - Layout por card: Tensão (fase A/B/C, fase-neutro média, desequilíbrio), Corrente (fase A/B/C, neutro sempre "-", média), Potência (hero: ativa total; linhas: reativa, aparente, ativa por fase, frequência), Fator de potência (hero: média; linhas: por fase), Distorção harmônica (THD tensão e corrente por fase).
  - Sem leitura (SSE ainda não chegou) usa o mesmo padrão de estado "aguardando" já usado em `RealtimeChartCard`, nunca mostrando 0.
  - Acessibilidade: abas com `role="tablist"`/`tab`/`tabpanel`, foco visível, navegável por teclado (WCAG 2.2 AA).
- **Depende de:** item 1 (SSE estendido).
- **Risco/observações:** baixo-médio — composição de UI sobre dado já disponível; o risco real é o volume de linhas/estados (5 cards × várias linhas cada).

### Telemetria: área de análise configurável (gráfico + tabela)

- **Comportamento:** abaixo dos cards, formulário com janela (Hora/Dia), dia, hora (desabilitado em Dia), agregação (desabilitado em Dia), grandeza e botão "Gerar análise"; ao submeter, plota gráfico de linha da grandeza escolhida e tabela com colunas Mínimo/Média/Máximo por bucket — replica `LumiTrack Home v2` (bloco `gzView`/formulário `runGz`).
- **Cobre:** RF38, FNC005 itens 5–6.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Consome o endpoint do item 3; estado vazio inicial "Defina os parâmetros e clique em Gerar análise" (mesmo texto do protótipo) antes do primeiro submit.
  - Gráfico reaproveita o padrão `recharts`/`LineChart` já usado em `RealtimePowerChart` (troca de `dataKey`/unidade, não o componente inteiro).
  - Tabela com scroll horizontal se necessário (24 linhas no caso "Dia"), unidade formatada em pt-BR (RNF10) conforme a grandeza escolhida.
  - Trocar `window` para "Dia" desabilita e limpa `hour`/`aggregationMinutes`, replicando o comportamento do protótipo.
- **Depende de:** item 3 (endpoint) e item 4 (a aba onde a área vive).
- **Risco/observações:** baixo — peça mais isolada da fase, sem descoberta técnica nova.

### Fase 26 — Histórico e comparações

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> **Fase concluída** (PR #463 → `staging`, 2026-09-28T22:58:29Z; épico #458 fechado manualmente ~4 min após o merge, convenção de 2026-09-17). A milestone `App v2` segue aberta até a Fase 30. **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (seletor `<select>` no lugar de `AnalysisTree`, componente próprio no lugar de `VerdictCard`/`resolveDiffToneClass`, baldes relativos ao início do período, entre outros) está em "Replanejamento de 2026-09-28 (fechamento da Fase 26)".

> **Detalhada em 2026-09-27** — ver "Replanejamento de 2026-09-27 (detalhamento da Fase 26)" no fim do documento. Nenhuma decisão do `07` bloqueia esta fase. **Acrescenta o item "Histórico" à navegação** (a Fase 23 não o cria — sem rota-esqueleto, `NAV_ITEMS` em `frontend/src/config/navigation.ts` já registra em comentário que ele "entra junto com a tela"). Cobre RF39 e FNC006.
>
> **Duas decisões de escopo tomadas na sessão de detalhamento** (evitam ambiguidade de alinhamento sem precedente no design): período A e B devem ter a **mesma duração** (validado em schema, refletido na UI); granularidade de bucket **automática por duração** — período ≤ 1 dia → hora, período > 1 dia → dia — em vez de escolhida pelo usuário.
>
> **Ordem interna 1 → 2 → 3 → 4:** o item 1 é o endpoint que os demais consomem; o item 2 (navegação + formulário) e o item 3 (gráfico) podem correr em paralelo depois do item 1; o item 4 (diferenças) depende dos dados que o item 1 já devolve, mas vive na mesma tela do item 3.

### Histórico: endpoint de comparação de dois períodos

- **Comportamento:** dado um alvo (Propriedade/Área/Dispositivo), uma grandeza (mesmo enum de 9 grandezas da Fase 25) e dois períodos A/B de mesma duração, devolve para cada período a série de buckets (mínimo/média/máximo, RN34 para grandeza ausente) mais o total/média agregado do período inteiro e a diferença (absoluta e percentual) de B sobre A.
- **Cobre:** RF39 (cálculo), FNC006.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - Rota nova (ex. `GET /api/meter-readings/compare-periods`), estendendo o módulo da Fase 25 (`meter-reading.routes.ts`, `meter-reading.schema.ts`) — o endpoint de série existente só aceita `window=dia|hora`, não intervalo livre, e não é reaproveitável como está.
  - Schema valida `periodA{from,to}` e `periodB{from,to}` com a mesma duração (refine) e um teto de tamanho por período, inspirado em `MAX_COMPARISON_MONTHS` (`consumption.schema.ts`) — ex. máx. 92 dias.
  - Granularidade derivada da duração, não escolhida pelo usuário: ≤1 dia → bucket por hora; >1 dia → bucket por dia — mesmo padrão de bucket mín/média/máx já construído na Fase 25.
  - Grandeza ausente em algum bucket devolve `null` (RN34), nunca 0.
  - Autorização: mesma cadeia de resolução de alvo/ownership (`resolveRootProperty`) já usada em `/api/meter-readings`.
  - Testes: combinação hora/dia conforme duração, teto de intervalo, grandeza ausente, período sem nenhuma leitura.
- **Depende de:** Fase 25 (schema/pipeline das grandezas por fase).
- **Risco/observações:** médio — reaproveita a agregação mín/média/máx já construída na Fase 25, mas a granularidade automática por duração é regra nova, sem precedente direto no código atual.

### Histórico: navegação + página (seleção de alvo, grandeza e períodos)

- **Comportamento:** novo item "Histórico" em `NAV_ITEMS`, abrindo página com seleção de alvo (reaproveitando `AnalysisTree`/`useAnalysisTree`, mesmo padrão de Análise), grandeza (mesmo `SERIES_METRICS` da Fase 25) e dois seletores de período (início/fim de A e de B).
- **Cobre:** FNC006 itens 1–2.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Rota nova adicionada a `APP_SHELL_ROUTES` (`AppRouter.tsx`); `NAV_ITEMS` ganha entrada "Histórico" no mesmo padrão visual dos demais itens.
  - Formulário valida a mesma duração de A e B no cliente antes de habilitar "Gerar comparação", espelhando a validação do backend.
  - Estado inicial "Defina os parâmetros e clique em Gerar comparação" — mesmo padrão de texto vazio já usado na área de análise configurável da Fase 25.
- **Depende de:** Fase 23 (shell), item 1 (endpoint).
- **Risco/observações:** baixo.

### Histórico: gráfico comparativo (duas séries sobrepostas)

- **Comportamento:** plota as séries A e B no mesmo gráfico de linha, cada uma com cor/legenda própria, eixo X por posição de bucket — não por data absoluta, já que A e B cobrem calendários diferentes por definição.
- **Cobre:** RF39, FNC006 item 3.
- **Priority:** P0 · **Size:** S/M
- **Critérios de aceite:**
  - Novo componente derivado de `SeriesLineChart`, com duas `<Line dataKey="valueA"/>` e `<Line dataKey="valueB"/>`, reaproveitando `format` por grandeza e `connectNulls={false}`.
  - Legenda mostra as datas de cada período (ex. "Período A: 01/09–07/09", "Período B: 08/09–14/09").
  - Bucket sem leitura aparece como lacuna na linha, nunca como 0 (RN34).
- **Depende de:** item 1 (endpoint).
- **Risco/observações:** baixo.

### Histórico: seção de diferenças (veredito)

- **Comportamento:** abaixo do gráfico, cards com total/média de cada período, diferença absoluta e percentual de B sobre A, com tom de cor por sinal da diferença.
- **Cobre:** RF39, FNC006 item 3 (diferenças).
- **Priority:** P0 · **Size:** S
- **Critérios de aceite:**
  - Reaproveita o padrão `VerdictCard` + `resolveDiffToneClass` (`comparisonTone.ts`), já usado em `AclComparisonPage`/`BrancaComparisonPage`, adaptado de "cenário A/B" para "período A/B".
  - Tolerância de "diferença desprezível" **relativa** (ex. diferença < 1% é neutra) em vez de absoluta em centavos — a grandeza varia entre V/A/kW/Hz, a tolerância em R$ usada hoje só serve às comparações tarifárias.
- **Depende de:** item 1 (endpoint), item 3 (mesma página).
- **Risco/observações:** baixo — a tolerância relativa por grandeza é regra nova; validar o valor (1%) na implementação.

### Fase 27 — Relatórios

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> **Fase concluída** (PR #475 → `staging`, 2026-10-04T20:49:52Z; épico #464 fechado manualmente ~3 min após o merge, convenção de 2026-09-17). A milestone `App v2` segue aberta até a Fase 30. **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (o corte do item 1 em dois, com os tipos alertas, qualidade e demanda virando a issue #470 e entrando também no agendamento; o período dos envios com dia 29 a 31; os tetos por usuário; a edição que preserva o calendário; entre outros) está nas seções de implementação de 2026-09-28 a 2026-10-03 e em "Replanejamento de 2026-10-04 (fechamento da Fase 27)".

> **Detalhada em 2026-09-28** — ver "Replanejamento de 2026-09-28 (detalhamento da Fase 27)" no fim do documento. Três decisões tomadas com o usuário viraram ADRs: **ADR-0023** (arquivo gerado guardado como bytes no PostgreSQL), **ADR-0024** (relatório agendado enviado como anexo) e as **6 periodicidades** do RF41 (o design desenha só 3; o select ganha as outras). Cobre RF40, RF41, RN35, RN36, FNC007 e FNC008 (sub-página Relatórios). **Destino de `/relatorios`:** a consulta de consumo por granularidade é **absorvida** — a rota passa a ser a tela de FNC007. Design: template `LumiTrack Relatório A4` e telas de Relatórios do `Home v2` (handoff `2026-09-06-lumitrack-completo`) — nada aguarda design.
>
> **Ordem interna 1 → 2 → 3 → 4 → 5:** o item 1 é a base que todos consomem; o 2 fecha o RF40 e já é entregável sozinho; o 3 valida o CRUD e a tela de agendamento; o 4 concentra o risco (calendário RN36, idempotência, e-mail); o 5 (P1) reaproveita o cálculo de próxima execução do item 3.

### Relatórios: modelo, geração e emissão sob demanda

- **Comportamento:** o usuário escolhe escopo (propriedade, área ou dispositivo), tipo (**mensal e consumo** nesta entrega; alertas, qualidade de energia e demanda ficam no item seguinte), período e formato (PDF ou CSV) e clica em "Gerar relatório"; o arquivo é gravado, imutável, e oferecido para download.
- **Cobre:** RF40 (geração), RN35, FNC007 itens 1–2.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - Modelo novo `Report` (dono, escopo, tipo, período, formato, origem manual/agendada, bytes — ADR-0023), com teto de tamanho por arquivo.
  - Módulo `report` com um gerador por tipo; PDF reaproveita `pdfkit` no template A4, CSV é formatador novo, sem dependência nova.
  - Grandeza ou dado ausente aparece como "-", nunca 0 (RN34).
  - Toda consulta passa por `resolveRootProperty` (ownership) e é parametrizada; alvo de outro usuário devolve 404.
  - Teto de intervalo do período, no padrão de `compare-periods`.
  - `/relatorios` refeita com o bloco de emissão; consulta antiga removida.
  - Testes: cada tipo × formato gera arquivo válido; alvo alheio; dado ausente.
- **Depende de:** Fase 23 (shell).
- **Risco/observações:** o corte previsto aconteceu no início da implementação (ver "Replanejamento de 2026-09-28 (implementação do item 1)"): esta entrega cobre a infraestrutura completa e os tipos mensal e consumo; os outros três tipos viram o item seguinte.

### Relatórios: tipos alertas, qualidade de energia e demanda

- **Comportamento:** o usuário também emite relatórios de alertas do período, de qualidade de energia e de demanda (este último só para propriedade do Grupo A), em PDF ou CSV.
- **Cobre:** RF40 (tipos restantes), RN35.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Um gerador por tipo, no mesmo formato de dados dos geradores existentes; tipos entram em `reportTypeSchema` e no seletor do formulário.
  - Alertas: episódios de disparo do período (`AlertTriggerEvent`) do alvo. Qualidade de energia: as grandezas elétricas por fase (tensão, fator de potência, THD, desequilíbrio), com "-" para o que o medidor não fornece.
  - Demanda: rejeitado para propriedade que não é do Grupo A; demanda medida (`MeterDemandRollup`) contra a contratada.
  - **Sem layout no design** para os três: as tabelas seguem o padrão visual do template A4, e o conteúdo exato é decidido na implementação — perguntar antes de assumir.
  - Testes: cada tipo × formato gera arquivo válido; demanda × Grupo B; dado ausente.
- **Depende de:** item anterior (infraestrutura de emissão).
- **Risco/observações:** o conteúdo dos três tipos não está especificado no handoff — é decisão de produto, não de engenharia.

### Relatórios: histórico — listar, baixar e excluir

- **Comportamento:** o bloco "Relatórios gerados" lista (paginado), baixa e exclui relatórios, manuais e agendados.
- **Cobre:** RF40 (histórico), FNC007 item 3.
- **Priority:** P0 · **Size:** S/M
- **Critérios de aceite:**
  - Download e exclusão só do dono; a exclusão remove os bytes.
  - Retenção do `Report` entra no `RetentionPurgeScheduler` (variável `DATA_RETENTION_*`, nunca hardcoded).
  - O export do titular (RF17/DSAR) inclui os relatórios.
- **Depende de:** item 1.
- **Risco/observações:** baixo; retenção e DSAR são o que costuma ser esquecido.

### Relatórios: agendamento — modelo, CRUD e sub-página Configurações → Relatórios

- **Comportamento:** o usuário cria, edita e exclui configurações de envio (escopo, tipo, formato, periodicidade, dia, destinatários) numa sub-página nova, incluída em `SETTINGS_NAV_ITEMS`; cada configuração mostra a próxima execução.
- **Cobre:** RF41 (gestão), FNC007 item 4, FNC008.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Modelo novo de configuração; periodicidade com as 6 opções do RF41 (diária, semanal, mensal, trimestral, semestral, anual).
  - Zod valida destinatários (e-mail válido, teto de quantidade) e dia de 1 a 31; configuração é do dono.
  - Função pura de "próxima execução", com relógio injetado, é a fonte única para a lista e para o item 5.
  - Testes: cada periodicidade; dia inexistente no mês (cai no último dia — RN36).
- **Depende de:** item 1.
- **Risco/observações:** o design só desenha Mensal/Semanal/Trimestral; as outras três são extensão do select, sem layout novo.

### Relatórios: execução automática e envio por e-mail

- **Comportamento:** um scheduler gera o relatório na data devida, grava no histórico com origem "agendada" e envia aos destinatários como anexo (ADR-0024).
- **Cobre:** RF41 (execução), RN36, FNC007 item 4.
- **Priority:** P0 · **Size:** M/L
- **Critérios de aceite:**
  - Scheduler no padrão de `TariffFlagSyncScheduler` (roda no boot e periodicamente), iniciado/parado em `server.ts`.
  - RN36: dia 29, 30 ou 31 em mês curto (fevereiro, bissexto, meses de 30 dias) envia no último dia, testado com relógio injetado; fuso America/Sao_Paulo.
  - Idempotência: reiniciar o servidor no mesmo dia não duplica o envio.
  - Falha de SMTP não derruba o processo, é registrada e reprocessada; recupera envios perdidos com o servidor fora do ar.
  - Limite de tamanho do anexo e de destinatários; endereço de destinatário nunca em log.
  - ROPA e aviso de privacidade atualizados com o fluxo (destinatários de terceiros).
- **Depende de:** itens 1 e 3; ADR-0024.
- **Risco/observações:** mesma classe de armadilha de calendário que RN25 na Fase 19, mais idempotência e fuso. Item mais sensível da fase.

### Relatórios: próximos envios (15 dias)

- **Comportamento:** a tela de Relatórios mostra os envios previstos para os próximos 15 dias.
- **Cobre:** FNC007 item 1.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - Calculado a partir das configurações, reaproveitando a função de próxima execução do item 3; estado vazio explícito.
- **Depende de:** item 3.
- **Risco/observações:** baixo; P1 porque não bloqueia emitir nem enviar.

### Fase 28 — Metas

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> **Fase concluída** (PR #488 → `staging`, 2026-10-05T22:35:33Z; épico #481 e as seis sub-issues #482–#487 fechados). A milestone `App v2` segue aberta até a Fase 30. **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (R$ e demanda entregues na própria fase, com decisões de produto no lugar do design que faltava; kWh, R$ e kW coexistindo no mesmo ano; o mês corrente em R$ contra a meta cheia; a demanda por pico; a API renomeada; o ajuste do link do aviso; entre outros) está em "Replanejamento de 2026-10-05 (fechamento da Fase 28 e detalhamento da Fase 29)".

> **Detalhada em 2026-10-04** — ver "Replanejamento de 2026-10-04 (detalhamento da Fase 28)" no fim do documento. Quatro decisões tomadas com o usuário: só **kWh** na primeira leva (R$ e demanda são os itens 5 e 6, aguardando design); a meta é **por propriedade**; o percentual de alerta vale para o **mês e para o ano acumulado**; meta de ano **vigente e futuros** é editável e excluível, só ano passado é imutável (a RN37 do `02-requisitos.md` é reescrita junto do item 1). Cobre RF42, RN37, RF43, FNC011, FNC013 (item 2) e FNC008 (sub-página Metas). **Design:** Home v2, sub-página Metas (card da meta vigente, gráfico meta × realizado com 4 cards, histórico, modal "Nova meta"); a seção de alertas de meta na página de Alertas e as metas de R$ e de demanda **não têm layout**.
>
> **Ordem interna 1 → 2 → 3 → 4, depois 5 e 6:** o 1 é a base de dados e de tela; o 2 acrescenta o realizado e fecha o acompanhamento; o 3 depende do realizado; o 4 depende do `Goal` e do realizado mensal. Os itens 5 e 6 só começam com o design.

### Metas de consumo (kWh): modelo, CRUD e sub-página Configurações → Metas

- **Comportamento:** o usuário cria, edita e exclui metas anuais de consumo em kWh de uma propriedade, com 12 valores mensais, ano de referência e percentual de alerta, e vê o histórico numa tabela. "Metas" entra em `SETTINGS_NAV_ITEMS`.
- **Cobre:** RF42 (parte kWh), RN37, FNC011 itens 3–4, FNC008 (sub-página Metas).
- **Priority:** P0 · **Size:** L
- **Critérios de aceite:**
  - Modelo novo `Goal` (dono, propriedade, ano, ano de referência, 12 valores mensais em kWh, percentual de alerta, marcas de "já notificado" por mês e por ano para o item 4), único por propriedade e ano.
  - A meta anual é a soma dos 12 meses. O "consumo específico alvo" do modal é só atalho de preenchimento da interface (repete o valor nos 12 campos), não é persistido.
  - Posse da propriedade por `resolveRootProperty`; propriedade alheia devolve 404. Escrita em conta de demonstração passa por `blockDemoWrite`.
  - RN37 imposta no **servidor**, com o ano contado em horário de São Paulo: meta de ano passado não edita nem exclui; criar meta de ano passado é rejeitado; vigente e futuros editam e excluem. O texto da RN37 no `02-requisitos.md` é reescrito para isso.
  - Percentual de alerta entre 10 e 100 (limites do design); valores mensais não negativos; ano entre 2020 e 2100.
  - Sub-página na tela de Configurações, filtrada pela propriedade da topbar, com card "Metas de consumo anual", botão "Nova meta", modal conforme o design e tabela de histórico (ano, meta, base de referência, situação; realizado e desvio chegam no item 2).
  - Rota nova em `AppRouter` e regra de título em `pageTitles.ts`; e2e mocka o backend inteiro, então os `page.route` das chamadas novas entram no mesmo PR.
  - Testes: RN37 (passado, vigente, futuro), unicidade por propriedade e ano, posse, demo, validação dos limites.
- **Depende de:** Fase 23 (shell de Configurações) e design existente (Home v2).
- **Risco/observações:** a unicidade por propriedade e ano é regra de banco, não só de serviço. Sem teto por usuário: a unicidade já limita o volume a um registro por ano e propriedade.

### Metas: acompanhamento (realizado, desvio e situação)

- **Comportamento:** a tela mostra o gráfico de barras meta × realizado por mês, os cards Meta do ano, Realizado até o mês corrente, Desvio acumulado e Meta do mês, e as colunas Realizado, Desvio e Situação do histórico (Em andamento, Cumprida, Não cumprida).
- **Cobre:** FNC011 item 2.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - O realizado mensal vem do `ConsumptionService` (consumo por mês da propriedade), sem recalcular consumo em outro lugar.
  - Mês sem leitura aparece como "-", nunca 0 (RN34); o desvio só considera meses com leitura.
  - Desvio acumulado compara o realizado com a meta acumulada, com o **mês corrente proporcional aos dias decorridos**. O design compara o realizado parcial com a meta cheia do mês, o que favorece o usuário no meio do mês; a divergência é deliberada e fica registrada.
  - Situação: ano vigente e futuros "Em andamento"; ano passado "Cumprida" se realizado ≤ meta, senão "Não cumprida".
  - Endpoint de acompanhamento por meta, com posse conferida; custo de consulta limitado a 12 meses de uma propriedade.
  - Testes: ano passado cumprido e não cumprido, mês sem leitura, mês corrente proporcional, ano futuro sem realizado.
- **Depende de:** item 1.
- **Risco/observações:** o realizado do mês corrente é parcial por natureza; o texto dos cards deve dizer "até" a data.

### Metas: usar como referência

- **Comportamento:** a ação "Usar como referência" numa meta de ano passado abre o modal de nova meta já preenchido: ano seguinte ao vigente, ano de referência igual ao escolhido e 12 meses preenchidos a partir do realizado daquele ano.
- **Cobre:** FNC011 item 3.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - A ação só aparece em meta de ano passado, como no design.
  - Os 12 valores vêm do realizado mensal do item 2; mês sem leitura vira campo vazio, não 0.
  - O ano de referência gravado na nova meta é o do ano escolhido.
  - Testes de componente: visibilidade da ação, preenchimento, mês sem leitura.
- **Depende de:** itens 1 e 2.
- **Risco/observações:** baixo; P1 porque criar a meta à mão já funciona sem ela.

### Metas: alerta de meta

- **Comportamento:** quando o consumo atinge o percentual configurado da meta, o usuário recebe a notificação e vê o alerta na página de Alertas. O percentual vale para a **meta do mês** e para a **meta anual acumulada**.
- **Cobre:** RF43, FNC013 item 2.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Avaliador periódico a cada 15 minutos, no padrão do `DemandAlertScheduler`: lê o realizado já agregado e nunca varre leituras brutas; nunca rejeita (uma falha de banco é registrada e a passada seguinte tenta de novo).
  - Idempotência por período: no máximo uma notificação por mês e uma por ano por meta, com atualização condicional das marcas de "já notificado" (duas instâncias do avaliador não notificam duas vezes).
  - Só metas do ano vigente são avaliadas; propriedade excluída ou alheia é ignorada sem erro.
  - O tipo da notificação em memória hoje exige `meterId` e `alertId`; meta tem propriedade, não medidor. O tipo é ajustado de forma explícita e o teste cobre a notificação de meta (ADR curta se a mudança tocar o contrato do `NotificationStore`).
  - A página de Alertas ganha a seção "Alertas de meta" com o estado atual (percentual atingido no mês e no ano, notificado ou não); o alerta de demanda segue sem tela e fica fora desta issue.
  - Nada de dado pessoal em log: só ids e códigos.
  - Testes: dispara ao cruzar o percentual, não repete no mesmo período, dispara de novo no mês seguinte, mês e ano independentes, meta sem leitura não dispara.
- **Depende de:** itens 1 e 2.
- **Risco/observações:** **a seção na página de Alertas não tem design** — aguardando design, ou o usuário autoriza reaproveitar o padrão visual da `AlertTable`. O alerta anual pode disparar já em setembro ou outubro se o ano andar acima do ritmo, o que é o comportamento pedido.

### Metas: custo (R$)

- **Comportamento:** o usuário define também metas anuais e mensais em reais, com o mesmo modelo e a mesma tela, e acompanha o realizado em custo.
- **Cobre:** RF42 (parte custo), FNC011 item 1.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Unidade da meta (kWh ou R$) escolhida no formulário; o realizado usa `costBrl` do `ConsumptionService`, sem recalcular tarifa.
  - O alerta do item 4 também avalia metas em R$.
  - Ausência de custo (propriedade sem tarifa calculável) aparece como "-".
- **Depende de:** itens 1, 2 e 4; **aguardando design** do formulário e da tela em reais (o Painel do design já desenha a meta em R$, as Configurações não).
- **Risco/observações:** decidir na chegada se kWh e R$ coexistem para o mesmo ano e propriedade (a unicidade do item 1 passa a incluir a unidade).

### Metas: demanda (Grupo A)

- **Comportamento:** para propriedade do Grupo A, o usuário define meta mensal de demanda em kW e acompanha a demanda medida contra ela.
- **Cobre:** RF42 (parte demanda), FNC011 item 1.
- **Priority:** P2 · **Size:** M
- **Critérios de aceite:**
  - Disponível só para propriedade com `tariffGroup` do Grupo A, lido da árvore de cadastro que já traz o campo; propriedade do Grupo B rejeita no servidor.
  - A demanda medida vem de `MeterDemandRollup`. Ausência de janela medida aparece como "-" (a semântica de `buildDemand`, que respeita a RN34), não como 0 (a de `measuredDemandKwFor`); a Fase 29 usa a mesma, sem criar uma terceira.
- **Depende de:** itens 1 e 2; **aguardando design**.
- **Risco/observações:** meta de demanda é um teto mensal de kW, distinto da demanda contratada; o design não os separa, e isso é decisão de produto a confirmar com o desenho.

### Fase 29 — Painel v2: widgets novos

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30).

> **Fase concluída** (PR #495 → `staging`, 2026-10-08T23:07:17Z; épico #489 e as cinco sub-issues #490–#494 fechados). A milestone `App v2` segue aberta até a Fase 30. **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (kWh diário aberto no backend para o Grupo A e a Branca, R$ do Mês só da parte variável, paleta categórica nova de tokens, demanda do dia vinda das leituras e não do rollup, degrau da contratada na Azul, entre outros) está em "Replanejamento de 2026-10-08 (fechamento da Fase 29 e detalhamento da Fase 30)".

> **Detalhada em 2026-10-05** — ver "Replanejamento de 2026-10-05 (fechamento da Fase 28 e detalhamento da Fase 29)" no fim do documento. Completa o Painel do handoff `Home v2` (FNC004 itens 3–6); a bandeira vigente e os alertas em disparo (itens 1–2) já existem. **Decisão do usuário: os blocos atuais do Painel ficam** (KPIs de consumo e custo, potência em tempo real, histórico e comparação entre propriedades), mesmo que o design v2 não os desenhe — os widgets novos entram na ordem do design (demanda ou bandeiras e alertas, depois consumo de hoje e peso por medidor, depois meta) e os blocos atuais descem, como divergência deliberada, o mesmo critério da Fase 24. **Design:** `Home v2` → Painel, nos blocos "Demanda atual vs. contratada", "Consumo de hoje", "Peso de cada medidor" e "Meta de consumo" (pronto; nada aguarda design). Tudo é filtrado pela propriedade da topbar.
>
> **Ordem interna 1 → 2 → 3 → 4 → 5:** a meta primeiro, com a Fase 28 fresca; a tabela de consumo de hoje antes da pizza, que reaproveita os hooks do resumo; a demanda depois, porque é o único item com backend novo; a faixa de ponta por último, e a primeira a sair se a fase apertar.

### Painel: meta de consumo

- **Comportamento:** o Painel ganha o bloco "Meta de consumo" da propriedade, com alternância **Mês | Ano** e **kWh | R$**: os cards Meta do mês (ou do ano), Acumulado até a data, Projeção de fechamento e Situação (±x% vs. meta), e o gráfico do acumulado contra o ritmo da meta. O link "Ver metas" leva a `/configuracoes/metas?propertyId=` da propriedade.
- **Cobre:** FNC004 item 5, FNC011 (leitura no Painel).
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - O Ano usa `GET /api/goals/progress`; o Mês usa o consumo diário do mês corrente da propriedade (`GET /api/consumption`, granularidade dia, em kWh e em R$), sem recalcular consumo nem custo em outro lugar.
  - Propriedade sem meta do ano corrente na unidade escolhida mostra um estado vazio com o link para criá-la; unidade sem meta não esconde a outra.
  - Mês ou dia sem leitura aparece como "-", nunca 0, e fica fora do acumulado.
  - A projeção de fechamento e a situação são funções puras com teste (mês no início, no meio e no fim; ano com meses sem leitura; meta zerada).
  - Gráfico acessível: tabela `sr-only` com os valores e `accessibilityLayer={false}` no desenho oculto (lição do gráfico de Metas).
  - e2e mocka o backend inteiro: conferir os `page.route` do Painel.
- **Depende de:** Fase 28 e Fase 23. **Design:** `Home v2` → Painel → "Meta de consumo" (pronto).
- **Risco/observações:** **a projeção em R$ herda o problema do custo fixo da Fase 28** — o custo do mês já traz cobranças fixas desde o dia 1, então projetar "acumulado ÷ dias × total" infla o fechamento nos primeiros dias; decidir na chegada entre projetar só a parte variável e ocultar a projeção em R$ nos primeiros dias do mês. A meta de demanda (kW) não está no desenho do Painel e fica fora.

### Painel: consumo de hoje (tabela hierárquica)

- **Comportamento:** a tabela "Consumo de hoje" mostra Propriedade → Áreas → Dispositivos, com kWh e R$ do dia, expansível por nível ("abra a hierarquia para ver áreas e dispositivos").
- **Cobre:** FNC004 item 3.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - A hierarquia vem de `usePropertyTree`; os valores, de `GET /api/consumption/summary` com granularidade dia e o dia de hoje em São Paulo, em lotes de até 50 ids por tipo de alvo (propriedade, área e dispositivo), sem backend novo e em número constante de consultas por tipo.
  - Nó sem medidor mostra "-"; R$ ausente (Grupo A e Branca, onde o custo não é calculável por área) também; o total de um nó não é a soma dos filhos, porque cada nível tem o seu medidor.
  - Acessível: `role="tree"` ou `treegrid`, `aria-expanded`, navegação por setas e Enter, foco visível (WCAG 2.2 AA).
  - Estados de carregamento, erro e propriedade sem medidor com os padrões existentes.
  - Testes de componente (expandir e recolher, nós sem medidor, custo ausente) e e2e com os `page.route` de `summary`.
- **Depende de:** Fase 23 (`usePropertyTree`). **Design:** `Home v2` → Painel → "Consumo de hoje" (pronto).
- **Risco/observações:** baixo; o resumo omite quem não tem medidor, então a árvore precisa tratar a ausência sem esconder o nó.

### Painel: peso de cada medidor

- **Comportamento:** a pizza "Peso de cada medidor" mostra a participação de cada **área com medidor** da propriedade no consumo do mês corrente, com legenda em %. O menu "N de M medidores" marca e desmarca áreas, com "Selecionar todos" e "Limpar seleção".
- **Cobre:** FNC004 item 4.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - **Decisão do usuário:** entram só as áreas com medidor, o nível que o design mostra e que não conta o consumo duas vezes; o medidor geral da propriedade e os de dispositivo ficam fora.
  - Valores de `GET /api/consumption/summary` (granularidade mês, ids das áreas); o percentual é sobre as áreas selecionadas.
  - Sem seleção: "Selecione ao menos um medidor."; sem área com medidor: estado vazio dedicado.
  - Cores da paleta de gráficos dos tokens; tabela `sr-only` com nome, kWh e % e desenho fora da árvore de acessibilidade, sem foco por teclado.
  - Testes: percentuais, seleção e limpeza, área sem medidor.
- **Depende de:** item de consumo de hoje (hooks do resumo). **Design:** `Home v2` → Painel → "Peso de cada medidor" (pronto).
- **Risco/observações:** o nome "medidor" no design é, na prática, a área; manter o rótulo do design e dizer "áreas" no texto de apoio.

### Painel: demanda atual × contratada (Grupo A)

- **Comportamento:** só para propriedade do Grupo A, o Painel ganha o bloco "Demanda atual vs. contratada": os cards Demanda atual, Máxima do mês, Contratada e Ultrapassagem, o gráfico do dia com as linhas **Medida** e **Contratada**, e a modalidade na nota ("modalidade Verde · medição a cada 15 min").
- **Cobre:** FNC004 item 6, RF28 (leitura no Painel).
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - Endpoint novo, com posse da propriedade conferida e Grupo B recusado no servidor; o bloco nem aparece para Grupo B. Lê `MeterDemandRollup` (maior potência média de 15 minutos entre os postos, ÷ 1000, em kW).
  - **Semântica de demanda unificada:** janela sem medição é ausência ("-"), nunca 0 kW, a mesma da meta de demanda (`GoalConsumptionReader`) e do relatório de demanda; não nasce uma terceira. A demanda contratada vem de `contractedDemand.ts`.
  - "Ultrapassagem" mostra o percentual sobre a contratada e "sem ultrapassagem" quando não passou.
  - Gráfico acessível (tabela `sr-only`, `accessibilityLayer={false}`).
  - Testes: Grupo B, propriedade alheia, dia sem janela medida, máxima do mês, ultrapassagem.
- **Depende de:** Fases 19/20 (demanda medida e contratada do Grupo A). **Design:** `Home v2` → Painel → "Demanda atual vs. contratada" (pronto).
- **Risco/observações:** a modalidade Azul tem demanda contratada na ponta e fora da ponta, e o design desenha uma linha só (o protótipo é Verde); decidir o desenho na chegada. O dia sem leitura do protótipo é sintético; o dado real tem buracos.

### Painel: faixa de horário de ponta (Grupo A)

- **Comportamento:** no bloco de meta, para propriedade do Grupo A, a faixa "Horário de ponta" mostra a janela de ponta e dos dias excluídos e o percentual do consumo do mês que caiu na ponta.
- **Cobre:** FNC004 (complemento do item 5).
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:**
  - O percentual vem do kWh por posto da conta do Grupo A (a mesma fonte da fatura), e a janela, da configuração da distribuidora — nada de "18h–21h" escrito no código.
  - Sem consumo no mês ou sem posto calculável, a faixa mostra "-" ou some; nunca 0%.
  - Não aparece para o Grupo B.
- **Depende de:** item da meta no Painel. **Design:** `Home v2` → Painel → faixa dentro de "Meta de consumo" (o protótipo traz o percentual fixo em 31%).
- **Risco/observações:** é o primeiro a sair se a fase apertar, sem afetar o resto.

### Fase 30 — Sessões ativas

**Entrega (milestone):** `App v2 — navegação, histórico, relatórios e metas` (Fases 23–30). **É a última fase da entrega: ao concluí-la, fechar a milestone no GitHub.**

> **Fase concluída** (PRs #502 e #503 → `staging`, 2026-10-09; issues #500 e #501 fechadas, sem épico: 2 itens independentes, um PR por item). A milestone `App v2` ficou com 0 issues abertas e foi fechada no GitHub em 2026-10-12. **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (`sessionId` nas duas tabelas de token em vez de "visão sem tabela nova", a atual sem botão, a cascata de reuso do refresh, a janela de graça, a auditoria `SESSION_REVOKE`/`REVOKED_TOKEN_USE`, entre outros) está em "Replanejamento de 2026-10-09 (fechamento da Fase 30 e detalhamento da Fase 31)".

> **Detalhada em 2026-10-08** — ver "Replanejamento de 2026-10-08 (fechamento da Fase 29 e detalhamento da Fase 30)" no fim do documento. Lista os dispositivos e origens onde a conta está autenticada e permite encerrar qualquer sessão, ou todas as outras de uma vez (RF44, FNC012). **Onde vive:** dentro da página Segurança (`/seguranca`), como no design — Perfil e Segurança permanecem telas próprias, não migram para Configurações (decisão de 2026-09-19). **Design:** `Home v2` → Segurança → "Sessões ativas" (pronto: título, "Encerrar todas as outras", e por sessão ícone, dispositivo com selo da sessão atual, origem, último acesso e o botão de encerrar). **Achado de 2026-10-08:** a página Segurança de hoje não tem nenhum bloco de sessões, e `AuthToken` (mobile) e `RefreshToken` (web) guardam só canal, validade e datas — nenhum dispositivo, IP ou user-agent. Sem captar algo no login, a lista só diria "Web" ou "Mobile" e a data, o que não cumpre o "dispositivo, origem" do RF44. **A decisão de produto é o primeiro passo da fase** (item 1).
>
> **Ordem interna 1 → 2:** ver as sessões primeiro, porque carrega a decisão do que captar e a migração; encerrar depois, que só age sobre o que já está listado.

### Sessões: ver as sessões ativas da conta

- **Comportamento:** o bloco "Sessões ativas" da página Segurança lista cada sessão em que a conta está autenticada — web (refresh token vigente) e mobile (token ativo) —, com o dispositivo, a origem e o último acesso, e o selo "esta sessão" na sessão do próprio navegador. Em modo de demonstração a lista é representativa, como diz o FNC012.
- **Cobre:** RF44 (leitura), FNC012 itens 1 e 3.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  - **Decisão registrada antes do código** (ADR e item do `07`): o que se capta no login para "dispositivo, origem" — só canal e data, ou também user-agent resumido e IP. **LGPD (`09`):** IP e user-agent são dado pessoal; se entrarem, definir base legal (segurança da conta, legítimo interesse), minimização (user-agent reduzido a navegador e sistema, IP truncado ou só o suficiente para a pessoa se reconhecer), retenção atrelada à vida da sessão e inclusão no ROPA e na exportação do titular.
  - Endpoint de listagem só das sessões do próprio usuário, ownership no servidor, sem devolver o valor do token nem o hash; contas de demonstração devolvem uma lista representativa.
  - Sessão expirada, revogada ou já rotacionada não aparece; a sessão atual é identificada sem expor o token.
  - Estados de carregamento, erro e conta sem outra sessão, com os padrões existentes; acessível (lista com leitor de tela, rótulo do botão por sessão).
  - Migração sem quebrar sessões já abertas: sessão antiga sem origem aparece como "Origem não registrada", nunca com dado inventado.
  - Testes: ownership (sessão alheia nunca listada), expiradas e revogadas fora, sessão atual marcada, sessão antiga sem origem, demonstração; e2e com os `page.route` da Segurança (o app logado cai em 401 se faltar mock).
- **Depende de:** Fase 23. **Design:** `Home v2` → Segurança → "Sessões ativas" (pronto).
- **Risco/observações:** o dado que se capta muda o escopo (migração, LGPD, ROPA). A decisão deve sair na chegada, antes de abrir a issue com critérios finais. O `Session` pode ser só uma visão sobre `RefreshToken` e `AuthToken`, sem tabela nova, se a decisão for "canal e data".

### Sessões: encerrar uma sessão ou todas as outras

- **Comportamento:** cada sessão da lista tem o botão de encerrar, e "Encerrar todas as outras" encerra tudo menos a sessão atual, com confirmação. A sessão encerrada deixa de funcionar na hora: o refresh token e o token de acesso dela são revogados.
- **Cobre:** RF44 (encerramento), FNC012 item 2.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - Encerrar uma sessão revoga o refresh token e toda a cadeia de rotação dele (reuso de um token já trocado continua sendo sinal de roubo), ou o `AuthToken` mobile; encerrar a própria sessão atual pede confirmação e leva ao login.
  - "Encerrar todas as outras" nunca encerra a sessão atual e age só nas sessões do próprio usuário; id de sessão alheio é recusado no servidor (403 ou 404 sem vazar a existência).
  - Contas de demonstração não encerram sessão (`blockDemoWrite`).
  - A ação é registrada no log de auditoria existente, sem token nem IP em log.
  - Testes: ownership, revogação efetiva (a sessão encerrada falha na próxima chamada e no refresh), a atual preservada em "todas as outras", demonstração bloqueada; e2e do encerramento com confirmação.
- **Depende de:** item 1. **Design:** `Home v2` → Segurança → "Sessões ativas" (botão por sessão e "Encerrar todas as outras"; **a confirmação não está no desenho**, marcar para sincronizar com o Claude Design).
- **Risco/observações:** baixo, desde que a revogação cubra os dois canais. É a fase de menor valor de produto do bloco (conveniência e segurança da conta, não monitoramento de energia), por isso fica por último.

### Fase 31 — Simulador IoT e revisão do design

**Entrega (milestone):** `Simulador IoT` (milestone #3), com a #315 já vinculada. A milestone não pertence à `App v2`.

> **Gate:** depois de reiniciar a VPS, os 11 medidores têm leitura nova em até 3 minutos, com as mudanças feitas no painel; a Casa Demo e a Metalúrgica Demo consomem só nos horários programados; a Metalúrgica Demo é lida por Modbus TCP e RTU; uma conta comum não consegue ligar um medidor ao simulador; textos, landing, e-mails e relatório PDF seguem a cópia de 2026-12-28.
>
> **Ordem de execução:** o item 1 abre a fase. O épico A (itens 2 a 7) vem agora, antes da Fase 34, e vai até a produção. Depois das Fases 34, 35 e 36 vêm o épico C (itens 13 a 17) e, por último, o épico B (itens 8 a 12). Os números dos itens não mudam com a ordem. O item 4 vem antes do 5: com a carga programada, um medidor em 0 W abriria alerta fora do horário.
>
> **Design:** `.agents/design/2026-12-28-lumitrack-design/` (ADR-0035).
>
> **Migrações:** uma, aditiva, no item 4. O item 12 altera dados das contas de demonstração por script, sem mudar o schema. O épico C não prevê nenhuma.

### 1. Entrada na fase: ADRs, requisitos e telas no repositório

- **Comportamento:** o repositório passa a ter tudo o que os outros itens consultam.
- **Cobre:** FNC009 (decisão).
- **Priority:** P2 · **Size:** S
- **Critérios de aceite:**
  1. ADRs 0033, 0034 e 0035 em `.agents/docs/adr/`, com status "aceita" e no índice de `.agents/docs/README.md`.
  2. `02-requisitos.md` atualizado com o patch, e a decisão do Modbus fora do `07-decisoes-em-aberto.md`.
  3. O canvas inteiro exportado em `.agents/design/2026-12-28-lumitrack-design/`. O `README.md` de design e o `10-design-system.md` o declaram vigente (ADR-0035).
  4. Épicos e sub-issues criados na milestone, e este texto no `roadmap.md`.
- **Estado:** concluído em 2026-12-28. O critério 4 foi atendido para o épico A (#680, com as sub-issues #681 a #686). Os épicos B e C são criados quando chegar a vez deles.
- **Depende de:** —.
- **Risco/observações:** as ADRs 0033 e 0034 serão revistas quando os itens que dependem delas forem implementados. A ADR do ciclo de vida da sessão WEB, da Fase 34, passa a ser a 0037 (a 0036 ficou com o encerramento do ambiente no Render e no Neon, #689).

### Épico A — Continuidade e consumo realista

- **Priority:** P2 · **Size:** XL
- **Branch:** `epic/680-simulador-consumo-realista`, a partir de `staging`. Todas as sub-issues são implementadas nela, com um único PR para a `staging`. Épico #680.
- **Estado:** concluído em 2026-12-29: itens 2 a 7 em produção pela promoção #692, e o #680 e as sub-issues fechados.

### 2. Configuração gravada em arquivo

- **Issue:** #681.
- **Comportamento:** o que o administrador muda no painel continua valendo depois de um reinício, de um deploy ou de um reset da VPS.
- **Cobre:** RF50, RNF12, RNF15, FNC014. ADR-0034.
- **Priority:** P2 · **Size:** M
- **Áreas:** `iot-simulator/server` (`simulation/store.ts`, `index.ts`, `config/env.ts`, `Dockerfile`), `docker-compose.yml`, `deploy/`.
- **Critérios de aceite:**
  1. Reiniciar o contêiner mantém redes, medidores, identificadores e o que estava desligado. Medidor de demonstração removido continua removido.
  2. Sem arquivo, o simulador cria os 11 medidores. Com arquivo ilegível, preserva o arquivo com outro nome, registra o erro e cria os 11.
  3. Teste automático interrompe o processo durante a gravação, várias vezes, e o arquivo sempre abre completo, na versão anterior ou na nova.
  4. Falha de gravação aparece no log e no `/health`, sem mudar o código 200.
  5. O `update-production.sh` deixa de chamar o `seed-simulator-devices.sh`, que fica como script que só avisa e termina com sucesso. O teste de paridade e o `scripts/simulator-devices.test.mjs` saem.
  6. Depois da promoção, reset real da VPS, com a hora da última leitura dos 11 medidores anotada (RNF12).
- **Depende de:** item 1.
- **Risco/observações:** apagar o script de seed neste PR pararia o primeiro deploy, porque quem roda é o `update-production.sh` antigo, já carregado. Ele sai na promoção seguinte. O valor de 3 minutos do RNF12 ainda não foi medido na VPS.

### 3. Só conta de demonstração usa o simulador

- **Issue:** #682.
- **Comportamento:** uma conta comum que tenta apontar um medidor para o simulador recebe uma recusa com a explicação.
- **Cobre:** RN42.
- **Priority:** P2 · **Size:** M
- **Áreas:** `backend/src/modules/meter`, `iot-worker/IoTConnectionManager.ts`, `shared/security/outboundHost.ts`, `config/env`.
- **Critérios de aceite:**
  1. Os endereços do simulador vêm de uma variável do backend, com o valor de cada ambiente no `.env.example`. A comparação ignora maiúsculas e ponto final e cobre o nome e os endereços IP para onde ele aponta.
  2. Cadastro e edição por conta comum são recusados, com teste de rota para cada um.
  3. A cada conexão, inclusive na subida do backend, medidor de conta comum que aponta para o simulador não conecta e não é tentado de novo.
  4. Em desenvolvimento, uma variável explícita libera a conta comum. Em produção, o backend não sobe com ela ligada.
  5. Os 11 medidores de demonstração continuam conectando.
- **Depende de:** item 1.
- **Risco/observações:** hoje a configuração de conexão não traz o dono do medidor, então `findAllConnectionConfigs` precisa buscá-lo. A conta de demonstração é reconhecida por `DEMO_ACCOUNT_EMAILS`, a mesma lista do `authenticate`. A porta serial virtual entra no item 11, quando passar a existir.

### 4. Alerta só acima da faixa

- **Issue:** #683.
- **Comportamento:** ao criar ou editar um alerta de potência, o usuário escolhe se ele dispara nos dois lados da faixa ou só acima dela.
- **Cobre:** RF59, RN32.
- **Priority:** P2 · **Size:** M
- **Áreas:** `backend/prisma/schema.prisma`, `modules/alert`, `modules/report`, `shared/pdf/dataExportPdf.ts`, `frontend/src/components/alert`, `seed-demo/alerts.ts`.
- **Critérios de aceite:**
  1. Migração aditiva, com padrão "dois lados" mantido no banco. Os alertas atuais não mudam de comportamento.
  2. Alerta "só acima" em medidor a 0 W não abre episódio. Um episódio aberto por excesso fecha quando a potência cai para qualquer valor abaixo do limite.
  3. Trocar a opção de um alerta com episódio aberto encerra e grava o episódio (RN33).
  4. O lado vigiado aparece na lista de alertas, no relatório de alertas e na exportação de dados do titular.
  5. O seed cria os alertas de demonstração como "só acima". Um script idempotente muda os que já existem nas duas contas, sem apagar os episódios.
- **Depende de:** item 1. **Design:** pronto.
- **Risco/observações:** no staging, a migração é aplicada à mão no Neon depois do merge (`DEPLOY.md`). O script roda na VPS antes do deploy do item 5 ou junto com ele.

### 5. Carga programada e medidor geral somado, no servidor

- **Issue:** #684.
- **Comportamento:** cada medidor consome nos dias e horários dele e envia 0 W no resto do tempo. O medidor geral mostra a soma dos outros.
- **Cobre:** RF57 e RF58 (servidor), RN43, RN44, RN45, RN49.
- **Priority:** P2 · **Size:** L
- **Áreas:** `iot-simulator/server/src/simulation` (módulo novo de programação, `signalGenerator.ts`, `simulationEngine.ts`, `demoBootstrap.ts`) e rotas de `api/`.
- **Critérios de aceite:**
  1. Os três modos funcionam: sempre ligado, horário fixo e acionamentos variáveis. São até 10 regras por medidor, e a API recusa regra sem dia, com duração invertida ou que não cabe na janela.
  2. O sorteio respeita quantidade, duração e janela, sem sobreposição. O teste usa semente fixa e relógio controlado.
  3. Janela que passa da meia-noite pertence ao dia em que começa. O teste roda com a máquina em UTC.
  4. Reiniciar não muda o sorteio do dia. Editar uma regra refaz só os acionamentos futuros.
  5. Com a carga desligada, a amostra traz tensão e frequência normais, corrente e potências em zero e fator de potência nominal, e o `IoTDataProcessor` a aceita.
  6. Fora do ar, anomalia, acionamento manual e programação seguem essa precedência, com teste para cada par.
  7. A potência do medidor geral é igual à soma dos submedidores mais a carga de base, no mesmo instante. Submedidor fora do ar continua na soma.
  8. Os 11 medidores saem com a "Programação inicial da demonstração" do `02` (FNC015).
- **Depende de:** itens 2 e 4.
- **Risco/observações:** o consumo da demonstração cai de 2.520 para cerca de 480 kWh por mês na casa e de 13.680 para cerca de 2.300 kWh na metalúrgica. Por algum tempo, comparações entre períodos e metas vão mostrar essa queda. A VPS que já tem arquivo gravado precisa receber a programação na conversão do formato.

### 6. Painel novo, com programação e tema escuro

- **Issue:** #685.
- **Comportamento:** o administrador gerencia redes, medidores e programações num painel com o logo do LumiTrack, tema claro e escuro, no computador ou no celular.
- **Cobre:** RF47, RF57 e RF58 (painel), RNF14, FNC009, FNC015.
- **Priority:** P2 · **Size:** L
- **Áreas:** `iot-simulator/ui`.
- **Critérios de aceite:**
  1. As telas seguem a cópia exportada no item 1, em 320, 390 e 1440 px, sem rolagem horizontal da página.
  2. O tema segue o sistema até o administrador escolher outro, e a escolha fica guardada.
  3. Todas as ações funcionam pelo teclado, com foco visível. Uma verificação automática de acessibilidade passa nos dois temas, e o contraste atende à WCAG 2.2 AA.
  4. O editor de programação mostra o exemplo do dia e o consumo estimado antes de salvar, e aponta o campo com erro.
  5. O administrador aciona a carga por um tempo definido e encerra antes do prazo.
  6. Sem conexão com o simulador, o painel avisa, mantém os últimos dados identificados como desatualizados e tenta reconectar.
  7. Nesta entrega, o formulário de rede oferece só o MQTT. Os protocolos Modbus aparecem com os itens 9 e 11.
- **Depende de:** item 5. **Design:** pronto.
- **Risco/observações:** é o maior diff do épico. Se passar do limite de revisão, separe layout e tema da edição de programação.

### 7. Painel na VPS por túnel SSH

- **Issue:** #686.
- **Comportamento:** o administrador abre um túnel SSH, acessa o painel no navegador e entra com o token do simulador. Ninguém alcança o painel pela internet.
- **Cobre:** RNF13, RF47.
- **Priority:** P2 · **Size:** M
- **Áreas:** `iot-simulator/server` (`Dockerfile`, `api/`), `iot-simulator/ui`, `docker-compose.yml`, `DEPLOY.md`.
- **Critérios de aceite:**
  1. A imagem inclui o painel, e o servidor do simulador o entrega. A porta é publicada só em `127.0.0.1`, como a do Uptime Kuma.
  2. De fora da VPS, a porta do painel, a 1883 e as portas Modbus não respondem.
  3. O token não aparece no JavaScript gerado nem em URL. O `VITE_SIMULATOR_API_TOKEN` deixa de existir.
  4. O acesso troca o token por um cookie `httpOnly` com `SameSite=Strict`. A sessão dura 12 horas e pode ser encerrada pelo painel. Depois de cinco tokens errados, a API recusa novas tentativas por 15 minutos. Sessão vencida volta para a tela de acesso, e o simulador continua funcionando.
  5. Pedido com `Origin` ou `Host` diferente do endereço do painel é recusado. Sem isso, outra página aberta no mesmo navegador poderia chamar a API durante o túnel.
  6. O cabeçalho `Authorization` continua aceito para scripts, e o SSE funciona com o cookie.
  7. O `DEPLOY.md` ensina a abrir o túnel, e o `RUNBOOK_INCIDENTES.md` deixa de dizer que trocar o token exige reconstruir o painel.
- **Depende de:** item 6. **Design:** pronto.
- **Risco/observações:** no Render, a API do simulador fica fechada no contêiner, e o painel continua sem acesso externo.

### Épico B — Modbus TCP e RTU

- **Priority:** P2 · **Size:** XL
- **Branch:** `epic/N-simulador-modbus`, a partir de `staging`.
- **Executa:** depois da promoção do épico C à `main`.

### 8. Leitura Modbus com tipo, escala e todas as grandezas

- **Comportamento:** o usuário informa o registrador, o tipo e a escala de cada grandeza de um medidor Modbus, e o LumiTrack mostra o valor certo, inclusive por fase.
- **Cobre:** RF55, RF56 e a #315 na parte do Modbus. ADR-0033, seção 4.
- **Priority:** P2 · **Size:** L
- **Áreas:** `iot-worker/connectionConfigSchema.ts`, `protocols/ModbusTcpConnection.ts` e `ModbusRtuConnection.ts`, `modules/meter/meter.schema.ts`, `frontend/src/components/meter`.
- **Critérios de aceite:**
  1. Fator de potência 0,92 gravado como 920, com escala 0,001, chega como 0,92. Potência de 70.001 W em 32 bits chega inteira. Potência reativa negativa mantém o sinal.
  2. Registradores vizinhos são lidos num pedido só, até 125 por vez. O backend não lê endereço que o usuário não configurou.
  3. Resposta com quantidade de registradores diferente da pedida é descartada.
  4. Medidor já cadastrado no formato antigo continua lendo igual, sem migração do banco.
  5. As grandezas opcionais ausentes aparecem como "-" (RN34).
  6. O formulário permite configurar todas as grandezas, e a edição de um medidor antigo mostra 16 bits e escala 1.
  7. O formulário ganha endereço de unidade, intervalo de leitura e, no RTU, velocidade da linha. O backend já aceita os três campos, que a tela atual não mostra.
  8. O servidor recusa endereço de unidade fora de 1 a 247, velocidade diferente de 9600, 19200, 38400 ou 115200 e intervalo de leitura fora de 1 a 4 segundos. Sem intervalo informado, a leitura é a cada 2 segundos.
- **Depende de:** item 1. **Design:** pronto.
- **Risco/observações:** a ordem das palavras de 32 bits segue a ADR (parte alta primeiro) e ainda não foi conferida com o CCK 7200D. A #315 continua aberta para o PROFINET.

### 9. Modbus TCP no simulador

- **Comportamento:** o administrador cria uma rede Modbus TCP, e o LumiTrack lê os medidores dela como leria um equipamento.
- **Cobre:** RF52, RN46, RF47, FNC009. ADR-0033, seções 1 e 5.
- **Priority:** P2 · **Size:** L
- **Áreas:** `iot-simulator/server` (módulo Modbus novo, `simulation/types.ts`, `api/schemas.ts`), `iot-simulator/ui`, CI.
- **Critérios de aceite:**
  1. Teste de integração no CI: o adaptador do backend lê as 25 grandezas do servidor do simulador, e os valores batem com a última amostra. O teste fica no backend, sobe o simulador como processo e fala com ele por TCP, sem importar o código dele.
  2. Unidade inexistente ou medidor fora do ar devolve falha, e nenhum valor é inventado.
  3. O sistema recusa unidade repetida ou fora de 1 a 247 e mostra qual medidor já a usa.
  4. Rede com medidores não muda de protocolo.
  5. O painel mostra o endereço de conexão da rede e a unidade de cada medidor.
  6. A porta 1502 não é publicada no `docker-compose.yml`.
- **Depende de:** itens 6 e 8. **Design:** pronto.
- **Risco/observações:** o arquivo de estado do simulador (ADR-0034) está na versão 2 e passa para a 3, com conversão das duas anteriores.

### 10. Porta serial compartilhada no backend

- **Comportamento:** vários medidores Modbus RTU na mesma linha são lidos sem que um atrapalhe o outro.
- **Cobre:** RF54. ADR-0033, seção 3.
- **Priority:** P2 · **Size:** M
- **Áreas:** `iot-worker/protocols/ModbusRtuConnection.ts` e módulo novo do barramento, `modules/meter/meter.service.ts`.
- **Critérios de aceite:**
  1. Três medidores na mesma porta são lidos em fila, cada um com os próprios valores.
  2. Um medidor mudo não impede a leitura dos outros, e a porta continua aberta.
  3. Resposta que chega depois do prazo não é entregue como resposta de outro pedido.
  4. Remover um medidor mantém a porta aberta para os demais. O último a sair a fecha.
  5. O cadastro recusa velocidade diferente da que já está em uso na porta, sem citar o outro medidor.
- **Depende de:** item 8.
- **Risco/observações:** o teste precisa de porta serial virtual, então o CI usa o `socat`.

### 11. Modbus RTU no simulador, com a ponte serial

- **Comportamento:** o administrador cria uma linha RTU no simulador, e o backend a enxerga como uma porta serial.
- **Cobre:** RF53, RN42 (porta serial), RNF13. ADR-0033, seções 1, 2 e 6.
- **Priority:** P2 · **Size:** M
- **Áreas:** `iot-simulator/server`, `iot-simulator/ui`, `backend/Dockerfile`, `docker-compose.yml`, CI.
- **Critérios de aceite:**
  1. Teste de integração no CI: três unidades numa linha, lidas pelo adaptador do backend através da porta serial virtual, sem valor trocado. Como no item 9, o teste fica no backend e sobe o simulador como processo.
  2. Reiniciar o simulador não exige reiniciar o backend, e a leitura volta em poucos segundos.
  3. O `SIGTERM` chega ao Node, que grava o minuto corrente antes de sair, na VPS.
  4. `docker compose run backend prisma migrate deploy` funciona e não abre a ponte.
  5. Conta comum não consegue cadastrar a porta serial do simulador, nem pelo atalho, nem pelo caminho em `/dev/pts`.
  6. A linha mantém a mesma porta TCP depois de um reinício, e o painel a mostra.
  7. A verificação de vulnerabilidades das imagens passa com o `socat` instalado.
- **Depende de:** itens 9 e 10. **Design:** pronto.
- **Risco/observações:** o `socat` 1.7.4.4 instala pelo `apt` na imagem base do backend e cria a porta virtual sem root, conferido em 2027-01-02. A ADR-0033 testou a 1.8.0.0. Falta a verificação de vulnerabilidades da imagem com o pacote (critério 7).

### 12. Metalúrgica Demo em Modbus, sem perder o histórico

- **Comportamento:** o medidor geral e o Administrativo passam a ser lidos por Modbus TCP. Torno, solda e compressor passam a dividir uma linha RTU. Leituras, alertas e histórico continuam lá.
- **Cobre:** RN47, RN48, RF56.
- **Priority:** P2 · **Size:** M
- **Áreas:** `backend/prisma/seed-demo/topology.ts` e script novo, `iot-simulator/server/src/simulation/demoBootstrap.ts`, `DEPLOY.md`.
- **Critérios de aceite:**
  1. Instalação nova já nasce em Modbus, com leitura a cada 2 segundos.
  2. Um script idempotente troca a conexão dos cinco medidores existentes sem mudar os identificadores. A contagem de leituras, alertas e episódios é igual antes e depois.
  3. O script aceita o caminho de volta para MQTT.
  4. O simulador converte os mesmos cinco medidores no arquivo já gravado, se ainda estiverem com o tópico original.
  5. A aba "Grandezas Elétricas" mostra as mesmas grandezas que mostrava por MQTT.
  6. O consumo medido em uma hora por Modbus difere em menos de 1% do consumo gerado pelo simulador.
- **Depende de:** itens 3 e 11.
- **Risco/observações:** o seed da demonstração apaga as leituras e não serve para esta troca. Entre o deploy do simulador e o script, a Metalúrgica Demo fica alguns minutos sem leitura. O backend precisa ser reiniciado depois do script, porque só lê os medidores ao subir. O limite de 1% é uma sugestão.

### Épico C — Textos, e-mails e relatório PDF

- **Priority:** P2 · **Size:** XL
- **Branch:** `epic/724-revisao-design`, a partir de `staging`.
- **Executa:** depois das Fases 34, 35 e 36, antes do épico B.
- **Situação:** na `staging` desde 2027-01-02 (PR #730; épico #724, itens 13 a 17 nas sub-issues #725 a #729, mais o #731). Aguarda a promoção à `main`.

### 13. Textos, mensagens de erro e landing

- **Comportamento:** o app e a landing passam a falar como na cópia nova, e as mensagens de erro chegam em português claro.
- **Cobre:** RNF10, RNF11.
- **Priority:** P2 · **Size:** M
- **Áreas:** `frontend/src` (páginas, componentes, formatadores), mensagens de erro em `backend/src/modules`, `backend/src/shared/legal/consentVersion.ts`, testes e `frontend/tests/e2e`.
- **Critérios de aceite:**
  1. Os textos das telas de acesso, painel, análise, histórico, relatórios, alertas, configurações, "Sobre o projeto", privacidade e termos são os da cópia nova.
  2. A landing perde o "−18% na conta média nos 3 primeiros meses", reorganiza os indicadores e ganha o fundo decorativo da chamada final.
  3. As bandeiras tarifárias aparecem com três casas, e valor ausente aparece como "-" (RN34).
  4. Erro de servidor e link inválido ou expirado mostram a mensagem em português, sem o texto técnico em inglês. Os rótulos lidos por leitor de tela também ficam em português.
  5. Privacidade e termos ganham versão e data novas, e a versão do consentimento acompanha.
- **Depende de:** item 4, que já muda os textos da tela de alertas. **Design:** pronto.
- **Risco/observações:** a cópia mantém o número "Versão 1.6" com o texto reescrito. O critério 5 prevê versão nova. Os testes de e2e simulam o backend inteiro, então mensagem alterada precisa ser ajustada neles também. **A cópia das telas de cadastro e redefinição ainda pede 8 caracteres** e não cita a recusa de espaços. Nesses textos vale a RN53 (ADR-0041): 15 caracteres e sem espaços. A divergência é registrada no item.

### 14. E-mails no modelo novo

- **Comportamento:** redefinição de senha, confirmação do e-mail novo, aviso de troca e relatório mensal chegam com a identidade do LumiTrack.
- **Cobre:** RF20, RF41.
- **Priority:** P3 · **Size:** S
- **Áreas:** `backend/src/shared/email`.
- **Critérios de aceite:**
  1. Os quatro e-mails seguem a cópia nova, com um modelo comum e a versão em texto puro.
  2. Todo valor vindo do usuário continua escapado no HTML, com o teste atual passando.
  3. O e-mail é legível com imagens bloqueadas e não carrega recurso de terceiros.
- **Depende de:** —. **Design:** pronto.
- **Risco/observações:** decidir no item como o logo vai no e-mail (anexo embutido ou endereço público). Nenhum provedor SMTP está contratado, então a conferência é pelo conteúdo gerado.

### 15. Relatório PDF: capa, layout comum, mensal e consumo do Grupo B

- **Comportamento:** o PDF mensal e o de consumo saem com capa, indicadores, gráficos e uma frase que resume cada seção.
- **Cobre:** RF40, RF41, RNF10.
- **Priority:** P2 · **Size:** L
- **Áreas:** `backend/src/modules/report` (dados e `generators/`), `backend/src/shared/pdf/brand.ts`.
- **Critérios de aceite:**
  1. Capa, cabeçalho e rodapé com a data de emissão e "Página N de M" são comuns a todos os tipos.
  2. O mensal traz consumo, custo, média diária, meta do mês, consumo por dia, por ambiente e a comparação com a meta no ano. O de consumo traz o panorama e a tabela diária.
  3. Não sai página em branco, e nenhum texto se sobrepõe.
  4. A regra que escolhe cada frase de resumo está no `02` antes do código e tem teste.
  5. Sem meta, sem mês anterior ou sem leituras, o bloco é omitido ou explica a ausência, sem inventar valor.
- **Depende de:** —. **Design:** pronto.
- **Risco/observações:** os gráficos são desenhados no próprio gerador (`pdfkit`). Medir o tempo de geração e o tamanho do arquivo, que fica no banco (ADR-0023). O CSV não muda.

### 16. Relatório PDF do Grupo A: mensal e demanda

- **Comportamento:** o PDF do Grupo A mostra a conta, a demanda por posto e a comparação com o mercado cativo.
- **Cobre:** RF40, RF41.
- **Priority:** P2 · **Size:** L
- **Áreas:** `backend/src/modules/report`.
- **Critérios de aceite:**
  1. O mensal traz o panorama, a composição da conta, a demanda contratada e medida, o cativo contra o livre (quando houver contrato ACL) e o consumo diário.
  2. O relatório de demanda diz se houve ultrapassagem e se ficou dentro da tolerância.
  3. Os valores batem com os das telas de análise para o mesmo período.
- **Depende de:** item 15.
- **Risco/observações:** os cálculos já existem nos módulos de consumo, demanda e comparação. O relatório os consome, sem recalcular por conta própria.

### 17. Relatório PDF de qualidade de energia e de alertas

- **Comportamento:** os dois relatórios restantes adotam o layout novo, com panorama e gráficos.
- **Cobre:** RF40, RF41.
- **Priority:** P2 · **Size:** M
- **Áreas:** `backend/src/modules/report`.
- **Critérios de aceite:**
  1. Qualidade de energia: indicadores, tensão por fase contra a faixa adequada, gráficos diários e tabelas.
  2. Alertas: indicadores, lista de disparos e o aviso sobre episódio ainda em curso, com o lado vigiado do item 4.
  3. Grandeza ausente aparece como "-" (RN34).
- **Depende de:** itens 4 e 15.
- **Risco/observações:** a faixa de tensão adequada precisa de fonte normativa registrada no `02` antes do código.


## Remediação das auditorias de outubro (Fases 32–36)

> **Origem:** os três laudos de `.agents/docs/` — `2026-10-10-seguranca-audit.md` (31 achados: 1 Alta, 9 Média, 21 Baixa), `2026-10-10-desempenho-audit.md` (28: 3 Alto, 6 Médio, 19 Baixo) e `2026-10-12-qualidade-audit.md` (26: 3 Alta, 10 Média, 13 Baixa). **85 achados brutos** (o resumo do laudo de segurança dizia 30; a contagem foi corrigida para 31). Eles viraram, em 2026-10-12, a milestone **`Endurecimento pós-Fase 30`** (#7): 5 épicos (#508–#512), 42 issues (#513–#554) e as antigas #444 e #445, que nasceram do incidente de 2026-09-21 e nunca tinham entrado no roadmap. São 49 issues. A #315 (escala Modbus/Profinet) foi movida para a milestone `Simulador IoT`, porque só pode ser decidida com um dispositivo de referência, que a Fase 31 cria.
>
> **Nenhuma destas fases entrega RF novo.** Mesma lógica da remediação de agosto (Fases 10–18): o critério de agrupamento é o gate que o item destrava, não a fatia vertical. Nenhum item tem UI nova, então não há dependência de handoff de design.
>
> **Executam antes da Fase 31** (decisão do usuário, 2026-10-12): a 31 é P2, não tem valor de usuário final e está bloqueada pela decisão do `07`. Ela não foi renumerada, para não mexer nas referências do `02` e do histórico; ver "Replanejamento de 2026-10-12". Em 2026-12-28 o épico A da Fase 31 passou à frente da Fase 34; ver o replanejamento dessa data.
>
> **Severidade calibrada pela ADR-0014:** os dois ambientes publicados são permanentemente de demonstração, sem titular real. Os achados que dependem de conta real foram ponderados para baixo nos laudos; os que expõem dado de **visitantes reais** (IP, user-agent) não.
>
> **Conferência por amostragem antes de planejar** (laudo de subagente não vira fase sem conferência), contra o código de `staging` em 2026-10-12: a exportação do titular sem nenhum tratamento de conta de demonstração (`export.service.ts:144-148`); `rangeFilter` devolvendo `Prisma.empty` sem `from`/`to` e `DashboardKpiRow` chamando `useConsumption` sem `range` (`:54-56`); `SimulationService` sem nenhuma referência a `tariffGroup`, `groupBModality` ou `contractingEnvironment`; `prisma.meter.findMany` direto em `iot-stream.routes.ts:47`; a regex `/Version\/[\d.]+.*Safari\//` em `sessionOrigin.ts:17`; `markBackupCodeUsed` com `update` por id, sem `usedAt: null` (`auth.repository.ts:417-422`); 24 módulos em `backend/src/modules/`. Todos conferem. As estimativas de custo dos laudos de desempenho (centenas de ms, ~3,1 GiB/ano, ~57 dias no Neon) **não foram medidas**: cada uma tem o `EXPLAIN` ou a medição como critério de aceite do item.

### Sobreposição entre as três auditorias (deduplicação aplicada)

Cada linha é **um conjunto de trabalho**: as auditorias chegaram ao mesmo código por ângulos diferentes.

| Item | Segurança | Desempenho | Qualidade | Issues |
|---|---|---|---|---|
| Exportação da conta de demonstração (dado de terceiros e sem teto) | **Alta** | M-03 | — | #534 |
| `ConsumptionService`: N+1 por mês, `summary` e divisão da classe | — | A-03, M-02 | Q-01, Q-14 | #519, #520, #536 |
| `iot-stream.routes.ts`: revalidação por polling e acesso direto ao Prisma | — | M-04 | Q-10 | #522, #543 |
| `MqttConnection.ts`: TLS, retry da conexão inicial e DNS rebinding | Média + Baixa | M-05 | — | #540, #541, #547 |
| E-mail transacional: escape e TLS, e mover para `shared/` | Baixa | — | Q-12 | #548, #543 |
| Conta demo sem `blockDemoWrite` em relatórios e notificações | Baixa | B-19 | — | #548 |
| Refresh grava um `LOGIN` auditado e 4 linhas a cada hora | — | B-11 | — | #551 |
| Política 403 × 404 para recurso alheio | — | — | Q-14 | #545 |
| Travas: JSDoc, rastreabilidade, tokens, catálogo do ESLint, regra contra SQL cru | Baixa | — | Q-05, Q-06, Q-09, Q-17 | #512, #548 |

### Regras de execução do bloco (lições das Fases 28–30)

- **Uma branch e um PR por épico** (`08`): as sub-issues são implementadas e commitadas na branch `epic/`, sem branch própria.
- **Medir antes de otimizar** (`06`): os itens de desempenho abrem com a medição; só entram otimizações que o número confirmar. O baseline novo nasce no #535 e é reaproveitado pelos demais; o gerador de massa precisa preencher as 22 colunas por fase.
- **Migração:** coluna nova em tabela de escrita contínua mantém default no banco ou nasce nula (expand/contract, lição da Fase 30); `ADD VALUE` de enum fica sozinho no arquivo.
- **E2E:** o job roda contra backend real, e o Playwright mocka o backend inteiro; mudança de contrato ou de cookie exige conferir cada `page.route`.
- **Decisões novas** viram item do `07` e ADR **na chegada** do item que as exige, nunca antes: a ADR retroativa dos caches em processo (#526), o armazenamento de `meter_readings` (#535), a política 403 × 404 (#545) e o `LOGIN` auditado a cada refresh (dentro do #551). O lockout de conta segue como item aberto do `07` e **não** entra nestas fases.
- **Pacotes de baixa prioridade (#546–#554):** ficam presos à fase em que se mexe nos mesmos arquivos e são feitos junto, nunca antes. **O que sobrar deles ao fim da Fase 36 sai da milestone para o backlog**, em vez de mantê-la aberta.

### Fase 32 — Alto, ajustes baratos e contexto em dia

**Entrega (milestone):** `Endurecimento pós-Fase 30` (Fases 32–36).

> **Fase concluída** (PRs #555, #556, #557, #558 e #559 → `staging`, 2026-10-12; issues #534, #538, #537, #542 e o épico #511 com #525–#529 fechadas). **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (a demo com conteúdo fixo identificada pelo e-mail no service, o erro de cliente do body-parser generalizado além de `entity.*`, o guard da simulação como lista de permissão, o índice de ADRs que virou canônico em vez de remissões, a ADR-0026 retroativa dos caches, entre outros) está em "Replanejamento de 2026-10-12 (fechamento da Fase 32 e detalhamento da Fase 33)" no fim do documento.

> **Gate que esta fase destrava:** nenhum achado Alto aberto, e um contexto (`03`, `04`, `06`, `10`, índice de ADRs) que descreva o código de hoje, porque contexto desatualizado induz as demais skills a erro. O índice de ADRs falhou em todas as ADRs desde 2026-08-31: o #525 vem antes de qualquer ADR nova (a do #535, na Fase 33). **Ordem interna:** #534 primeiro (única exposição de dado de visitante real), depois os dois ajustes baratos (#538, #537), a correção que falha fechado (#542) e, por fim, o épico de documentação.

### Exportação da conta de demonstração sem dado de terceiros e com teto

- **Comportamento:** a exportação do titular, quando feita pela conta de demonstração compartilhada, nunca devolve o log de auditoria nem as sessões reais dos outros visitantes. Para as contas reais, o log e as sessões passam a ter janela e teto.
- **Cobre:** OWASP A01; achado [ALTA] de segurança e M-03 de desempenho. A ADR-0025 §5 fechou só a listagem de sessões; a exportação, que passou a incluí-las na Fase 29, ficou de fora. Issue #534.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  - Conta de demonstração: conteúdo fixo e representativo (padrão do `buildDemoSessions`) ou recusa, nunca consulta de `audit_logs` nem de tokens da conta compartilhada.
  - Teste de rota que falha se a exportação da demonstração contiver `ipAddress`, `userAgent` ou sessão real.
  - Janela no log de auditoria do export (ex.: 12 meses, com nota no documento) e `take`/`orderBy` em `findAllForExport`; `Promise.all` do export respeita o pool de 10.
  - **Medir antes:** `count(*)` de `audit_logs` e `refresh_tokens` do usuário demo na VPS; o número decide o índice `(userId, createdAt)` e o expurgo do acumulado.
- **Depende de:** —.
- **Risco/observações:** o único item da fase sem desconto de severidade pela ADR-0014, porque o dado exposto é de visitantes reais. **Pergunta ao usuário na chegada:** conteúdo representativo ou recusa para a demonstração. O expurgo dos `audit_logs` já acumulados cruza com o `09` e vai para a próxima auditoria de conformidade, não se decide aqui.

### Corpo malformado não vira 500 nem loga senha

- **Comportamento:** JSON malformado ou corpo grande demais responde 400 ou 413 genérico, e nenhum trecho do corpo vai para o log.
- **Cobre:** OWASP A09/A10; achado [MÉDIA] de segurança. Issue #537.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  - `errorHandler` trata os erros `entity.*` do `body-parser` sem logar `err.body`; `err.body` entra nos `logRedactPaths` como defesa extra.
  - Teste no padrão de `app.log-redaction.test.ts`: corpo malformado contendo `password` gera 400, e a senha não aparece no stream do logger. O 413 também.
- **Depende de:** —.
- **Risco/observações:** baixo.

### `describeDevice` sem backtracking sobre o User-Agent

- **Comportamento:** classificar o navegador a partir do User-Agent tem custo limitado, qualquer que seja o cabeçalho enviado.
- **Cobre:** OWASP A06; achado [MÉDIA] de segurança. Issue #538.
- **Priority:** P1 · **Size:** XS
- **Critérios de aceite:** UA truncado antes de classificar (ex.: 512 caracteres); a regex de Safari sem `.*` intermediário; teste com UA adversarial de 16 KB abaixo de um teto de tempo. **Medir** a estimativa de centenas de ms do laudo com um benchmark local.
- **Depende de:** —.
- **Risco/observações:** baixo. Não precisa de credencial para explorar (o login demo é público), por isso entra já.

### Simulação falha fechado fora do Grupo B Convencional

- **Comportamento:** simular uma propriedade do Grupo A, da Tarifa Branca ou do ACL é recusado com erro de validação explicando que o cálculo não existe, em vez de devolver um custo plausível e errado.
- **Cobre:** RF22 (extensão; hoje implementado só pela API); princípio "falhar fechado" do `06`; achado Q-11 de qualidade. Issue #542.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:** um teste por caso (Grupo A, Branca, ACL) escrito antes e que falha hoje; Grupo B Convencional inalterado; o bloco de 10 linhas repetido (`simulation.service.ts:145-155`, `:160-170`) só é tocado se a correção o exigir. Skill `correcao-bugs`.
- **Depende de:** —.
- **Risco/observações:** baixo. O endpoint não tem consumidor no frontend desde a Fase 23 e o `02` marca o RF22 como implementado. **Pergunta ao usuário (não bloqueia):** o endpoint continua sem tela ou vira item de roadmap.

### Documentação viva em dia (épico #511)

- **Comportamento:** o que as skills leem descreve o código de hoje: um índice canônico de ADRs, o `03`, o `04`, o `06`, o `10` e os comentários que declaram inexistente algo que já existe.
- **Cobre:** achados Q-02, Q-03, Q-04, Q-08, Q-23 e Q-24 de qualidade. Épico #511.
- **Priority:** P0 · **Size:** M (5 sub-issues de tamanho S)
- **Critérios de aceite** (um por sub-issue, nesta ordem):
  1. **#525, índice único de ADRs (P0).** `.agents/docs/README.md` é o índice canônico, com as ADRs 0001–0025; a seção do `03` e a tabela do `04` viram remissão ou recorte declarado; o protocolo de ADR do `CLAUDE.md` lista os arquivos a atualizar; opcional, um script no CI que compare `ls .agents/docs/adr/` com o índice.
  2. **#526, `03-arquitetura.md` (P0).** 24 módulos (faltam `acl-contract`, `demand`, `demand-alert`, `goal`, `pld-quote`, `report`, `report-schedule`, `session`); os sete schedulers no mesmo processo (`server.ts`); os três caches em processo com TTL; o SMTP com as quatro finalidades, inclusive terceiros; os dados sensíveis novos (e-mails de destinatários, rótulo de dispositivo e IP mascarado); `shared/session/` e `shared/config/` no inventário.
  3. **#527, `10-design-system.md` (P1).** O inventário de telas e bundles como estado atual: as 4 telas sem handoff (`AboutPage`, `AclComparisonPage`, `BrancaComparisonPage`, `MeterForm`), Histórico, Metas, Configurações e relatórios como implementados, o template A4 existente.
  4. **#528, `04` e `06` (P1).** O `04` com 15 jobs de CI (nomear os grupos em vez de contar), o Modbus já dividido, `react-markdown` + `remark-gfm` e o React Compiler, nodemailer e pdfkit também nos relatórios, as versões de TypeScript; o `06:86-99` com o escopo real do JSDoc e os termos reais do `no-warning-comments`.
  5. **#529, comentários desatualizados (P1).** Os 7 pontos do laudo reescritos descrevendo o estado atual, sem número de fase; um item no checklist da skill `nova-feature`: "ao estender uma regra, procure comentários que a declaram inexistente".
- **Depende de:** — (o #525 antes de qualquer ADR nova).
- **Risco/observações:** baixo, só texto. **Decisão na chegada do #526:** os caches em processo não têm ADR e o `03:26-29` exige uma; pode ser uma ADR retroativa curta registrando o requisito medido na Fase 15, e vira `status: precisa-adr`. O #528 corrige o `06` para o escopo de hoje do JSDoc; o #533, na Fase 36, o atualiza de novo quando ampliar a trava. O #529 reescreve só os 7 comentários desatualizados; a varredura de rastreabilidade (~45 pontos) é do #532.

### Fase 33 — Desempenho: Painel e banco

**Entrega (milestone):** `Endurecimento pós-Fase 30` (Fases 32–36).

> **Fase concluída** (PRs #566, #567 e #568 → `staging`, 2026-10-14 e 2026-10-15; issues #535, #536 e o épico #509 com #518–#520 fechadas). **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente (a janela como descritor calculado no pedido, as contas do Grupo A e da Branca só com o mês corrente, o `select` do B-13 que virou `omit` do endereço, o `BucketCostCalculator` que não estava no plano, o override do lint removido em vez de trocado, a ADR-0027 que manteve a estrutura, entre outros) está em "Replanejamento de 2026-10-15 (fechamento da Fase 33)" no fim do documento. A fase foi detalhada em 2026-10-12 (ver "Replanejamento de 2026-10-12 (fechamento da Fase 32 e detalhamento da Fase 33)"). Fontes: `2026-10-10-desempenho-audit.md` (A-01, A-02, A-03, M-02) e `2026-10-12-qualidade-audit.md` (Q-01, Q-14). **Nenhum RF novo e nenhuma UI nova**: nenhum item dependeu de handoff de design.
>
> **Gate que esta fase destrava:** a carga do Painel deixa de varrer `meter_readings` inteira, o custo do Grupo A e da Branca deixa de ser N+1 por mês, e o crescimento da tabela é medido e decidido antes de o Neon de 0,5 GB do staging encher (estimativa do laudo, ainda não medida: ~57 dias de tempo acordado). **Ordem interna:** #535 abre a fase (o baseline que ele gera é reaproveitado), depois o épico #509 (#518 → #519 → #520) e, por último, o refactor #536, que nunca roda em paralelo ao #509 porque os dois mexem nos mesmos arquivos.

### `meter_readings` medida e decidida (#535)

- **Comportamento:** o custo de leitura e o crescimento da tabela mais quente passam a ser números medidos, e a decisão sobre o armazenamento (manter, retenção por uso, rollup ou tabela irmã) fica numa ADR antes de qualquer implementação.
- **Cobre:** A-02 (Alto) do laudo de desempenho. Issue #535.
- **Priority:** P0 · **Size:** M · `precisa-adr`
- **Critérios de aceite:**
  1. **Gerador de massa com as 22 colunas.** `backend/scripts/generate-performance-baseline-data.ts` preenche hoje só as 9 colunas originais (conferido); sem as 22 por fase a massa não tem a largura de linha de hoje e toda medição sai subestimada. Massa: 12 meses × 11 medidores (~5,7 M linhas, perto de 3,3 GB; há 21 GB livres) em `lumitrack_perf_baseline` no Postgres local.
  2. **Baseline novo** em `.agents/docs/` (padrão `AAAA-MM-DD-baseline-desempenho-*.md`): bytes por linha com e sem índices; `EXPLAIN (ANALYZE, BUFFERS)` de `findAggregated` (hora, 1 ano) sem janela × com janela de 3 h, de `findLatestAggregatedForMeters` sem janela × com janela, e do `DELETE` do expurgo (48 s em 31/08 com a linha estreita, contra o `RETENTION_PURGE_STATEMENT_TIMEOUT_MS` de 120 s). O Postgres local é o 18 e a VPS roda o 16: os planos que decidirem algo são conferidos também lá.
  3. **Números da VPS e do Neon (dependem do usuário):** `pg_total_relation_size('meter_readings')` e `count(*)`, junto da contagem de `audit_logs` e de tokens do usuário demo que ficou pendente do #534. Um bloco de comandos só, entregue pronto no baseline. Repetir após 7 dias para a taxa de crescimento. Conferir nos logs do Render se uma aba esquecida com o SSE aberto impede o staging de hibernar (agravante do laudo).
  4. **Estimativas desatualizadas corrigidas:** o número medido substitui os "~2 GiB/ano" de `backend/src/config/env.ts:105-108` e do RIPD §3.3.
  5. **ADR-0027 antes de qualquer rollup ou tabela nova**, com a decisão tomada com o usuário sobre os números. A implementação do que a ADR decidir **vira issue nova ao sair a ADR** e, se mexer em `consumption.repository.ts`, entra depois do #536.
- **Depende de:** — (os critérios 1 e 2 abrem a fase; o 3 e a ADR dependem do usuário e **não bloqueiam** o épico #509).
- **Risco/observações:** a medição local não é a de produção (versão do Postgres, hardware, `shared_buffers`); por isso o critério 3. **Pergunta ao usuário na chegada da ADR:** qual opção, com os números na mão. Se a escolha for retenção diferenciada, a ADR precisa dizer como o espaço é recuperado (`UPDATE ... SET coluna = NULL` só libera para reuso depois do vacuum).

### Épico #509 — Painel: janela nas consultas e lote no custo tarifário

- **Priority:** P0 · **Size:** L
- **Branch:** `epic/509-painel-consultas-e-custo`, a partir de `staging`. Sub-issues nativas #518, #519 e #520.
- **Pull requests:** são 3 sub-issues, então **um PR para o épico com um commit por sub-issue**; se passar de ~1,2 mil linhas, quebra por sub-issue contra a branch `epic/` (regra do bloco).
- **Critérios de aceite do conjunto** (da issue): medido antes e depois com `EXPLAIN (ANALYZE, BUFFERS)` e com a contagem de queries, na massa pós-Fase 25; nenhum pedido "últimos N" sem janela; `GET /api/consumption?granularity=month&pageSize=12` no Grupo A sem N+1; sem regressão nos testes de consumo, custo, metas e relatórios.

### Painel: janela nas consultas "últimos N baldes" (#518)

- **Comportamento:** cada pedido de "os últimos N" do Painel e das telas de Análise lê só o período que a tela usa, em vez de agregar o histórico inteiro do medidor.
- **Cobre:** A-01 (Alto). Issue #518.
- **Priority:** P0 · **Size:** S (M se a decisão abaixo for ancorar no backend)
- **Critérios de aceite:**
  1. Medir antes (do #535): `EXPLAIN` do `findAggregated` hora sem janela × 3 h.
  2. **Nenhum chamador sem janela.** `useConsumption` sem `range`: `DashboardKpiRow` (hora 3, dia 5, mês 1), `PeakHoursBand`, `ConsumptionHistorySection` (6 e 12 meses) e as duas contas do `ConsumptionSection` (Grupo A e Branca). Resumo sem janela: `useTargetConsumptionKpis`, `PropertyComparisonSection` e `TargetComparison`. Janelas: hora = últimas 3 h; dia = últimos 5 dias; mês = mês corrente nos KPIs e os últimos N meses no histórico; contas do Grupo A e da Branca = mês corrente e anterior; resumo = dia de hoje e mês corrente.
  3. **A janela é calculada no momento do fetch, dentro do `queryFn`, e fica fora da chave**, como `queryKeys.meterReadings.history` (`frontend/src/lib/queryClient.ts:153-158`). Calculada no render e posta na chave, a consulta refaz a cada render; congelada no mount, fica velha na virada da hora. Junto, o #552 B-09 (a chave da consulta de janela carrega o ISO e mostra skeleton na virada da hora).
  4. **O tipo trava a reincidência:** `range` deixa de ser opcional em `useConsumption` e `useConsumptionSummary`; um "latest" sem janela não compila.
  5. Valores iguais nos casos normais; os três casos de borda abaixo decididos antes de codar.
  6. Junto, no mesmo hook e componentes: #552 B-01 (`staleTime` longo em `useDistributors` e `useTariffFlag`) e, só se `ANALYZE=true npm run build` mostrar o devtools no bundle de produção, B-08.
  7. e2e: os `page.route` do consumo casam por regex `(\?.*)?$` e aceitam os parâmetros novos; conferir os que respondem por parâmetro em `frontend/tests/e2e/dashboard.spec.ts`.
- **Depende de:** #535 (baseline).
- **Risco/observações:** **Pergunta ao usuário na chegada (muda o que a tela mostra em casos de borda):** (1) hoje `resolveTodayKwh` e `resolveMonthFigures` (`frontend/src/lib/targetKpis.ts`) distinguem "sem leitura nenhuma" (item omitido, `null`) de "sem leitura hoje" (bucket de outro dia, 0); com a janela o item some nos dois casos, e a ausência passa a valer 0 para um alvo que tem medidor. (2) A comparação entre propriedades, áreas e dispositivos mostra hoje a última leitura de qualquer mês sob "Consumo do mês"; com a janela passa a omitir quem não tem leitura no mês. (3) A conta do Grupo A ou da Branca de um medidor parado há mais de 2 meses passa a mostrar "sem dados". **Recomendação:** janela no frontend, como a issue, aceitando os três. **Alternativa** se o usuário quiser zero mudança visível: ancorar a janela na última leitura do medidor no backend (consulta por índice a `max(minuteStart)`), que protege também clientes futuros da API, ao custo de SQL mais elaborado.

### N+1 por mês no custo do Grupo A e da Tarifa Branca (#519)

- **Comportamento:** o custo mensal do Grupo A e da Tarifa Branca deixa de ser calculado mês a mês em paralelo; uma página de 12 meses faz um número constante de consultas.
- **Cobre:** A-03 (Alto). Issue #519.
- **Priority:** P0 · **Size:** M
- **Critérios de aceite:**
  1. Contagem de queries de `GET /api/consumption?granularity=month&pageSize=12` numa propriedade do Grupo A e numa da Branca, antes e depois (hoje, 36 a 48 consultas concorrentes num pool de 10).
  2. Em `list()`, no ramo mês + PROPERTY de Grupo A ou Branca, o custo de todos os baldes da página sai de uma chamada em lote (`calculateGroupAMonthlyCosts` / `calculateGroupBWhiteMonthlyCosts`, que já existem e que só o caminho anual usa) e vira um `Map<monthMs, MonthCostResult>`, no padrão de `computeYearlyPropertyCosts`.
  3. `compareBrancaToConvencional` troca o laço de até 24 `findKwhByPost` por um `findKwhByPostGroupedByMonth`.
  4. Resultados idênticos: a suíte atual (`consumption.service.test.ts`, 2.606 linhas) é a rede, e um teste novo fixa o **número** de consultas (falha se o N+1 voltar). Isso pede um helper de contagem de queries para teste (o `queryCounter.ts` de produção só existe atrás de `DEBUG_QUERY_LOGGING_ENABLED`); ele nasce aqui e o #520 o reaproveita.
  5. Junto: #551 B-10 (`findMonthlyKwhForYears` com `date_trunc('year', ...) = ANY(...)`, predicado não sargável, em `consumption.repository.ts:237`), com `EXPLAIN` antes e depois.
- **Depende de:** #518 (ordem do épico; tecnicamente independente).
- **Risco/observações:** mexe nos mesmos arquivos do #536, então roda antes dele. Beneficia, sem mudança própria, `GoalConsumptionReader.yearCost` (e com ele o `GoalAlertScheduler`, a cada 15 min), a Análise do ano e o relatório mensal.

### `/api/consumption/summary`: posse e medidor em lote, sem engolir erro de pool (#520)

- **Comportamento:** o resumo de consumo resolve posse e medidor de N alvos em lote e nunca esconde uma falha de infraestrutura como se o alvo não tivesse medidor.
- **Cobre:** M-02 (Médio). Issue #520.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  1. Posse e medidor em lote: `findMany ... in` com `userId` filtrado na própria query para Propriedade, e variantes com `relationLoadStrategy: "join"` para Área e Dispositivo. Hoje não existe busca em lote em `PropertyRepository`, `AreaRepository`, `DeviceRepository` nem em `MeterRepository.findByTarget` (são 2N consultas concorrentes, até 100 com `MAX_SUMMARY_IDS = 50`).
  2. O `catch { return null }` do passo de posse (`consumption.service.ts:365-373`) deixa de engolir qualquer erro: id inexistente ou de outro usuário segue excluído em silêncio (sem vazar se existe), e erro de infraestrutura propaga. Com a busca em lote, o `catch` por id deixa de existir.
  3. Testes: erro de repositório ou de pool não some como "sem medidor"; contagem de consultas com 50 ids, antes e depois (helper do #519).
  4. Custo do Grupo A agrupado por propriedade **só se a medição do lote mostrar que importa**.
  5. Junto, no mesmo `meter.repository.ts`: #551 B-13 (`select` enxuto no `METER_TARGET_INCLUDE`) e B-07 (`select` em `findAllConnectionConfigs`).
- **Depende de:** #519 (o helper de contagem).
- **Risco/observações:** conferir como cada consumidor do resumo reage a erro: `TargetComparison` mostra mensagem de erro, mas `PropertyComparisonSection` esconde o card. **Recomendação:** propagar o erro (falhar fechado, `06`) e, se preciso, dar a `PropertyComparisonSection` um estado de erro.

### Refatorar o `ConsumptionService` (#536)

- **Comportamento:** o `ConsumptionService` (1.779 linhas, 45 métodos, 12 dependências, seis razões de mudança) é dividido sem mudar comportamento nem contrato de API.
- **Cobre:** Q-01 (Alta) e Q-14 do laudo de qualidade. Issue #536. Skill `refatoracao`.
- **Priority:** P0 · **Size:** L
- **Critérios de aceite** (3 etapas; cada uma verde sozinha, **um PR por etapa, mesclados em sequência**: mover código dobra o diff e o teto é ~1,2 mil linhas):
  1. **Calculadores de conta** (Grupo A, Tarifa Branca e custo anual) em classes próprias em `backend/src/modules/consumption/billing/`, não em `shared/` (dependem de repositórios; `shared/tariff/` fica com a matemática pura).
  2. **As duas comparações** (ACR × ACL e Convencional × Branca) num `PropertyComparisonService` com controller próprio e as **mesmas URLs** (`/api/consumption/acl-comparison` e `/branca-comparison`), mais o helper `loadOwnedPropertyBillingContext(userId, propertyId)` para a pré-condição repetida (as duas comparações e `simulation.service.ts`).
  3. **`ConsumptionService` só com `list` e `summary`**, e o override de `max-lines-per-function: 90` por arquivo (`backend/eslint.config.js:122-139`) trocado por um do método específico, ou removido.
  - A superfície externa se mantém: `createConsumptionService` (usada por `server.ts`, metas e relatórios) e `list` (metas e relatórios dependem de `Pick<ConsumptionService, "list">`).
  - Suíte atual (`consumption.service.test.ts` e as rotas) como rede de caracterização, verde antes e depois de cada etapa; dependency-cruiser verde; JSDoc nos exports novos.
- **Depende de:** o épico #509 (e do #535 se a ADR pedir mudança no repositório). Nunca em paralelo.
- **Risco/observações:** é o centro de metas, relatórios e Painel; qualquer mudança de comportamento é bug. Sem decisão do usuário prevista.

**Pacotes de baixa prioridade nesta fase** (redistribuição por arquivo, decisão do usuário):

- **#551 (consultas e índices):** ficam na 33 **B-10** (com o #519) e **B-07 e B-13** (com o #520). Saem: **B-04** (índice do expurgo dos tokens) e **B-11** (o `LOGIN` auditado a cada refresh, que carrega a decisão de produto/conformidade) para a Fase 34, junto do épico #508 (`auth.repository.ts` e `auth.controller.ts`); **B-12** (cópia de array O(k²)) para a Fase 35, junto do #553 (`GoalAlertScheduler`); **B-06** (teto de `pageSize`) para a Fase 36, junto do Q-16 do #554 (`shared/pagination.ts`).
- **#552 (frontend e entrega):** ficam **B-09 e B-01** (com o #518) e **B-08** só se o bundle confirmar. **B-15** (`Cache-Control` do `index.html`) vai para a Fase 34, junto do #539 (`deploy/Caddyfile`).

### Fase 34 — Segurança: sessão, MFA e perímetro

**Entrega (milestone):** `Endurecimento pós-Fase 30` (Fases 32–36).

> **Épico #508 concluído em 2026-12-31** (PR #706 → `staging`; #513–#517, mais sete defeitos achados no caminho: #702–#705 e #707–#709), aguardando a `main`. O que ficou diferente do plano está nos replanejamentos de 2026-12-30 e 2026-12-31, no fim do documento.

> **Detalhada em 2026-10-15** (ver "Replanejamento de 2026-10-15 (detalhamento da Fase 34)"). Fonte: `2026-10-10-seguranca-audit.md`. **Nenhum RF novo**; o `02-requisitos.md` é atualizado no PR de cada item que muda comportamento (RNF01, RNF03, RN08 e um RN novo para a exclusão de conta).
>
> **Gate:** os três caminhos de revogação (reuso do refresh, logout, encerramento de sessão) cortam os JWTs de acesso; a sessão WEB tem teto absoluto; o código TOTP não é reutilizável; `curl -I` mostra o conjunto de cabeçalhos nos dois ambientes. **Residual declarado:** o stream SSE já aberto sobrevive ao logout até o #522 (Fase 35).
>
> **Ordem interna e PRs** (decisão do usuário): #539 abre a fase, em PR próprio (não toca código de auth). Depois o épico #508 em **um PR com um commit por sub-issue**, revisão no fim, na ordem #513 → #514 → #515 → #516 → #517; o #517 sai em PR separado se o diff do épico passar de ~2,5 mil linhas. A regra de ~1,2 mil linhas passa a ser referência, não teto (o teto do `revisao-codigo` é ~5,1 mil). O #545 é decisão antes de qualquer código. **Duas migrações aditivas** (`refresh_tokens.sessionStartedAt`, `users.mfaLastUsedStep`), aplicadas antes do código.

### Cabeçalhos no staging e cache do `index.html` (#539 + #552 B-15)

- **Comportamento:** o site estático do staging e a SPA de produção respondem com o mesmo conjunto de cabeçalhos de segurança, e o `index.html` nunca fica preso a chunks de um deploy anterior.
- **Status:** **entregue** (PR #589 → `staging`, 2026-10-18; em produção). A conferência por `curl -I` nos dois ambientes (critério 5) não está registrada.
- **Cobre:** achados A02 (Média) e de cabeçalhos da SPA (Baixa) do laudo de segurança; B-15 do laudo de desempenho. Issue #539.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  1. `headers:` no serviço estático do `render.yaml` (hoje não há nenhum): `frame-ancestors`/`X-Frame-Options`, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, o mesmo conjunto do `deploy/Caddyfile`. Confirmar a sintaxe na documentação do Render.
  2. CSP completa por header nos dois (Render e Caddy). A `<meta>` de `frontend/index.html` e o header valem juntos (interseção), então os dois ficam coerentes.
  3. `'unsafe-inline'` em `style-src` **fica**: o sonner injeta um `<style>` em runtime (conferido em `node_modules/sonner`). Registrado como risco residual aceito, sem trabalho de remoção.
  4. B-15: `Cache-Control: no-cache` no fallback da SPA; `/assets/*` segue `immutable`.
  5. `curl -I` nos dois ambientes mostra os cabeçalhos; a SPA do staging recusa ser enquadrada em iframe.
- **Depende de:** —.
- **Risco/observações:** o `Referrer-Policy` e o `Permissions-Policy` do Caddy já existem (endurecimento de 2026-10-13, fora do plano); sobra o lado do Render, a CSP por header e o B-15. Só se verifica depois do deploy. O corpo da issue ainda descreve o Caddy como pendente.

### Épico #508 — Sessão e MFA: revogação, expiração e anti-replay

- **Priority:** P1 · **Size:** L
- **Branch:** `epic/508-sessao-e-mfa`, a partir de `staging`. Sub-issues nativas #513–#517.
- **Critérios de aceite do conjunto** (da issue): depois do reuso de refresh, do logout e do encerramento de sessão, qualquer JWT anterior da sessão recebe 401 (teste de rota para cada caminho); existe teto absoluto de sessão e o refresh o recusa; cada controle novo tem teste que falha se ele for removido. Linha de base de testes: backend 2.226, frontend 1.492.

### JWTs de acesso revogados no reuso e no logout (#513)

- **Comportamento:** reuso de refresh, logout e encerramento de sessão revogam do mesmo jeito: o refresh token e todo JWT de acesso da sessão deixam de valer na hora.
- **Cobre:** A07 (Média). Issue #513. Toca RF05 e RF06.
- **Priority:** P1 · **Size:** S
- **Critérios de aceite:**
  1. Um único `revokeSessionTokens(userId, sessionId)` no `AuthRepository` (AuthToken e RefreshToken, na mesma transação), usado pelo logout e pelo reuso; o encerramento da Fase 30 já faz o equivalente no módulo `session`.
  2. Um teste de rota por caminho (reuso, logout, encerramento): JWT anterior da sessão → 401; cada teste falha se a revogação sair.
  3. Rider: teste de paridade entre `AuditAction` e o schema do admin (filtrar por `SESSION_REVOKE` ou `REVOKED_TOKEN_USE` hoje dá 422).
- **Depende de:** —.
- **Risco/observações:** **Decisão na chegada, escopo do reuso.** Hoje o reuso revoga os refresh tokens do usuário inteiro. Nas duas contas demo compartilhadas (as únicas dos ambientes publicados, ADR-0014), um visitante mal-intencionado derrubaria todos os outros, e com os JWTs revogados isso passa de "em até 1 h" para "na hora". **Recomendação:** revogar a **sessão** (a "família" do `05`), igual ao logout; o laudo pede o usuário inteiro. Registrar a política de sessão numa ADR.

### Teto absoluto de sessão WEB (#514)

- **Comportamento:** a sessão WEB termina no teto absoluto mesmo com uso contínuo.
- **Cobre:** A07 (Média). Issue #514. Toca RNF03.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  1. Coluna `sessionStartedAt` em `refresh_tokens` (`@default(now())`, migração aditiva), herdada na rotação, inclusive no caminho da janela de graça. Derivar do primeiro token da cadeia não serve: o expurgo apaga refresh token revogado após 30 dias, quase o prazo do teto.
  2. `SESSION_ABSOLUTE_MAX` (recomendação 30 d); `expiresAt = min(agora + 7 d, início + teto)`; o refresh recusa além do teto, revoga a sessão e responde 401 (o frontend já trata como logout).
  3. Teste com relógio simulado: uso contínuo a menos de 7 d aceito; recusa depois do teto; a rotação herda o início.
- **Depende de:** #513 (mesmas funções do `auth.service.ts`).
- **Risco/observações:** as sessões em voo ganham janela nova no deploy. O MOBILE já tem teto (90 d, sem rotação). Variável nova documentada no `.env.example` e no `DEPLOY.md`.

### MFA: anti-replay, `mfaToken` limitado e backup code atômico (#515)

- **Comportamento:** um código TOTP vale uma vez, o `mfaToken` aceita poucas tentativas e dois pedidos simultâneos não gastam o mesmo backup code.
- **Cobre:** A07 / MFA (Média). Issue #515. Toca RF03, RF04 e RN08.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  1. `mfaLastUsedStep` em `users` (nulo, migração aditiva), atualizado com `updateMany` condicional (passo maior que o último); duas requisições com o mesmo código: só uma passa. Vale para login, desativar e o setup. Mensagem "código já utilizado, aguarde o próximo".
  2. `mfaToken` com `jti` e `aud` próprio, no máximo 5 erros por token e consumido no sucesso; estado em memória com TTL de 5 min (padrão da ADR-0026, sem tabela nova).
  3. Backup code consumido com `updateMany({ id, usedAt: null })`, aceito só com `count === 1`.
  4. Riders do #546: `algorithms: ["HS256"]` em todo `jwt.verify`; tempo constante no login (`bcrypt.compare` contra hash falso quando o usuário não existe) e e-mail do forgot-password fora do caminho da resposta.
  5. Um teste por ponto, que falha se o controle sair.
- **Depende de:** #514 (mesmo arquivo; ordem, não técnica).
- **Risco/observações:** o anti-replay muda a experiência (segundo uso em 30 s é recusado). O limite por token não barra quem tem a senha e refaz o login; fechar isso exige limite por conta, que é o lockout do `07` e **fica fora**, como risco residual documentado.

### Limiter por usuário e senha para excluir a conta (#516)

- **Comportamento:** as rotas que conferem a senha atual têm freio próprio por usuário, e excluir a conta exige senha (e código, se houver MFA).
- **Cobre:** A07 (Média). Issue #516. Toca RNF01; RN novo para a exclusão.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  1. Limiter por `user.id` (depois do `authenticate`), contando só falhas, em `mfa/disable`, `PUT /api/users/:id` e `DELETE /api/users/:id`; reaproveita `AUTH_RATE_LIMIT_*`, sem variável nova.
  2. `DELETE /api/users/:id` exige `password` (e `code` com MFA ativo) no corpo; conta demo segue com 403 antes de qualquer checagem; sem senha, senha ou código errados → 401 e a conta permanece.
  3. Frontend: o diálogo de exclusão ganha os campos (`autocomplete="current-password"`, erro inline); atualizar `ProfilePage.test.tsx` e `tests/e2e/profile.spec.ts` (o e2e mocka o DELETE).
  4. Testes: 429 por usuário (não por IP) após N erros; exclusão com e sem credencial correta.
- **Depende de:** — (técnico); UI **sem handoff** do diálogo.
- **Risco/observações:** **Decisão na chegada, regra de ausência do `10`:** o design traz o botão "Excluir conta" e não o diálogo. Recomendação: versão provisória reaproveitando o padrão do `MfaDisableForm` (senha + código), marcada `TODO(design)`.

### Cookies `__Host-` e CSRF vinculado à sessão (#517, por último)

- **Comportamento:** cookies de sessão e CSRF não podem ser plantados por um subdomínio irmão, e o token CSRF só vale para a sessão que o recebeu.
- **Cobre:** A07 / segurança de cliente (Média). Issue #517.
- **Priority:** P1 · **Size:** M
- **Critérios de aceite:**
  1. Em produção, `__Host-` nos cookies de path `/` e `__Secure-` nos de `/api/auth`, **aplicado pelo código** sobre os nomes do `.env` (o `.env.example` fixa os nomes explicitamente, então trocar só o default não alcançaria os `.env` existentes); fora de produção, nomes atuais. Função pura testada com `nodeEnv`.
  2. CSRF = `nonce.HMAC(sessionId)` com subchave derivada do `JWT_SECRET` (sem segredo novo), validado contra a sessão do token em `authenticate` e, no refresh, contra a sessão do refresh token; a checagem cookie == header continua antes de qualquer consulta. `SessionResult` passa a carregar o `sessionId`.
  3. Frontend (`lib/csrf.ts`) lê o cookie pelos dois nomes.
  4. Riders: remover `express.urlencoded` (conferir que nenhuma rota recebe formulário) e `iss`/`aud` no JWT de sessão; entram no mesmo deploy, que desloga todos uma vez só.
  5. Teste que falha se o vínculo CSRF↔sessão sair (token válido de outra sessão → 403); `csrf.test.ts`, `authenticate.test.ts` e os testes de rota atualizados.
  6. Smoke manual no staging (login, mutação, refresh, logout, cookies conferidos no DevTools) antes da promoção.
  7. `DEPLOY.md`, `.env.example` e READMEs que citam os nomes atualizados.
- **Depende de:** #513–#516 (por último).
- **Risco/observações:** desloga todos no deploy. O e2e mocka a API, então só o staging real prova o `__Host-`. Sem ambiente de produção local (o app recusa host fora do canônico).

### Política 403 × 404 para recurso alheio (#545)

- **Comportamento:** a regra para recurso alheio fica decidida e escrita.
- **Cobre:** Q-14 (Baixa). Issue #545.
- **Priority:** P2 · **Size:** XS se mantém o 403; M–L se uniformiza em 404
- **Critérios de aceite:** decisão do usuário antes de qualquer código. **Recomendação:** manter 403 nas rotas de recurso, registrar a regra numa ADR curta (0029) e no `05`, com os módulos que já respondem 404 (metas, agendamentos, relatórios, sessões) como exceção declarada. Motivos: os ids são UUID, e o 403 alimenta o `ACCESS_DENIED` (RF19). "404 em tudo" são 24 pontos de "Acesso negado" em 15 arquivos e perde essa trilha; vira épico próprio.
- **Depende de:** —.

### Pacotes de baixa prioridade na fase

- **#546:** entram só os riders que coincidem com arquivos da fase (no #515 e no #517 e a paridade do enum no #513). Ficam de fora: limiter por conta/lockout (`07`) e a política de senha de 72 bytes.
- **#549 e #550:** entram `DATABASE_URL` com TLS exigido no boot (`env.ts`, que a fase já abre; XS) e o `.dockerignore` da raiz (XS). O resto (digest, Trivy, Dependabot de docker, backup off-site, inventário de segredos) não toca arquivo da fase e segue o destino da regra do bloco (backlog ao fim da 36). CodeQL e dependency review saíram da #549 e viraram a #636 (ver "Itens avulsos, fora das fases"). `no-new-privileges`, `cap_drop` e o `umask` do backup já foram feitos em 2026-10-13.
- **#552 B-15** fica preso aos itens acima. O #551 inteiro saiu no épico #665.

### Fase 35 — Tempo real e worker IoT

**Entrega (milestone):** `Endurecimento pós-Fase 30` (Fases 32–36).

> **Gate:** a ingestão deixa de parar em silêncio (o incidente de 2026-09-21 ficou 2,8 dias sem leitura, com o `/health` em 200) e o stream do tempo real fica barato e corta sessão encerrada na hora. Fontes: `2026-10-10-desempenho-audit.md`, `2026-10-12-qualidade-audit.md`.

**Já entregue:** a parte de ingestão (#444, #445, #540 e #541), o #543, o expurgo em lotes (#564) e os pacotes #547 e #553. A #565 foi fechada sem mudança (ADR-0027).

**Épico #510 (P1 · L):** **entregue** (PR #712 → `staging`, 2026-12-31), aguardando a `main`. O #521, o #522 e o #524 foram implementados; o #523 foi medido e não implementado.

**Gate do épico:** bytes por minuto do `/api/iot/stream` e Profiler com 11 medidores, medidos antes e depois; sessão encerrada deixa de receber dados na hora.

### Evento `reading` compacto por padrão (#521)

- **Comportamento:** cada aba recebe só o necessário de cada medidor; as grandezas por fase chegam apenas do medidor aberto na aba Grandezas Elétricas.
- **Cobre:** achado M-01. Sem RF novo.
- **Priority:** P1 · **Size:** M
- **Áreas:** módulo iot (stream e worker), `lib/sse/appStream`, `RealtimeContext`, aba Grandezas Elétricas
- **Critérios de aceite:**
  1. Bytes por minuto medidos no DevTools com o Painel aberto, antes e depois.
  2. Sem pedido de detalhe, o evento leva só os campos que as telas usam fora da aba de Grandezas; a lista sai da conferência dos consumidores.
  3. Com `?detail=<meterId>`, só aquele medidor vem completo, e medidor de outro usuário não é detalhado.
  4. `voltageUnbalance` sai arredondado do backend.
- **Depende de:** —.
- **Risco/observações:** a conexão é única e nasce com o app, então pedir o detalhe obriga a reconectar ao entrar e sair da aba. Conferir que a troca de abas não bate no limite de conexões e que as leituras dos outros medidores não somem na reconexão. A serialização compartilhada entre conexões passa a ter duas formas da mesma amostra. A compressão do SSE só entra se a medição mostrar que o evento compacto não basta.

### Corte do stream na hora (#522)

- **Comportamento:** encerrar uma sessão fecha o stream dela imediatamente, e criar ou apagar medidor atualiza o stream sem esperar o tick.
- **Cobre:** achado M-04 e o resíduo da Fase 34 (o stream sobrevivia ao logout por até 60 s).
- **Priority:** P1 · **Size:** M
- **Áreas:** módulos iot, session, auth e meter; `shared/sse/user-event-hub`
- **Critérios de aceite:**
  1. Encerrar a sessão, sair, reusar um refresh, mudar a credencial e excluir a conta fecham na hora os streams das sessões revogadas, e só deles.
  2. Criar ou apagar medidor atualiza o conjunto de medidores da conexão.
  3. O evento interno não chega ao navegador.
  4. A revalidação periódica continua, como rede de segurança.
- **Depende de:** —.
- **Risco/observações:** a issue sugere publicar o aviso só no `SessionService`, mas o `AuthService` também revoga; o levantamento dos caminhos é o primeiro passo. O `UserEventHub` repassa hoje todo evento ao navegador, então o evento interno precisa de filtro ou canal próprio. O hub é em memória, o que basta com uma instância do backend.

### Store de leituras por medidor (#523)

- **Comportamento:** uma leitura re-renderiza só quem mostra aquele medidor.
- **Cobre:** achado M-06.
- **Priority:** P1 · **Size:** M
- **Áreas:** `RealtimeContext`, `useLiveMeterReading`, `ElectricalQuantitiesGrid`
- **Critérios de aceite:**
  1. Profiler com 11 medidores emitindo, antes de qualquer mudança.
  2. Só é implementado se o número confirmar o problema; se não confirmar, a medição é registrada na issue e ela é fechada.
  3. Se implementado, o Profiler de depois mostra a redução.
- **Depende de:** #521 (muda o formato da leitura guardada).

### Espera crescente na reconexão (#524)

- **Comportamento:** com o backend fora do ar, o cliente tenta cada vez mais espaçado, até um teto.
- **Cobre:** achado B-17.
- **Priority:** P2 · **Size:** XS
- **Áreas:** `lib/sse/appStream`
- **Critérios de aceite:**
  1. Teste do intervalo crescente, do teto e da volta ao início depois de reconectar.
  2. Os listeners de `abort` não se acumulam.
- **Depende de:** — (depois do #521, que edita o mesmo arquivo).
- **Risco/observações:** o código mudou desde o laudo (há um intervalo lento para limite e erro do servidor). Conferir o que ainda vale antes de implementar.

### Fase 36 — Qualidade: componentes e travas

**Entrega (milestone):** `Endurecimento pós-Fase 30` (Fases 32–36). É a última fase da entrega. A milestone só fecha na promoção à `main`, porque os épicos ficam abertos até lá; o que sobrar dos pacotes de baixa prioridade vai para o backlog nesse momento.

> **Gate:** as travas mecânicas fecham a porta da reincidência, depois que o código foi arrumado nas fases anteriores. Fonte: `2026-10-12-qualidade-audit.md`, com o débito medido de novo em 2026-12-31.

**Já entregue:** #544, #548 e #554, no épico #665.

> **Fase implementada** (2027-01-01, épico #512, PR #714 na `staging`). **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente está em "Replanejamento de 2027-01-01 (Fase 36 implementada)" no fim do documento.

**Épico #512 (P1 · L), nesta ordem:** #532, #533, #531 e #530, na branch `epic/512-travas-de-qualidade`. A trava de rastreabilidade vem antes do JSDoc para conferir os comentários novos, e os tetos do ESLint ficam por último porque só podem ser medidos com o código final.

**Gate do épico:** cada regra nova tem o débito medido antes e um teste que falha se ela for removida; `npm run lint` passa nos quatro pacotes.

### Trava de rastreabilidade (#532)

- **Comportamento:** comentário que cita número de issue ou "Fase N" reprova.
- **Cobre:** achado Q-09. Sem RF.
- **Priority:** P1 · **Size:** M
- **Áreas:** `eslint-rules/no-comment-req-refs.js` e `eslint.config.js` dos quatro pacotes, `scripts/` da raiz, `.github/workflows/ci.yml`, `06`
- **Critérios de aceite:**
  1. A regra dos quatro pacotes pega `#NNN` e "Fase N" em `.ts`, `.tsx` e `*.config.js`, com teste.
  2. Um script na raiz cobre `scripts/`, CSS e `schema.prisma`, que o lint não alcança, e roda no CI.
  3. A varredura zera os pontos existentes, incluídos os nomes de teste que o laudo cita.
- **Depende de:** —.
- **Risco/observações:** em 2026-12-31 havia 35 linhas com "Fase N" em 16 arquivos, além de `#NNN` em três conectores do IoT e em nomes de teste. Medir os falsos positivos antes de ligar: cor em hexadecimal só com dígitos casa com `#NNN`, e a "fase A/B/C" elétrica não leva número.

### JSDoc obrigatório (#533)

- **Comportamento:** todo export público de `shared/` e dos módulos tem contrato documentado.
- **Cobre:** achado Q-17. Sem RF.
- **Priority:** P1 · **Size:** L (era M)
- **Áreas:** `backend/eslint.config.js`, `src/shared/`, `src/modules/`, `src/app.ts`, `06`
- **Critérios de aceite:**
  1. A regra cobre `src/shared/**`, `src/modules/**` e `app.ts`, sem rotas, schemas e testes.
  2. O débito é zerado, com blocos que explicam contrato e motivo em vez de repetir o nome.
  3. Tipos e interfaces não entram na regra: o `06` não pede.
  4. O `06` descreve o escopo novo.
- **Depende de:** #532.
- **Risco/observações:** medido em 2026-12-31: 414 violações em 73 arquivos, com 294 exports sem bloco (142 em `shared/`, 97 no `iot-worker`, 55 nos arquivos de módulo sem sufixo). A issue estimava cerca de 25 em `shared/`. Sozinhos, rotas são mais 57 violações e, com tipos e interfaces, o total iria a 566.

### Tokens de design (#531)

- **Comportamento:** valor arbitrário novo no frontend reprova no lint.
- **Cobre:** achado Q-06. Sem RF.
- **Priority:** P1 · **Size:** M
- **Áreas:** `frontend/eslint.config.js`, `styles/industry.css`, componentes e páginas
- **Critérios de aceite:**
  1. A regra pega também `clamp`, `ch`, `vh`, `vw` e valores que começam por ponto, como `.07em`.
  2. Valor repetido 8 vezes ou mais vira token, com o mesmo valor de hoje, sem mudança visual.
  3. O resto é catalogado por contagem, com as supressões do ESLint, em vez de desligar a regra no arquivo inteiro.
  4. O `/design-sync` fica fora.
- **Depende de:** —.
- **Risco/observações:** medido em 2026-12-31: 214 ocorrências em 61 arquivos. A maior família é `tracking` (66), que a issue não cita e a trava atual não vê; depois `leading` (39) e `gap` (35).

### Exceções do ESLint (#530)

- **Comportamento:** uma exceção de complexidade ou de linhas não sobrevive ao arquivo nem ao motivo dela.
- **Cobre:** achado Q-05. Sem RF.
- **Priority:** P1 · **Size:** S
- **Áreas:** `eslint.config.js` dos pacotes, `scripts/` da raiz, `.github/workflows/ci.yml`
- **Critérios de aceite:**
  1. As exceções mortas saem, e os tetos são medidos com o código final, arredondados para a dezena acima.
  2. O CI falha se uma exceção apontar para arquivo que não existe ou ficar folgada. Isso substitui o "revisar na Fase 18".
  3. Nenhum componente é refatorado só por causa do teto.
- **Depende de:** #532, #533 e #531, que mexem nos mesmos arquivos.
- **Risco/observações:** em 2026-12-31, 7 arquivos listados não existiam mais e 4 exceções já cabiam na regra global. O item do `ConsumptionService` já está resolvido.

### Fase 37 — Pendências avulsas

> **Fase concluída** (PR #721 → `staging`, 2027-01-02T13:08:02Z; sub-issues #710, #711, #676, #719, #720 e #722 fechadas). **O texto dos itens abaixo é o plano original**; o que a implementação fez diferente está nos dois replanejamentos de 2027-01-02 sobre a Fase 37, no fim do documento.

**Entrega (milestone):** nenhuma. São itens de manutenção sem entrega própria. O #576 e o #315 continuam nas milestones em que já estão até serem fechadas. No GitHub, o épico #713 ficou na `Endurecimento pós-Fase 30`.

**Épico #713 (P3 · L):** criado com as seis issues abertas que não pertenciam a nenhum épico. Em 2027-01-02 entregou o #710, o #711 e o #676, mais o #719, o #720 e o #722, que surgiram durante o trabalho. O #315, o #576 e o #637 saíram do épico e continuam abertos como issues avulsas, descritos abaixo.

### E2E de leitura obsoleta instável (#710)

- **Comportamento:** o teste de leitura obsoleta passa ou falha pelo que o código faz.
- **Priority:** P3 · **Size:** XS
- **Áreas:** `frontend/tests/e2e/realtime.spec.ts`
- **Critérios de aceite:** causa identificada e corrigida, com o teste passando em execuções repetidas.
- **Depende de:** —.

### Preparo lento dos testes de posse (#711)

- **Comportamento:** a suíte de posse deixa de estourar o limite de tempo no preparo.
- **Priority:** P3 · **Size:** S
- **Áreas:** `app.ownership-404.test.ts`
- **Critérios de aceite:** causa identificada e corrigida, ou registrada com medição.
- **Depende de:** —.

### Política de senha (#676)

- **Comportamento:** senha fraca ou já vazada é recusada no cadastro e na troca.
- **Cobre:** `05` (NIST SP 800-63B-4).
- **Priority:** P3 · **Size:** M
- **Áreas:** módulos auth e user, formulários de cadastro e de redefinição de senha
- **Critérios de aceite:**
  1. Backend e frontend aplicam a mesma política.
  2. Senha da lista é recusada no cadastro e na redefinição, com mensagem clara.
  3. O login de quem já tem conta não muda.
- **Depende de:** três decisões: seguir o padrão do `05` ou registrar a divergência em ADR; lista de senhas vazadas em arquivo local ou consulta externa por prefixo de hash (a segunda acrescenta um operador ao ROPA); o que fazer com as contas que já têm senha fora da regra.

### Fator de escala Modbus e Profinet (#315)

- **Comportamento:** a amostra de um medidor que codifica o fator de potência em escala inteira deixa de ser descartada.
- **Priority:** P3 · **Size:** M
- **Áreas:** módulos meter e iot (adaptadores e schema de conexão)
- **Critérios de aceite:**
  1. A decisão de schema cita o datasheet de um dispositivo real.
  2. Os três adaptadores aplicam a escala antes de devolver a amostra, com teste para fator de potência fora de 0 e 1.
- **Depende de:** existir um dispositivo real. Hoje só o MQTT está em uso, e escolher a escala sem datasheet seria inventá-la.

### Voltar ao `npm audit` completo (#576)

- **Comportamento:** vulnerabilidade alta em dependência de desenvolvimento volta a bloquear o merge.
- **Priority:** P3 · **Size:** XS
- **Áreas:** `.github/workflows/ci.yml`
- **Critérios de aceite:** os passos de auditoria do frontend e do simulador bloqueiam em qualquer dependência, e o comentário que justifica a exceção sai.
- **Depende de:** `braces` corrigido (3.0.3 ainda é a última versão) ou a troca do `tsc-alias`.

### `overrides` de `effect` no backend (#637)

- **Comportamento:** o backend deixa de forçar a versão de uma dependência transitiva.
- **Priority:** P3 · **Size:** XS
- **Áreas:** `backend/package.json` e lockfile
- **Critérios de aceite:** com um Prisma que já traga `effect` corrigido, o `overrides` sai e o `npm audit --omit=dev --audit-level=high` continua passando.
- **Depende de:** publicação do Prisma (o `@prisma/config` ainda traz `effect` 3.20.0).

## Itens avulsos, fora das fases

**Sem milestone:** não entram no gate de nenhuma fase.

**Entregues:**

| Quando | O quê | Referência |
|---|---|---|
| 2026-10-17 e 18 | Atualizações de dependências do Dependabot antes da promoção | #408, #504, #507, #570, #573, #578–#586 |
| 2026-10-18 | Hotfix: cache de consultas e propriedade selecionada não sobrevivem à troca de sessão | #577, PR #588 (`main`) |
| 2026-12-24 | Kit de desenvolvimento migrado da v23 para a v24 | PR #630 |
| 2026-12-24 a 26 | Dependências atualizadas e vulnerabilidades moderadas corrigidas | #595, #618, #631–#634, #656 e o conjunto consolidado |
| 2026-12-26 | CodeQL e revisão de dependências no CI; falsos positivos ajustados | #636 |
| 2026-12-26 | CI barra dados de servidor e de máquina local em arquivos versionados; provedor e detalhes do servidor saem dos documentos | #655 |
| 2026-12-26 | Sites adicionais no Caddy sem editar arquivo versionado no servidor | #654 |
| 2026-12-26 | `SMTP_SECURE=false` deixa de ligar o TLS implícito | #657 |
| 2026-12-26 | Seed de demonstração ignora variável em branco | #658 |
| 2026-12-26 | READMEs enxutos e documentação em `docs/` por projeto | PR #659 |
| 2026-12-26 | Arquivo de exemplo do simulador com os 11 medidores (em `staging`) | #661, PR #662 |
| 2026-12-26 | O e-mail só sai com conexão cifrada e o endereço novo é escapado no HTML (em `staging`) | #548 (item de e-mail), PR #663 |
| 2026-12-26 | RF09 e arquitetura dizem que o PROFIBUS ainda não conecta (em `staging`) | #660, PR #663 |
| 2026-12-27 | A conexão inicial com o medidor é tentada de novo até o broker subir (em `staging`) | #541, PR #664 |
| 2026-12-27 | A validação do destino de conexão vale para todos os protocolos de rede (em `staging`) | #667, PR #668 |
| 2026-12-28 | Kit de desenvolvimento atualizado da v24 para a v24.3 (em `staging`) | PR #679 |
| 2026-12-29 | O ambiente no Render e no Neon foi encerrado, com o código e os documentos que só existiam para ele (ADR-0036; em `staging`) | #689, PR #691 |
| 2026-12-29 | O deploy de produção recusa publicar o frontend com o contato de privacidade ausente ou fictício (em `staging`) | #690, PR #691 |

### CodeQL e dependency review no CI (#636)

- **Status:** **concluído** em 2026-12-26.
- **Comportamento:** todo PR passa por análise estática de segurança e por revisão das dependências que acrescenta, e o check `CI` falha se um dos dois falhar.
- **Cobre:** cadeia de suprimentos e SAST (`11`, itens P1). Sem RF.
- **Priority:** P1 · **Size:** S
- **Áreas:** `.github/workflows/ci.yml`, `.agents/config/ci-local.json`
- **Critérios de aceite:**
  1. Job de CodeQL (`javascript-typescript`) nos PRs, com a linguagem declarada em `"codeql"` no `ci-local.json`.
  2. `actions/dependency-review-action` nos PRs.
  3. Actions fixadas por SHA, com `permissions` mínimas por job.
  4. O job `CI` depende dos dois.
- **Depende de:** —.
- **Risco/observações:** vai na promoção `staging` → `main` em curso, para a `main` passar a ter a análise de base. Os alertas que o CodeQL abrir no código existente são triados à parte.

### Pausas acima de 5 s nos testes do backend (#638)

- **Comportamento:** a suíte completa volta a ser previsível sem folga no limite de tempo.
- **Priority:** P3 · **Size:** S
- **Áreas:** testes de integração do backend, `backend/vitest.config.ts`
- **Critérios de aceite:** causa identificada e corrigida, ou registrada com medição; depois, avaliar a volta ao limite de 5 s.
- **Depende de:** —.
- **Risco/observações:** o limite de 15 s segura o sintoma. Se estourar de novo, o item sobe de prioridade. **Estourou de novo em 2026-12-26**, em duas execuções locais (um teste de rota de alertas e um de agendamento de relatórios); ambos passaram na repetição. A issue #638 está fechada.

### RF09 e arquitetura citam PROFIBUS (#660)

- **Status:** **concluído** em 2026-12-26 (PR #663), em `staging`.
- **Comportamento:** os documentos dizem que o PROFIBUS é aceito no cadastro e ainda não conecta.
- **Priority:** P3 · **Size:** XS
- **Áreas:** `02-requisitos.md`, `03-arquitetura.md`

### Comentário do simulador com a contagem antiga de medidores (#661)

- **Status:** **concluído** em 2026-12-26 (PR #662), em `staging`.
- **Comportamento:** o arquivo de exemplo do simulador deixa de falar em 4 medidores de demonstração, que são 11.
- **Priority:** P3 · **Size:** XS
- **Áreas:** `iot-simulator/server`

## Fases seguintes (menos detalhadas — serão refinadas ao chegar)

Nenhuma fase além da 37 definida. A Fase 31 foi ampliada e tem a ordem própria descrita nela. Itens novos exigem novos requisitos ou achados equivalentes.

Candidatos conhecidos, ainda sem fase:

- **Handoff de design para "Sobre o projeto"** (Fase 6) — substituiria a versão provisória e fecharia o `TODO(design)`. Depende de um export novo do Claude Design, não de decisão de engenharia.
- **Manutenção do catálogo tarifário com vigência** (RF45) — tarifas por posto, tributos, postos horários e regra de feriados editáveis pelo admin, preservando histórico para recálculo de períodos anteriores. O handoff `Home v2` já mostra as telas ("Editar postos horários", "Novas tarifas vigentes", "Cadastrar PLD"), mas o item não tem fase própria: é transversal às Fases 19 (catálogo Grupo A) e 22 (postos da Branca), e o RF do seed inicial dessas fases já cobre a criação — RF45 é sobre *editar com histórico versionado* depois disso, escopo maior que cabe melhor como fase própria quando a Fase 19 estiver mais próxima.
- **Geração Distribuída (solar fotovoltaica)** — o documento de referência cobre o tema (REN 482/2012, REN 1.059/2023, Lei 14.300/2022, Fio B crescente até 2029, custo de disponibilidade não abatível por crédito). Não foi pedido e não entra especulativamente, mas é a expansão de domínio mais provável depois desta.
- **Tarifa Social e Desconto Social** (Lei 15.235/2025) — subclasses de baixa renda com gratuidade até 80 kWh e isenção de CDE até 120 kWh. Idem: coberto pelo documento, não pedido, não antecipado.

## RFs/telas adiados do MVP (com justificativa)

- **Simulações (UI)** — sem handoff **e** sem UI implementada (a página placeholder e o item de navegação foram removidos na Fase 23; o módulo `simulation` do backend segue existindo). Precisa de handoff + escopo de UX que ainda não foi definido — feature nova completa, não restyle.
- **IoT Login** — tem handoff no bundle, mas `iot-simulator/server` não tem autenticação nenhuma hoje. É decisão de segurança (viraria ADR própria) antes de ser decisão de design; fica fora deste roadmap de UI.
- **Mobile** — o bundle não especifica breakpoints; ver `07-decisoes-em-aberto.md` (app mobile em si nem existe ainda, item separado).

> **Relatórios saiu desta lista em 2026-09-06:** a justificativa era "sem handoff de design no bundle atual" — deixou de valer com o template `LumiTrack Relatório A4` do handoff `2026-09-06-lumitrack-completo`. Virou a Fase 27.

## Justificativas de sequenciamento

- **Fundação antes de tudo:** nenhuma tela fica fiel ao Industry sem os tokens/componentes existirem primeiro — é o único ponto do roadmap onde a regra de fatiamento vertical cede a uma dependência técnica inescapável (mesma lógica de "scaffold antes de feature" que o kit já trata como categoria própria).
- **Autenticação antes do resto:** é o primeiro contato de qualquer usuário com o produto — maior visibilidade de um restyle malfeito — e o menor conjunto de telas que valida o pipeline inteiro (tokens → componentes → E2E) antes de escalar para o app logado.
- **Hierarquia do consumidor (Fase 2) antes de Alertas/Distribuidoras/Segurança (Fase 3):** Propriedade→Área→Dispositivo é a espinha dorsal do resto do produto (medidores penduram nela), e a migração de rotas para modal é a mudança estrutural mais arriscada do roadmap — fazer cedo, enquanto ainda dá para o resto se adaptar ao padrão que ela estabelece.
- **Painel/Perfil (Fase 4) depois da hierarquia:** o Painel depende de Propriedades/Medidores existirem para ter dado real a mostrar, e do seletor de propriedade da topbar — que só faz sentido com Propriedades já restilizado.
- **Dentro da Fase 4, seletor de propriedade antes de Painel:** os 3 itens de Painel (tempo real, KPIs/bandeira, histórico/comparação) leem a propriedade ativa — sem o seletor, cada um teria que resolver essa dependência de forma isolada e inconsistente. Perfil é independente e pode avançar em paralelo. Tempo real vem antes de KPIs/bandeira por ser o item de maior incerteza técnica (agregação de SSE no cliente, sem precedente) — validar cedo enquanto ainda é barato ajustar; histórico/comparação fica por último por ser o de menor valor imediato (útil só com mais de um período/propriedade acumulado) e o único com um risco de escala conhecido (N chamadas client-side).
- **Landing/Simulador (Fase 5) por último:** menor risco técnico e menor dependência de qualquer fase anterior — entram por último por serem os mais paralelizáveis, não por serem menos importantes.
- **Dentro da Fase 5, Landing antes de Simulador:** Landing é rota raiz do produto (`/`) — maior visibilidade de qualquer inconsistência — e P1 por ser o primeiro contato de um visitante, mesma lógica já aplicada à Autenticação na Fase 1. Simulador fica por último (P2): é ferramenta de dev/demo (`iot-simulator/`), não uma tela do produto pro usuário final, e carrega a única decisão de arquitetura não trivial da fase (tokens Industry compartilhados entre pacotes do monorepo vs. duplicados) — vale isolar esse risco no fim, sem bloquear a Landing por causa dele.
- **Fase 6 depois da Fase 5, não em paralelo:** decisão explícita do usuário (2026-08-04) — a Fase 5 (UI) segue como prioridade corrente; a migração do ethernet-ip (backend, sem RF novo, puramente dívida técnica) só começa depois. Tecnicamente as duas fases são independentes (pacotes/áreas diferentes do monorepo, sem dependência real), mas manter o sequenciamento evita dividir o foco entre uma fase de produto quase fechando o roadmap original e uma migração de biblioteca que reescreve integração com hardware real — risco maior, exige atenção dedicada. *(A migração passou a ser a Fase 9 no replanejamento de 2026-08-04 — ver abaixo; a justificativa de "não em paralelo com UI" continua valendo.)*

### Replanejamento de 2026-08-04 (Fases 6–9)

- **Shell do app (Fase 6) primeiro:** é o maior desvio de design vivo no produto hoje — moldura pré-Industry em volta de conteúdo Industry, visível em **toda** tela autenticada. Também é a única das frentes novas com acoplamento estrutural real (`UserMenu` e `ThemeToggle` mudando de componente-pai), o tipo de mudança que fica mais caro quanto mais código novo se acumula em volta. Mesma lógica que colocou a Fundação na Fase 1: o que todo o resto herda vem antes.
- **Telas públicas (Fase 7) depois do shell:** quatro itens pequenos (XS/XS/S/XS), independentes entre si e de baixo risco — poderiam rodar em qualquer ordem. Ficam depois porque afetam telas que o usuário recorrente vê uma vez (autenticação) ou não vê (LGPD, Landing), enquanto o shell da Fase 6 está na frente dele o tempo todo. A única dependência entre as duas fases é um artefato, não uma ordem: o componente de ícone do GitHub, criado onde a execução chegar primeiro.
- **Bandeira tarifária (Fase 8) antes do ethernet-ip:** toca RF08 e a precisão de RF13 — é produto, não manutenção. A migração do ethernet-ip não tem RF associado. Dentro da fase, o spike vem antes da integração pela regra de risco/incerteza primeiro: a integração inteira pode não existir, e descobrir isso custa uma investigação, não uma implementação jogada fora.
- **ethernet-ip renumerada de Fase 6 para Fase 9** (decisão do usuário, 2026-08-04): as três frentes novas passaram na frente. O conteúdo do item foi preservado sem alteração. A fase **já tem uma issue aberta — #127** (`[Chore] Migração da integração EtherNet/IP para ethernet-ip v2.0.0`), cujo corpo referenciava "Fase 6"; a referência foi atualizada para "Fase 9" junto com esta renumeração, para o ponteiro issue → roadmap não apontar para a fase errada. Nenhuma issue nova foi criada para esta fase: o item é único, e um épico contendo uma sub-issue só não agrega nada. Ela continua por último pelo mesmo motivo de sempre: reescreve integração com hardware industrial real, sem cobertura de teste de hardware no CI, e merece atenção dedicada em vez de dividir espaço com frentes de UI.

### Remediação das auditorias (Fases 10–18, planejadas em 2026-08-05)

- **Por que o fatiamento vertical cede aqui:** um achado de segurança ou um índice ausente não tem "comportamento de usuário" atravessando banco→API→UI. Forçar a regra produziria fases artificiais. O critério de agrupamento passa a ser **o gate que o conjunto destrava** — deploy público (Fase 10), operar com titular real (Fase 11), impedir regressão (Fase 12) — que é o mesmo raciocínio já aplicado à Fundação da Fase 1, onde a dependência técnica venceu a fatia de produto.
- **Segurança (10) antes de conformidade (11), embora ambas sejam P0:** as duas bloqueiam gates diferentes e nenhuma depende da outra, então a ordem é uma escolha. Segurança vem primeiro porque é **inteiramente executável agora**: os cinco itens são código, com critério objetivo de pronto. A Fase 11 tem três itens documentais e um preso à decisão de hospedagem — começar por ela seria começar por uma fase que não fecha. Ainda assim, o canal do titular (Fase 11) é o item de melhor custo/benefício de todo o roadmap e pode ser puxado para frente se você quiser um ganho rápido.
- **Travas mecânicas (12) antes das fases de refatoração (16–18):** as regras de complexidade e o `dependency-cruiser` apontam **com número** o que refatorar, em vez de opinião — e como a direção de dependência já está correta hoje, o `dependency-cruiser` entra verde, congelando um estado bom em vez de gerar backlog. Instalar a trava depois de refatorar paga o trabalho duas vezes.
- **O bug do RS-485 na Fase 12, não na 16:** ele é corrigido pontualmente com teste junto das travas, e só a **causa raiz estrutural** (duplicação entre RS-232 e RS-485, resolvida extraindo o parser) espera a Fase 16. Um bug funcional confirmado não fica parado esperando refatoração — mesmo padrão já aplicado a #111 e #113 na Fase 3.
- **Instrumentação antes de otimização (Fase 15):** o `06:36` é explícito ("meça antes de otimizar") e hoje não existe instrumental (`07` — observabilidade em aberto). Metade dos achados de desempenho está marcada **[MEDIR ANTES]** pelo próprio laudo: com poucas centenas de linhas o planner escolhe seq scan de qualquer jeito e o índice não muda nada. Os achados que **não** precisam de medição (são erros, não trade-offs) foram puxados para a Fase 12.
- **Design system e cobertura por último (18), apesar de serem 17 achados:** são os de menor risco operacional — nenhum deles quebra em produção nem viola obrigação legal. E o maior deles (143 valores arbitrários de Tailwind) é uma **decisão de token**, não implementação: o tema mapeia cor/fonte/raio/sombra mas não a escala tipográfica/espacial, então cada tela recorre ao colchete. Fazer a limpeza antes de mapear a escala geraria só `eslint-disable`.
- **Fases 13–18 propositalmente não detalhadas:** planejamento just-in-time. Cada uma lista os achados que cobre para rastreabilidade — **nenhum dos ~95 achados distintos ficou fora do roadmap** — mas o detalhamento em critérios de aceite só acontece quando a fase chegar, porque o que se aprende nas anteriores muda as seguintes (a Fase 6 é o precedente: o achado que a originou só apareceu depois de 5 fases executadas).

### Grupo A, Mercado Livre e Tarifa Branca (Fases 19–22, planejadas em 2026-08-05)

- **Depois de toda a remediação das auditorias** (decisão do usuário, 2026-08-05): as Fases 10–18 vêm antes. O argumento decisivo não é "arrumar a casa primeiro" em abstrato — é que a Fase 12 instala as travas mecânicas (complexidade, `dependency-cruiser`, tipagem) que passam a valer justamente para o **código mais complexo do projeto**, escrito nas Fases 19–22. Instalar a trava depois de escrever a tarifação binômia seria pagar a refatoração duas vezes, e o Crítico de log da Fase 10 vaza sessão em produção enquanto isso.
- **Fundação validada por uma modalidade só (Verde/A4) antes de Azul:** é a mesma lição que a Fase 1 registrou por escrito — *"cria-se o primitivo quando um segundo consumidor real pedir a mesma API, não especulativamente"*. Ali o plano previa 7 primitivos React e só 1 se justificou. Aqui, projetar a fundação para as três modalidades de uma vez repetiria o erro no lugar mais caro possível: o modelo de dados tarifário. Verde é o consumidor real que valida; Azul é o segundo, e é ele que prova se a abstração está certa.
- **Modelo de dados antes de tudo, com ADR:** é o único ponto do bloco onde a regra de fatiamento vertical cede — pela mesma razão da Fundação da Fase 1. O catálogo de tarifas precisa deixar de ser duas colunas planas antes que qualquer cálculo binômio exista, e isso toca o caminho de custo (RF13) de **todos os usuários atuais**. Os testes de Grupo B são o contrato de regressão que protege quem já usa o produto.
- **Demanda medida antes da tarifação binômia:** a conta de um A4 é dominada pela parcela de demanda; calcular a tarifa antes de saber apurar a demanda seria construir sobre um número que ainda não existe. E é o item de maior valor de produto do bloco — a demanda derivada das próprias leituras é o que diferencia o LumiTrack de uma planilha.
- **UI por último dentro da Fase 19:** o backend fecha e entrega valor mesmo se a UI esperar, e é o item mais afetado pela **ausência de handoff de design**. Diferente de "Sobre o projeto" (Fase 6), aqui não é tela institucional: é a superfície onde o usuário confere dinheiro, e uma versão provisória carrega risco real de retrabalho. Deixar por último preserva a opção de produzir o handoff antes de a fase chegar.
- **ACL (21) depois de completar o Grupo A (20), não antes:** tecnicamente o ACL depende só da fundação da Fase 19, e poderia ser puxado para frente se a prioridade for valor de produto — a comparação "vale a pena migrar?" é a funcionalidade mais vendável do bloco. Mantive depois porque um consumidor ACL **continua pagando** ultrapassagem e ERE no lado da TUSD: entregar ACL antes da Fase 20 produziria uma conta de mercado livre incompleta, que é pior que nenhuma.
- **Branca (22) depois da fundação, não junto:** ela reaproveita a infraestrutura de postos tarifários integralmente, e por isso não justifica antecipação — mas é a fase de maior alcance do bloco em número de usuários (Grupo B é a maioria absoluta do produto). Se a proposta da ANEEL de nov/2025 avançar (Branca automática acima de 1 MWh/mês em 2026), ela ganha urgência regulatória e deve ser repriorizada.
- **Validar a incidência de bandeira no ACL antes de calcular:** o documento de referência afirma que a bandeira se aplica à TUSD no mercado livre, o que destoa do mecanismo (bandeira recompõe custo de compra de energia; TUSD é encargo de fio). Spike + ADR antes de qualquer linha de cálculo — mesma disciplina de risco/incerteza primeiro que a Fase 8 aplicou à fonte oficial da bandeira, e pelo mesmo motivo: uma tarifa errada custa mais que uma tarifa tardia.

### Replanejamento de 2026-08-09 (inserção da Fase 13.5)

**O que mudou:** uma fase nova entre a 13 e a 14. Nenhuma fase existente foi alterada, removida ou renumerada.

- **Por que ela não existia antes:** o planejamento de 2026-08-05 tratou o deploy como consequência automática da Fase 13 — "fechados os gates, é só subir". A revisão de 2026-08-09 mostrou que não: os gates #1–#5 da ADR-0008 são de código e fecharam na Fase 13, mas **#6 (backup testado) e #7 (rotação de chaves) são operacionais e não tinham dono em fase nenhuma**. Some-se a isso que o repositório não tem um único artefato de deploy — nem Dockerfile, nem unidade `systemd`, nem config de proxy, nem `migrate deploy`. Trabalho real sem lugar no plano é trabalho que não acontece.
- **Por que 13.5 e não 14:** renumerar 14→15 … 22→23 quebraria as referências a "Fase 14" e "Fases 19–22" já gravadas nos milestones do GitHub, nos quatro laudos de auditoria e no `CHANGELOG.md`. O custo de um número fracionário é cosmético; o de referências apontando para a fase errada, não.
- **Por que a documentação pública entrou na mesma fase (Bloco B), e não numa fase própria:** os dois blocos fecham o mesmo marco e nenhum faz sentido publicado sem o outro. O wiki descreve hoje o projeto acadêmico original em ASP.NET, e cinco afirmações dele contradizem o código atual — publicar o sistema mantendo isso no ar seria pior do que não ter wiki. Os blocos são independentes entre si e podem correr em paralelo; o marco espera os dois.
- **Consequência para a Fase 15:** a instrumentação de desempenho passa a ter onde medir. Medir gargalo em ambiente local, com dado de seed, era o ponto fraco reconhecido daquela fase — com o sistema no ar e o simulador publicando de forma contínua, a medição passa a valer alguma coisa.
- **Decisão que a fase força:** observabilidade de produção sai de `07-decisoes-em-aberto.md` como item de médio prazo e vira escolha imediata — ou entra como ADR-0009 dentro da fase, ou subir sem monitoramento passa a ser risco assumido de forma explícita, não esquecimento.

### Replanejamento de 2026-08-22 (Fases 13.6, 13.7, 15.5; revisão de 14/15/16/18)

**O que mudou:** duas fases novas inseridas antes da 14 (13.6 e 13.7) e uma nova entre a 15 e a 16 (15.5); as Fases 14, 15, 16 e 18 tiveram o objetivo revisado com evidência dos quatro laudos de auditoria de 2026-08-22 (pós-deploy). Nenhuma fase existente foi removida ou renumerada — mesmo princípio já usado na inserção da Fase 13.5.

- **13.6 antes de 13.7:** os dois são independentes entre si, mas 13.6 corrige uma exposição que já está ativa no ambiente público **hoje**, com esforço pequeno (a maioria dos itens é XS/S); 13.7 é um projeto de infraestrutura maior (provisionar VPS, DNS, TLS, novo fluxo de branches). Corrigir o que já está exposto antes de construir o próximo ambiente é a mesma lógica que já ordenou a Fase 10 (segurança, executável agora) antes da 11 (parte documental/dependente de decisão) — o item mais rápido de fechar não espera o mais lento.
- **13.7 não elimina a necessidade da 13.6:** o usuário decidiu manter o Render+Neon público como staging (não restrito). Os achados críticos de conformidade da 13.6 continuam valendo lá enquanto ele for alcançável por visitante real — a separação de ambientes muda o *rótulo* do ambiente (produção → staging), não a exposição.
- **13.7 aplica a lição da 13.6 na fundação, não como remendo:** a separação de privilégio do usuário do banco e a cifra do backup entram *desde a primeira subida* da VPS, porque o banco nasce vazio — mais barato do que a correção equivalente no Neon (Fase 13.6), que precisa lidar com um ambiente já em produção.
- **15.5 entre 15 e 16, não dentro da 18:** mesmo raciocínio que já colocou a Fase 12 antes das Fases 16–18 — as decisões de enforcement (JSDoc, complexidade, dependency-cruiser, padrão de acesso cross-módulo) vão apontar exatamente o que refatorar no split do `ModbusTcpConnection.ts` (Fase 16); instalar a trava depois paga o trabalho duas vezes. O comentário de rastreabilidade (~310 ocorrências) entra na mesma fase por ser a mesma categoria de achado — lacuna entre padrão declarado e padrão enforçado — mesmo sendo P1 e não bloqueante: fechar antes das Fases 19–22 evita que o volume de comentários a limpar cresça junto com a maior expansão de domínio do roadmap.
- **14, 15, 16 e 18 revisados, não substituídos:** os quatro laudos de 2026-08-22 confirmaram o escopo já planejado em 2026-08-05 na quase totalidade dos itens (mesma causa raiz, evidência mais concreta) — a revisão troca a generalidade da rodada anterior por arquivo:linha e acrescenta só os achados genuinamente novos (compressão HTTP, pool de conexões, bug do `reconnectPeriod`, contagens atualizadas de design system). Não há motivo para reescrever o que já estava certo.

### Replanejamento de 2026-08-28 (detalhamento da Fase 16)

**O que mudou:** a Fase 15.5 fechou (épico #290 + #296–#299, PRs #300/#304) e a Fase 16 foi detalhada de objetivo para itens completos, com investigação direta do código do worker IoT em vez de reaproveitar a medição de 2026-08-22.

- **Issue #168 dobrada para a Fase 16, não fechada dentro da 15.5:** a branch que fechou #296–#299 não incluiu #168 (decisão do usuário, 2026-08-28) — o item "teto decrescente de complexidade" que o detalhamento de 2026-08-26 da 15.5 previa continua pendente. Como o único dos 57 arquivos de #168 que pertence ao worker IoT é `IoTConnectionManager.ts`, e esse arquivo já é o centro da Fase 16, dobrar a issue inteira para cá (item 6) custa menos do que reabrir a 15.5 para um item isolado.
- **Achado que mudou a prioridade do item de schema/payload — de P2 para P0:** o parágrafo-objetivo de 2026-08-22/23 descrevia "mapeamento de payload dos adaptadores não-MQTT" como item de estrutura. A investigação de 2026-08-28 (leitura direta de `IoTDataProcessor.isValidPayload` e dos 8 adaptadores) encontrou que não é inconsistência — é descarte silencioso de toda leitura de 6 dos 8 protocolos, porque o formato que a validação aceita só o MQTT produz. Bug ativo, não dívida estrutural; motivo do item 3 ter subido para P0, logo depois só do fix isolado do `reconnectPeriod` (item 1).
- **Contagem de adaptadores corrigida de 6 para 8:** a medição anterior não contava o stub de `ProfibusConnection` nem `ProfinetConnection`, ambos dentro do mesmo `ModbusTcpConnection.ts`. Isso também eleva o tamanho real do item de cobertura de teste (item 5) e do split estrutural (item 2).
- **Ordem separando split (item 2) de correção de bug (item 3), com caracterização entre os dois:** a regra do skill `refatoracao` ("caracterizar antes de mover") se aplica diretamente aqui — `ModbusTcpConnection.ts` tem 805 linhas e cobertura de teste hoje fina. Misturar o split estrutural com a correção do payload no mesmo diff dificultaria isolar qual mudança causou qual efeito, caso algo quebre.
- **Milestone nova `Robustez e Polimento` criada para as Fases 16–18:** decisão do usuário, 2026-08-28 — as três fases não tinham entrega nomeada; juntas formam o marco reconhecível de "sistema estabilizado antes da expansão para Grupo A" (Fase 19), que é justamente o próximo marco do roadmap.

### Replanejamento de 2026-08-29 (detalhamento da Fase 17)

**O que mudou:** a Fase 16 fechou (épico #305, PRs #314/#317/#321) e a Fase 17 foi detalhada de objetivo para 8 itens completos, com investigação direta do código (`RealtimeContext.tsx`, `useLiveMeterReading.ts`, `RealtimePowerChart.tsx`, `useMeterReadingHistory.ts`, `vite.config.ts`) em vez de reaproveitar cegamente o esboço de 2026-08-24.

- **Item do "buffer de potência circular" corrigido:** a premissa de "downsampling sobre até 86.400 pontos" não corresponde mais ao código — o backend já entrega ≤60 baldes agregados por minuto, e o `useMemo` do gráfico já acerta (o próprio achado A-06 do laudo de 2026-08-22 registra essa melhoria). O item 5 da fase passou a cobrir o achado real remanescente (B-07: `RealtimePowerChart`/`ConsumptionChart` sem memo, reconciliados pelo recharts a cada render).
- **Issues #319 e #320 incorporadas ao escopo** (decisão do usuário, 2026-08-29): #319 (prioridade alta — card "Potência agora" sem fallback REST quando o SSE atrasa) vira o item 3, fundido com a separação do `RealtimeContext` por tocar exatamente os mesmos arquivos; #320 (bug de retenção de cache na virada de hora) vira o item 6, independente por tocar arquivos distintos.
- **Item 3 elevado a P1 dentro da fase:** é o único item com comportamento de usuário real e bug ativo (herdado da prioridade alta da issue #319); os demais permanecem P2, mantendo o caráter de "endurecimento" da fase (mesma lógica das Fases 10–18).
- **Ordem de dependência (medir → otimizar → medir de novo):** o item 1 (baseline) vem antes de tudo para não separar o número da decisão que ele orienta; os itens 3-5 dependem do item 2 (React Compiler) para não reconstruir mitigações que o compilador pode tornar redundantes.

### Replanejamento de 2026-09-02 (fechamento da Fase 18)

**O que mudou:** a Fase 18 fechou (épicos #334/#335, PRs #354/#355/#357) e a Fase 19 — já detalhada em 5 itens desde o planejamento de 2026-08-05 — passa a ser a fase atual, sem alteração no que já estava escrito. A milestone `Robustez e Polimento` (Fases 16–18) fecha junto.

- **Itens "fora do escopo" acabaram resolvidos dentro da própria fase:** o detalhamento de 2026-08-30 tinha registrado #303 (JSDoc, 48 arquivos), #289 (`statement_timeout` do pool), #272 (`RUNBOOK_INCIDENTES.md`) e #269 (ADR-0018, guarda de registros do Marco Civil) como fora dos 16 itens da fase — mas os quatro couberam no mesmo PR #357 por serem pequenos e independentes; não fazia sentido adiar mecanicamente o que já estava pronto para entrar no mesmo lote. #302 (exportação de histórico de consumo, LGPD) foi fechada à parte como adiada, só formalizando a decisão que a ADR-0014 já cobria — não foi implementada, ao contrário dos outros quatro. #315 (fator de escala Modbus/Profinet) segue sem destino, genuinamente em aberto.
- **Duas correções não planejadas entraram entre o fechamento da 18 e o início da 19, fora da estrutura de fases:** PR #358 (leituras de medidor em tempo real não chegavam ao painel — um medidor com credencial indecifrável derrubava a reconexão IoT de *todos* os medidores no boot, filtro de compressão não excluía de fato o stream SSE, e o formulário de Medidor não expunha os campos de credencial de MODBUS_RTU/ETHERNET_IP/PROFINET) e PR #361 (issues #359/#360, reportadas diretamente pelo usuário: cor do wordmark "LumiTrack" divergente do ícone da logo em uso real — cuja causa raiz só apareceu na validação visual, `cn()`/tailwind-merge descartando a classe de cor ao combinar com tamanho de fonte do Industry — e ausência de seletor de janela de hora no histórico de consumo; mais um texto "Em breve" indevido e a cor das barras do gráfico de consumo, achados/pedidos na mesma branch, mais os bloqueios e sugestões da própria revisão de código do PR). Nenhuma das duas tem RF associado nem abre fase nova — é manutenção reativa (bug relatado pelo usuário), tratada fora do roadmap como correção de bug, e registrada aqui só para o histórico não ficar incompleto.
- **Por que não viraram uma fase fracionária (ex.: 18.5):** ao contrário da Fase 13.6 (lote coeso de achados de auditoria pós-go-live), PR #358 e PR #361 não compartilham tema entre si — um é IoT/tempo real, o outro é UI de consumo/design system — e cada um já é uma unidade de trabalho fechada e rastreável pelo próprio número de PR e pelas entradas do `CHANGELOG.md`. Agrupar duas correções não relacionadas numa fase seria fase artificial — a mesma armadilha que a Fase 10 já evitou ao separar por gate em vez de forçar fatiamento vertical onde não há.

### Replanejamento de 2026-09-06 (Fases 23–31 inseridas; handoff resolve lacunas de design nas Fases 19–21)

**O que mudou:** o `02-requisitos.md` passou por revisão completa (nova categoria RN, status `[implementado]`/`[planejado — Fase N]`/`[planejado — sem fase]` em todo item, seção "Revisar" absorvida como FNC004–FNC013) a partir de três fontes novas: o handoff `.agents/design/2026-09-06-lumitrack-completo/` (que acrescenta as telas `LumiTrack Home v2` — substitui `Home` como design-alvo do app logado — e `LumiTrack Relatório A4`), a Fase 19 já existente, e o `O-Sistema-Eletrico-Brasileiro.md`. A pedido do usuário, esse escopo novo foi então sequenciado em fases. Nenhuma fase existente foi removida ou renumerada — mesmo princípio já usado nas inserções anteriores (13.5, 13.6, 13.7, 15.5).

- **Achado que corrige as Fases 19–21, não só adiciona fases novas:** o `Home v2` já cobre cadastro de Grupo A, detalhamento binômio por posto, demanda ponta+fora de ponta (Azul) e contrato ACL (comercializadora, volume, submercado, PLD) — as duas afirmações que a seção "Pré-requisito comum" fazia ("`02` precisa de RFs novos" e "nenhuma tela tem handoff") deixaram de ser verdade. O item "UI: cadastro Grupo A" da Fase 19 teve o risco rebaixado de "mais afetado pela ausência de design do roadmap" para risco médio normal de tela nova — **sem mudar prioridade, tamanho nem posição do item**, só a avaliação de risco.
- **Fases 23–31 entram depois da Fase 22, não antes nem intercaladas** (decisão do usuário, 2026-09-06): a prioridade de Grupo A/ACL/Branca, assumida em 2026-08-05, não muda por causa deste achado — nenhum item das Fases 23–31 depende de nada em 19–22, e vice-versa. A alternativa considerada e descartada foi inserir o redesenho de navegação (Fase 23) como fração antes da 19 (ex.: 18.5), na mesma lógica "shell antes de feature" da Fase 6 — descartada porque a UI de Grupo A da Fase 19 não precisa da nova navegação para existir: ela vive hoje em `/propriedades` e, quando a Fase 24 (Análise) chegar, o que foi construído em Fase 19 se aninha dentro da nova estrutura de abas em vez de ser refeito.
- **Numeração 23–31 (sem fração), diferente do padrão 13.5/15.5:** o próprio roadmap já registrava "Nenhuma Fase 23 definida" como o próximo slot livre — não havia fase adjacente para inserir uma fração entre elas. Nove fases novas como frações (23.5, 23.6...) seria mais confuso que continuar a sequência inteira.
- **Duas decisões do `07` viraram bloqueios explícitos, não fases órfãs:** "grandezas medidas × calculadas pelo medidor" bloqueia a Fase 25 (Telemetria ampliada) e "Simulador Modbus TCP/RTU embutido × externo" bloqueia a Fase 31 — ambas abrem com um spike que resolve a decisão e registra ADR, mesmo padrão já usado no "Ponto de validação obrigatório" da Fase 21 (bandeira no ACL). Nenhuma fase depois delas neste bloco depende do resultado, então um bloqueio não trava o bloco inteiro.
- **Fase 31 (Simulador — Modbus) reaproveita a milestone `Simulador IoT`**, encontrada vazia (0 issues) no GitHub — criada perto da Fase 5 e nunca usada. Evita criar milestone nova para uma fase que não compartilha tema com o resto do bloco "App v2".
- **Relatórios saiu de "RFs/telas adiados do MVP"**: a justificativa ali era "sem handoff de design no bundle atual" — resolvida pelo template `LumiTrack Relatório A4`. Virou a Fase 27.
- **RF45 (catálogo tarifário com vigência) permanece sem fase**, registrado como candidato: é transversal às Fases 19 e 22 (edição versionada do que essas fases só semeiam) e maior escopo do que caberia como item de qualquer uma delas — decidir a fase quando a 19 estiver mais perto.
- **Duas correções de status no `02`, sem impacto de fase:** RF47 (gestão de redes/medidores do simulador) estava `[planejado — sem fase]` mas já está implementado desde a Fase 5 (`iot-simulator/server/src/api/routes/networks.routes.ts`, `devices.routes.ts`); RF34 (PLD) ganhou `[planejado — Fase 21]` em vez de "sem fase", por ser insumo direto da comparação ACR×ACL.

### Replanejamento de 2026-09-07 (fechamento da Fase 19; detalhamento da Fase 20)

**O que mudou:** a Fase 19 fechou (épico #379: sub-issues #380–#384, PR #385 — modelo de dados, postos tarifários, demanda medida, cálculo binômio Verde e a UI de cadastro/detalhamento) e a Fase 20 foi detalhada de objetivo para 7 itens completos, com investigação direta do código (`schema.prisma`, `TariffService`, `MeterDemandRollup`) em vez de reaproveitar cegamente o esboço de 2026-08-05/2026-09-06.

- **Épico #379 segue *open* no GitHub apesar do PR #385 mesclado e das 5 sub-issues fechadas:** o PR foi mesclado em `staging`, não em `main` (a branch default do repositório) — o `Closes #379` de um PR só fecha a issue automaticamente quando o merge acontece na branch default. Mesma convenção já observada nas fases anteriores (ex.: PR #354/#355/#357 da Fase 18); o épico fecha sozinho na próxima promoção `staging → main`. Registrado aqui para não ser confundido com pendência real de escopo.
- **Achado que reduz o tamanho do item "modelo de dados" da Fase 20 de L (na Fase 19) para S:** o PR #385 já deixou `TariffEnergyRate.post` e `TariffDemandRate.post` prontos para `PEAK`/`OFF_PEAK` (o próprio comentário do schema, escrito na Fase 19, já previa "Azul popula PEAK/OFF_PEAK") e o `MeterDemandRollup` já persiste demanda medida por posto desde o `DemandRollupScheduler` (#382) — sem leitor de produção até agora. A Fase 20 portanto liga infraestrutura pronta em vez de construir modelo novo, ao contrário do que o objetivo original (2026-08-05) previa implicitamente ao tratá-la como extensão simétrica da Fase 19.
- **Ultrapassagem (RN20) desacoplada da modalidade Azul:** o objetivo original descrevia ultrapassagem e ERE como parte do pacote "Azul" da fase, mas a regra vale igualmente para a Verde (nenhuma modalidade cobra ultrapassagem hoje) — por isso virou item próprio, implementado de forma genérica por posto, para servir as duas modalidades sem retrabalho quando a Azul ligar.
- **Item novo, ausente do objetivo original:** "Alerta de ultrapassagem de demanda contratada" (RF31) — o objetivo de 2026-08-05 citava só o cálculo (RN20); a leitura do `02-requisitos.md` mostrou que RF31 pede explicitamente a *configuração* de um alerta pelo usuário, capacidade distinta do cálculo em si e que não se encaixa diretamente no modelo `Alert` existente (histerese de série contínua, RN32) — decisão de como implementar fica registrada no próprio item, por não bloquear nada.
- **Risco de fórmula sinalizado no item de ERE:** o documento de referência (`O-Sistema-Eletrico-Brasileiro.md`) só dá uma aproximação para o Exemplo 7 ("~2% do consumo"), não a fórmula exata de energia reativa excedente a partir do fator de potência de referência — diferente da ultrapassagem e do cálculo binômio, que têm fórmula fechada. Registrado como o maior risco de especificação da fase (não um bloqueio do `07`, porque não impede começar — o item pode e deve pesquisar a fórmula normativa exata como parte do próprio trabalho).
- **"Convencional Binômia" mantida como item de decisão de escopo (P2/XS)**, como o objetivo original já sinalizava — sem novidade, só formalizada como item da fase em vez de nota solta.

### Replanejamento de 2026-09-07 (detalhamento antecipado da Fase 21)

**O que mudou:** a pedido do usuário, a Fase 21 (Mercado Livre de Energia — ACL) foi detalhada de objetivo para 6 itens completos **antes** da conclusão da Fase 20 — desvio do planejamento just-in-time que o roadmap normalmente segue (detalhar só a fase atual). Decisão registrada aqui, não como exceção silenciosa.

- **Por que foi possível adiantar:** o ACL depende tecnicamente só da fundação da Fase 19 (já concluída), não da Fase 20 — a sequência 20-antes-de-21 é uma decisão de **conteúdo** (entregar uma conta de mercado livre completa, com ultrapassagem/ERE incluídos), não um bloqueio técnico de planejamento.
- **Ressalva registrada na própria Fase 21:** o item "Cálculo binômio ACL" depende de como a Fase 20 vier a estruturar ultrapassagem/ERE dentro de `calculateForGroupA` — se a composição interna mudar durante a implementação da Fase 20, esse item específico pode precisar de ajuste antes de codar. Os outros cinco itens (spike de bandeira, modelo de dados, PLD, comparação ACR×ACL, UI) não têm essa dependência e podem seguir sem retrabalho esperado.
- **Lacuna de oráculo, diferente das Fases 19/20:** o documento de referência não traz nenhum exemplo numérico de ACL — nem PLD, nem submercado, nem comparação ACR×ACL resolvida ponta-a-ponta. Os itens de cálculo e comparação desta fase não têm número externo para conferir contra (ao contrário do Exemplo 6/7 usados até aqui); a fórmula precisa ser validada por revisão cuidadosa, não por oráculo.
- **Elegibilidade "residencial a partir de 2028" tratada como premissa datada, não implementada:** é proposta da ANEEL, não regra vigente — registrada no item de modelo de dados só como nota de acompanhamento futuro.

### Replanejamento de 2026-09-07 (fechamento da Fase 20)

**O que mudou:** os 7 itens da Fase 20 concluíram na mesma sessão de implementação que a detalhou — épico #386 (issues #387–#391: demanda contratada Azul, ultrapassagem RN20, ERE RN21, parcela de demanda dupla, UI de cadastro/detalhamento) mais as duas issues avulsas #392 e #393. A Fase 21 (Mercado Livre — ACL, detalhada acima) passa a ser a fase atual.

- **#392 (alerta de ultrapassagem, RF31) implementado com um mecanismo próprio, não reaproveitando `Alert`/`AlertEvaluator`:** a decisão que o item já deixava em aberto (histerese de RN32, pensada para potência instantânea amostra a amostra, não serve a um agregado mensal que só cresce dentro do ciclo de faturamento) foi resolvida a favor de um scheduler novo (`DemandAlertScheduler`, irmão do `DemandRollupScheduler`) com idempotência por `lastNotifiedPeriodStart` em vez de máquina de episódio — notificando pelo mesmo canal já existente (`NotificationStore`/`UserEventHub`), sem inventar infraestrutura nova. Detalhe registrado no `CHANGELOG.md`, não em ADR (decisão de módulo, não estrutural).
- **#393 (Convencional Binômia) decidida como adiada** — ver a justificativa completa no próprio item da fase, acima. Resumo: apesar de ser tarifariamente a modalidade mais simples do Grupo A, implementar exigiria tornar `TariffEnergyRate.post` nulável e um caminho de código novo para consumo sem distinção de posto — modelagem nova, não wiring de infraestrutura já pronta (diferença chave em relação à Azul). Nenhum RF numerado exige a modalidade, e o documento de referência já a trata como em extinção gradual.
- **Divergência de branch resolvida por este mesmo merge:** toda a Fase 20 (épico #386 e as issues avulsas #392/#393) foi implementada em `epic/386-grupo-a-azul-ultrapassagem-ere`, criada a partir de `staging` entre dois commits diretos do usuário no roadmap — a branch tinha o fechamento da Fase 19/detalhamento da Fase 20, mas não o detalhamento da Fase 21 (feito só em `staging`). Reconciliado via merge de `staging` nesta branch antes do PR fechar — as duas seções de replanejamento acima convivem porque nenhuma invalida a outra.

### Replanejamento de 2026-09-09 (PR #401 mescla a Fase 20; ressalva de sequenciamento da Fase 21 resolvida)

**O que mudou:** o PR #401 (branch `epic/386-grupo-a-azul-ultrapassagem-ere`) mesclou em `staging`, absorvendo também os bloqueios e sugestões da `revisao-codigo` (rastreabilidade RF/RN em comentário, ramificação de janela reativa por sinal, `GroupABillCard` somando as duas demandas da Azul num único stat, observabilidade/desempenho/validação do `DemandAlertScheduler`, ADR-0020). A Fase 20 estava marcada "concluída" no roadmap desde a sessão de implementação (2026-09-07), mas sem PR próprio até agora — este replanejamento só formaliza o fechamento com o artefato real do GitHub, sem mudar o que já estava registrado sobre o conteúdo da fase.

- **Ressalva de sequenciamento da Fase 21 resolvida:** o item "Cálculo binômio ACL" (#398) estava marcado como dependente da forma final de `TariffService.calculateForGroupA` na Fase 20. O PR #401 confirma que a generalização para `demandPosts`/`reactiveWindows` (listas, feita para servir ultrapassagem/ERE antes mesmo da Azul chegar) não exigiu nenhuma mudança de assinatura quando a Azul foi ligada — "zero mudanças em `TariffService`", nas palavras do próprio PR. O item ACL herda a mesma garantia: só precisa substituir `tePerKwh` do catálogo pelo valor do `AclContract`, sem risco de integração residual. Risco do item rebaixado de médio-alto para médio (ver o próprio item, acima).
- **Épico #386 segue *open* no GitHub apesar do PR #401 mesclado:** mesma convenção das fases anteriores (PR mesclado em `staging`, não em `main` — `Closes` só fecha na branch default); fecha sozinho na próxima promoção `staging → main`.
- **Fase 21 ainda não iniciada:** épico #394 e sub-issues #395–#400 existem no GitHub desde 2026-09-07, todas abertas; branch `epic/394-mercado-livre-acl` ainda não criada. Nenhuma implementação começou.

### Replanejamento de 2026-09-15 (fechamento da Fase 21; detalhamento da Fase 22; correção de convenção)

**O que mudou:** o PR #415 (branch `epic/394-mercado-livre-acl`) mesclou em `staging`, fechando os 6 itens do épico #394 (issues #395–#400) mais dois commits de correção na mesma branch — bloqueios/sugestões do laudo de `revisao-codigo` (contrato ACL não cobria o mês de criação, `PUT` aceitava vigência invertida, comentário com rastreabilidade indevida, mais 10 sugestões) e uma regressão de e2e causada por uma dessas correções (query do contrato ACL disparando em todo mount de `PropertyFormDialog`, não só ao abrir o modal). A Fase 22 (Tarifa Branca — Grupo B, detalhada acima) passa a ser a fase atual — última fase da entrega `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (Fases 19–22).

- ~~**Correção de convenção — a premissa "épico só fecha na promoção `staging → main`" estava errada:** registrada como fato nas entradas de 2026-09-07/2026-09-09 ("`Closes` só fecha na branch default"), essa afirmação nunca foi verificada contra o GitHub real. Checado agora: os épicos **#379 (Fase 19), #386 (Fase 20) e #394 (Fase 21) aparecem CLOSED**, todos fechados no momento do merge do respectivo PR em `staging` — o GitHub fecha a issue referenciada por `Closes #N` ao mesclar na branch-base **do próprio PR**, não exige que essa branch seja a default do repositório. Não há mais nenhuma dependência de promoção `staging → main` para o estado dos épicos — a partir de agora, uma fase concluída (PR mesclado em `staging`, `Closes` no corpo) já fecha o épico e as sub-issues no GitHub, sem passo adicional.**~~ **Esta conclusão estava errada — corrigida em "Replanejamento de 2026-09-17" no fim do documento.** O épico #416 (Fase 22) permaneceu `OPEN` apesar do mesmo padrão (`Closes #416`, merge em `staging`); a timeline do GitHub mostrou que #394 foi fechado por um evento **manual** (ator `viniciussartini`, sem `commit_id`), não por automação — o `Closes #N` só fecha automaticamente na branch **default** do repositório, comportamento padrão do GitHub que nunca tinha sido checado a esse nível de detalhe. Fechar o épico à mão depois do merge é, e sempre foi, um passo manual.
- **Decisão de modelagem tomada com o usuário (2026-09-15):** RN28 ("Branca vedada a B4, baixa renda e quem recebe outros descontos") não tinha como ser cumprida — nenhum desses três conceitos existe no schema hoje. Perguntado diretamente, o usuário escolheu modelar agora (não adiar): um campo booleano genérico de desconto em `Property` (cobre baixa renda + "outros descontos" da RN28) mais a exclusão de B4 do `BillingClass` por ausência de caso de uso real (iluminação pública faturada à prefeitura, fora do público-alvo do produto) — sem taxonomia completa de subclasses (BPC, indígena, quilombola, rural 10–73% do documento de referência), proporcional ao que a RN pede. Registrado no item "Modelo de dados" da Fase 22, sem ADR (decisão de modelagem pontual, não estrutural).
- **Achado que evita reincidência da conflação da ADR-0019:** o catálogo de tarifa por posto do Grupo B (Branca) não reaproveita `TariffEnergyRate` — essa tabela é indexada por `TariffSubgroup`, dimensão que a própria ADR-0019 já isolou como exclusiva do Grupo A. Um catálogo novo, dedicado ao Grupo B, evita reabrir a mesma mistura de conceitos que aquela ADR corrigiu.
- **Item novo antes dos demais — extensão da classificação de posto:** diferente das Fases 20/21 (que ligaram infraestrutura já pronta), a Fase 22 precisa de uma peça de fundação genuinamente nova — o valor `INTERMEDIATE` de `TariffPost` e a janela de 1h antes/depois da ponta, hoje inexistente em `classifyPost` e nas duas queries SQL equivalentes. Entra primeiro por ser pré-requisito de todo o resto e por tocar código compartilhado com o Grupo A (que precisa continuar sem produzir `INTERMEDIATE`, provado por teste de regressão).
- **Lacuna de oráculo, ao contrário da Fase 21:** o documento de referência traz o Exemplo 3 (450 kWh, R$ 359,55, com bandeira) e o contraexemplo de quando a Branca sai mais cara (100 kWh ponta + 350 fora → R$ 277,50) — os itens de cálculo e comparação desta fase têm número externo para conferir contra nos dois sentidos, diferente do ACL (Fase 21), que não tinha nenhum.

### Replanejamento de 2026-09-17 (fechamento da Fase 22; correção da convenção de fechamento de épico)

**O que mudou:** o PR #422 (branch `epic/416-tarifa-branca-grupo-b`) mesclou em `staging` em 2026-09-17T00:33:33Z, fechando os 5 itens do épico #416 (issues #417–#421: janela Intermediária, modelo de dados da modalidade Branca/catálogo por posto/elegibilidade, cálculo por posto com piso pela Convencional, comparação Convencional×Branca, UI) mais um commit de correção na mesma branch — bloqueios/sugestões da `revisao-codigo`: N+1 no caminho anual da Branca, extração da tabela de rotas, correção de RF36/RF49 (o texto anterior mencionava "alerta" onde não há disparo proativo — RF36 já corrigido no próprio `02`) e correção da classificação LGPD no checklist do PR (o campo `groupBModality`/`receivesBillingDiscount` é dado pessoal comum, não "não aplicável" como o PR afirmava originalmente). `02-requisitos.md` foi atualizado no mesmo commit da feature (RF36, RF49, RN27, RN28, RN40, RN41), sem pendência para esta sessão de fechamento. **Fecha a entrega `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (Fases 19–22)** — milestone a fechar no GitHub. A Fase 23 (Shell v2, App v2) passa a ser a fase atual, ainda em nível de objetivo — detalhamento completo fica para uma sessão dedicada de planejamento, por decisão do usuário (não faz parte deste fechamento).

- **Correção de convenção — épico não fecha sozinho ao mesclar em `staging`:** a entrada de 2026-09-15 (acima, riscada) concluiu que `Closes #N` fecha o épico automaticamente ao mesclar em qualquer branch-base, inclusive não-default, com base em #379/#386/#394 aparecerem `CLOSED`. O épico **#416 permaneceu `OPEN`** após o merge do PR #422 com `Closes #416` no corpo — mesmo padrão exato dos três anteriores. Investigada a timeline do GitHub (`gh api repos/.../issues/394/timeline`): o evento `closed` de #394 tem `commit_id: null` e ator `viniciussartini` — fechamento **manual**, não automático. O comportamento real e padrão do GitHub é: closing keywords (`Closes #N`) só disparam fechamento automático quando o PR é mesclado na branch **default** do repositório (`main`, não `staging`). A leitura de 15/09 nunca tinha sido checada nesse nível — presumiu automação a partir de uma coincidência (o usuário fechava o épico manualmente, na prática, logo após cada merge). #416 foi fechado manualmente nesta sessão (`gh issue close 416`, a pedido do usuário). **Convenção corrigida, valendo a partir de agora:** ao concluir uma fase com épico, fechar o épico manualmente após o merge do PR em `staging` — não presumir que `Closes #N` resolve sozinho fora da branch default.

### Replanejamento de 2026-09-19 (detalhamento da Fase 23)

**O que mudou:** a Fase 23 (Shell v2), que estava em nível de objetivo desde 2026-09-06, foi detalhada em 3 itens verticais — Navegação v2 (P0·S), Configurações: casca + Cadastro (P0·M) e Cadastro: estrutura hierárquica com editar/excluir (P0·L, backend S + frontend M). Ao cruzar o texto da fase com o handoff `Home v2` e o código atual, seis pontos do plano de 2026-09-06 não se sustentavam e foram corrigidos (as três primeiras por decisão do usuário nesta sessão):

- **Conta:** o roadmap e o `02` (FNC008) previam "Configurações → Conta" juntando Perfil e Segurança. O `Home v2` mantém as duas como telas próprias (menu do usuário: Perfil · Segurança · Configurações) e a Configurações tem 4 sub-páginas — Cadastro, Relatórios, Metas e Cálculos e tarifas. Seguido o design (regra de autoridade do `10`): `/perfil` e `/seguranca` ficam onde estão, sem migração, e as sessões ativas da Fase 30 vivem dentro de Segurança. FNC008 corrigido no `02`.
- **Esqueletos:** as rotas-esqueleto de Histórico, Relatórios e Metas foram descartadas. Cada item de navegação entra junto com o conteúdo (Histórico na Fase 26, sub-páginas de Configurações nas Fases 27/28) — um item "em breve" num ambiente de demo público é beco sem saída, e o `PlaceholderPage` só serviria a isso.
- **Simulações:** o item não existe na navegação do `Home v2`. Removido da sidebar, com a rota `/simulacao` e a `SimulationPage` apagadas; segue listado em "RFs/telas adiados do MVP".
- **Medidor no Cadastro:** RF46 listava "Medidor" entre o que o Cadastro gerencia. No design o medidor é cadastrado nas páginas de detalhe da Análise (botão "Cadastrar medidor"); o Cadastro tem só Propriedade, Área e Dispositivo. Removido do texto do RF46.
- **Componente compartilhado:** o roadmap dizia que Análise e Cadastro compartilhavam um componente de hierarquia navegável. No design os dois têm visual e função distintos (Análise: seleção com busca; Cadastro: expansível com editar/excluir). O que se compartilha de fato é o **endpoint de árvore e o hook de dados** (item 3). A UI da árvore de Análise e a flag "tem medidor" ficam na Fase 24.
- **Relatórios:** a página atual de `/relatorios` (consulta de consumo por granularidade) **não** é esvaziada por um esqueleto — segue funcionando até a Fase 27, que decide o destino dela.
- **"Cálculos e tarifas":** o design traz essa 4ª sub-página (visível só para Grupo A) — é o RF45, ainda sem fase. Fora do escopo da Fase 23, sem entrar em `SETTINGS_NAV_ITEMS`.

- **Decisões de sequenciamento assumidas, registradas para o usuário contestar:** (a) `/propriedades` mantém a URL — a Fase 24 reconstrói a tela e decide o renome; (b) os pontos de entrada de criar/editar/excluir dentro de `/propriedades` (menus e botões dos cards e das páginas de detalhe) ficam até a Fase 24, que reescreve essas páginas de qualquer forma — durante a Fase 23 o cadastro tem duas entradas, e o "concentrar" do RF46 só fecha na 24 (critério de aceite dela); (c) a sub-nav de Configurações nasce com uma única entrada, mantendo o layout do design para as Fases 27/28 apenas acrescentarem itens.
- **Ordem interna 1 → 2 → 3:** a navegação destrava as demais e tem o menor risco; o Item 3 fica por último por ser o único com backend, e o Cadastro já entrega valor ao fim do Item 2 (criar).
- **Sem estimativa de calendário e sem bloqueio do `07`:** nenhuma das decisões em aberto afeta esta fase.

### Replanejamento de 2026-09-20 (fechamento da Fase 23)

**O que mudou:** o PR #427 (branch `epic/423-shell-v2-navegacao`) mesclou em `staging` em 2026-09-19T19:20:27Z, fechando os 3 itens do épico #423 (issues #424–#426: navegação v2; Configurações: casca + Cadastro; Cadastro com estrutura hierárquica, editar e excluir) mais dois commits de remediação na mesma branch, vindos do laudo de `revisao-codigo` — um `fix` (5 achados de comportamento) e um `refactor` (legibilidade do alternar da árvore). O épico #423 foi fechado à mão 30 segundos após o merge, conforme a convenção de 2026-09-17. `02-requisitos.md` foi atualizado no próprio PR (RF46 e FNC008 → `[implementado]`), sem pendência para esta sessão. A milestone `App v2 — navegação, histórico, relatórios e metas` **não fecha aqui**: fecha na Fase 30, e hoje não tem nenhuma issue aberta. A Fase 24 (Análise — consumo e custos) passa a ser a fase atual, ainda em nível de objetivo — detalhá-la fica para uma sessão dedicada, mesmo precedente do fechamento da Fase 22.

- **Diferença em relação ao plano de 2026-09-19 — seletores de pai:** o item "Configurações: casca + Cadastro" previa que os modais de Área e Dispositivo buscassem as áreas com uma consulta por propriedade, com teto de 31 itens, e que o endpoint de árvore "pudesse substituir" essa busca depois. A revisão apontou duas falhas: até 31 requisições em paralelo ao abrir o modal, e seletores cortados em 31 sem aviso enquanto a árvore da mesma tela mostrava até 100. Entregue: `RegistrationPage` usa `usePropertyTree()` como fonte única (cards, modais e lista), `useAreasByProperties` foi removido, e o serviço da árvore só lê áreas e dispositivos das propriedades que entraram no teto (`findAllByUserInProperties`, com o filtro de dono na consulta). O texto do item foi corrigido acima.
- **Falhar fechado no modal de Área:** sem propriedades, o `AreaCreateDialog` oferecia o formulário com `propertyId` vazio (o envio montaria `POST /properties//areas`). Agora explica e não oferece o formulário, como o de Dispositivo já fazia.
- **Divergências deliberadas do protótipo (registradas no PR):** propriedade ou área sem filhos não mostra botão de expandir (o protótipo exibe um botão que não faz nada); o ícone dos cards usa 46 px em vez dos 44 px do design, o token mais próximo da escala.
- **RF46 segue parcial até a Fase 24, como planejado:** o Cadastro concentra criar, editar e excluir, mas os pontos de entrada equivalentes dentro de `/propriedades` só saem quando a Fase 24 reconstruir essas páginas (critério de aceite dela, já registrado).

**PR #438 — backlog de correções, fora da estrutura de fases (mesclado em `staging` em 2026-09-20T21:32:33Z):** trata as issues #428–#433 e #437 (a #437 nasceu na própria sessão, do E2E de exclusão de área da árvore de Cadastro) — todas abertas a partir das instabilidades e dos defeitos observados durante a revisão do PR #427, exceto a #315 (fator de escala Modbus/Profinet), que segue em aberto de propósito. Mesmo tratamento dos PRs #358/#361: correção pedida diretamente, sem item de roadmap. O que a Fase 24 herda dele:

- **Toasts no canto inferior direito:** o `Toaster` saiu de `top-right` para `bottom-right`, porque a pilha de toasts cobria os menus que abrem do canto superior direito (usuário, sino, ⋯ das páginas). Risco aceito e registrado: os toasts embaixo podem cobrir controles do canto inferior direito, o rodapé de modal em viewport abaixo de ~1280 px e o CTA de formulário no mobile. **Ao reconstruir as páginas de Análise, conferir que o botão "Gerar análise" e qualquer paginação do canto inferior direito continuam alcançáveis com toasts na tela**; se incomodar, `offset`/`mobileOffset` no `Toaster` resolve sem mexer no layout.
- **Paginação com ordem total:** as 11 listagens paginadas ordenadas por coluna não única (audit log e mais 10) ganharam desempate por `id`. Listagem paginada nova, como as que a Análise e o Histórico possam trazer, precisa do mesmo desempate.
- **E2E em painéis recolhíveis:** o helper `expandAndSettle` (`frontend/tests/e2e/support/collapse.ts`) espera a transição terminar antes de clicar dentro de uma linha expandida; teste novo que clique dentro de painel com animação deve usá-lo em vez de espera fixa.
- **Índice `(createdAt, id)` do audit log avaliado e não adicionado**, com script de medição versionado em `backend/prisma/benchmarks/`. Os gatilhos para reavaliar (dezenas de milhões de linhas, exportação ou paginação profunda, latência observada) estão no CHANGELOG.

**Pendências que dependem de você (fora do roadmap):** (a) a milestone `Tarifação Grupo A, Mercado Livre e Tarifa Branca` (Fases 19–22) continua *open* no GitHub, com 0 issues abertas e 30 fechadas — o fechamento dela estava registrado como pendente desde 2026-09-17; (b) `origin/staging` está 19 commits à frente de `origin/main` (o mais antigo é de 2026-09-06), então o que veio depois — as Fases 19–23 e o PR #438 — ainda não foi promovido a produção.

### Replanejamento de 2026-09-20 (detalhamento da Fase 24)

**O que mudou:** a Fase 24 (Análise — consumo e custos), em nível de objetivo desde 2026-09-06, foi detalhada em 3 itens verticais — árvore de seleção + detalhe da Propriedade (P0·L, backend S + frontend L), detalhe da Área (P0·M) e detalhe do Dispositivo (P0·S). Ao cruzar o texto da fase e o `02` com o handoff `Home v2` e o código atual, cinco pontos do plano anterior não se sustentavam; os três primeiros foram decididos com o usuário nesta sessão, os outros dois assumidos e apresentados para contestação (aprovados sem mudança):

- **Área de análise configurável → Fase 25 (decidido):** o texto anterior colocava janela/dia/hora/agregação/grandeza/"Gerar análise" na Fase 24 (RF38 parcial). No design ela existe **só na aba Grandezas Elétricas**, que depende de RF37 e nasce na Fase 25. A Fase 24 entrega apenas "Consumo e Custos", sem seletor de abas (nada de aba "em breve" num ambiente público). RF38 e FNC005 itens 4–6 mudaram de fase no `02`.
- **"Editar" permanece em Análise (decidido):** o critério de 2026-09-19 mandava remover todo criar/editar/excluir de `/propriedades`. O design mantém "Editar", "Editar área" e "Editar dispositivo" nas páginas de detalhe e não tem "Nova …" nem "Excluir". Seguido o design (regra de autoridade do `10`): sai criar e excluir; editar fica nos dois lugares. RF46 ajustado no `02`.
- **Fases 19–22 sem lugar no design (decidido):** o histórico de consumo por granularidade, a fatura Grupo A/Branca e os botões de comparação ACR×ACL e Convencional×Branca não aparecem no `Home v2` em Análise. Preservados sob os blocos do design, com os componentes atuais e sem layout novo, para não regredir funcionalidade já entregue. Divergência deliberada; a Fase 27 (Relatórios) reavalia o destino do histórico.
- **Sem flag "tem medidor" na árvore (assumido):** a herança de 2026-09-19 previa estender o endpoint da árvore com essa flag para restringir as comparações. O `GET /api/consumption/summary` já omite quem não tem medidor, então a flag só serviria a um recurso que o design não pede (a árvore do protótipo não esconde itens sem medidor). Em compensação, o resumo tinha um defeito para este uso: omitia o item inteiro, kWh incluído, quando o custo não era calculável — área/dispositivo de propriedade Grupo A ou Tarifa Branca ficariam fora da comparação. `costBrl` passa a ser opcional.
- **Dados reais no lugar dos fictícios do protótipo (assumido):** "Custo projetado" (kWh × 0,638) vira "Custo do mês" acumulado, onde calculável; a comparação de dispositivos usa o consumo medido de cada um, não a divisão pela potência nominal; o gráfico segue minuto a minuto lendo o banco a cada 30 s (o protótipo mostra "últimos 60 s" num nível e "última hora" em outro). O consumo de uma área ou propriedade é o do medidor do próprio nível — não existe soma hierárquica no backend.
- **URL mantida:** `/propriedades` não é renomeada (a Fase 23 deixou a decisão para esta fase). Evita quebrar links do Painel e das notificações e os e2e; o rótulo "Análise" já está na sidebar.
- **Fora do roadmap, sem bloqueio do `07`:** nenhuma decisão em aberto afeta a fase. As heranças do PR #438 (toasts embaixo, desempate por `id`, `expandAndSettle`) viraram regras da fase.

### Replanejamento de 2026-09-23 (fechamento da Fase 24)

**O que mudou:** o PR #443 (branch `epic/439-analise-consumo-e-custos`) mesclou em `staging` em 2026-09-23T22:39:52Z, fechando os 3 itens do épico #439 (issues #440–#442: árvore de seleção + detalhe da Propriedade, detalhe da Área, detalhe do Dispositivo) mais dois commits de correção na mesma branch. O primeiro trata o laudo da `revisao-codigo` sobre o PR (1 bloqueio + 5 sugestões, todas corrigidas como `fix` por pedido explícito do usuário — "faça a opção b com as skills adequadas"): cor de gráfico por hex em vez de token (`--color-chart-amber`/`--color-chart-blue`, os mesmos criados nesta fase para o contraste 3:1 de gráfico); "agora" congelado no KPI "Consumo hoje" atravessando a virada da meia-noite com a página aberta; comparação de áreas/dispositivos cortando acima de 31 itens sem aviso; linhas sem custo calculável somem ao trocar para R$ sem explicação; KPIs sem estado de carregamento distinto de "sem leitura"; número mágico (`max-h-[calc(100vh-268px)]`) na altura da árvore. O segundo commit corrige um teste de CI não relacionado às correções acima — `RealtimeChartCard.test.tsx` montava o `bucketStart` do mock com `new Date()` real e falhava de forma intermitente perto da virada da hora em São Paulo (o balde caía fora da janela densa `startOfSaoPauloPeriod`); corrigido travando o relógio do teste (`vi.useFakeTimers({ toFake: ["Date"] })`). O épico #439 foi fechado à mão 24 segundos após o merge, conforme a convenção de 2026-09-17. `02-requisitos.md` foi atualizado nos próprios commits de feature (RF46 → `[implementado]`, FNC005 → `[parcial — itens 1–3 implementados]`, RF38 → `[planejado — Fase 25]`), sem pendência para esta sessão. A milestone `App v2 — navegação, histórico, relatórios e metas` **não fecha aqui**: fecha na Fase 30, e hoje não tem nenhuma issue aberta (10 fechadas).

- **Teto de comparação resolvido com o `total` do endpoint, não com um número maior:** a sugestão 2 do laudo poderia ter virado "sobe o `pageSize` de 31 para algo maior" — em vez disso, `AreaComparison`/`DeviceComparison` passaram a avisar quantos itens ficaram de fora ("Comparando N de M...") usando o `total` que `areaService.list`/`deviceService.list` já devolviam. Nenhuma mudança de teto de listagem.
- **Sem achado estrutural na revisão:** diferente da Fase 22 (N+1) e da Fase 23 (seletores de pai, teto do endpoint), o laudo do PR #443 não bloqueou nada de arquitetura — o único bloqueio foi um hex hardcoded onde já existia token. As 5 sugestões eram todas de comportamento observável, não de estilo, daí a correção como `fix` e não `refactor`.
- **Sem replanejamento das próximas fases neste fechamento:** este fechamento cobre só a Fase 24. No momento em que o PR #443 mesclou, a Fase 25 (Telemetria ampliada) seguia bloqueada pela decisão em aberto do `07` ("grandezas medidas × calculadas pelo medidor") — **resolvida horas depois, ainda na mesma sessão**, quando o usuário trouxe o pedido de detalhar a Fase 25 e forneceu o datasheet real do medidor-alvo; ver "Replanejamento de 2026-09-23 (detalhamento da Fase 25)", logo abaixo.

**Pendências que dependem de você (fora do roadmap):** `origin/staging` segue à frente de `origin/main` (22 commits agora, incluindo a Fase 24 inteira) — o que veio desde a Fase 19 ainda não foi promovido a produção.

### Replanejamento de 2026-09-23 (detalhamento da Fase 25)

**O que mudou:** a Fase 25 (Telemetria ampliada) foi detalhada de objetivo para 5 itens completos, na mesma sessão em que a Fase 24 fechou. O bloqueio do `07` que a segurava desde 2026-09-06 ("grandezas medidas × calculadas pelo medidor") foi resolvido: o usuário forneceu primeiro a classe geral de medidor-alvo e, ao ser questionado sobre a referência concreta, o datasheet real (tabela de especificações técnicas e tabela de grandezas medidas) do medidor cotado para testes físicos futuros — CCK 7200D. **ADR-0022** registra a decisão, com uma investigação de código (schema, pipeline de ingestão, os 8 adaptadores de protocolo, endpoints de leitura, `iot-simulator` e frontend) feita antes do fatiamento, em vez de reaproveitar cegamente o parágrafo-objetivo de 2026-09-06.

- **ADR-0022 passou por duas versões na mesma sessão:** a primeira, com a premissa geral de "medidor mede tudo, nada é calculado" (sem conseguir ler o datasheet do CCK 7200D, publicado como imagem). A segunda, depois que o usuário colou o texto das duas tabelas do datasheet, corrigiu a decisão: **desequilíbrio de tensão** não é medido pelo CCK 7200D (sem registrador na tabela), mas é **calculado** no pipeline a partir das três tensões de fase medidas (fórmula fechada, mesma do protótipo de design) — não é o "campo derivado como se fosse medido" que a decisão original do `07` queria evitar, porque é rotulado como calculado, não como leitura direta. **Corrente de neutro** também não é medida, mas — ao contrário do desequilíbrio — não há fórmula fechada para derivá-la do que o medidor expõe (exigiria ângulo de fase entre as correntes, não disponível); fica permanentemente "-" via RN34. A ADR final é mais precisa que a premissa inicial, e o roadmap reflete a versão final.
- **Achado que reduz o escopo do item 1 de "8 adaptadores" para 3:** a investigação encontrou que MQTT, RS-232 e RS-485 repassam qualquer payload/linha livre sem parsing estruturado (adaptador agnóstico ao shape) — estender esses três é mudança no tipo/validação do `IoTDataProcessor`, não nos adaptadores em si. Os outros 4 protocolos de polling (Modbus TCP/RTU, EtherNet/IP, PROFINET) exigiriam endereços novos configuráveis por fase em cada um — descartado desta fase por não ter como testar de ponta a ponta: o `iot-simulator` só fala MQTT (mesma lacuna já registrada em FNC009/RF47, e a issue #315 sobre fator de escala Modbus/Profinet segue genuinamente em aberto desde a Fase 18). Escrever código não-testável nesses 4 adaptadores seria dívida silenciosa, não entrega.
- **Achado que muda o parágrafo-objetivo original:** o texto de 2026-09-06 presumia que "a lista de grandezas cresce conforme a decisão do `07`" e que o mínimo/máximo do bucket seria simulado (±1,2% da média, como no protótipo). A investigação confirmou que dá para calcular mínimo/máximo **reais** a partir das linhas de `MeterReading` por minuto já persistidas dentro de cada bucket maior (SQL `MIN()`/`MAX()`), sem inventar variação sintética — só no caso degenerado de bucket de 1 minuto é que mín=média=máx, porque não há sub-minuto persistido (isso é verdade, não aproximação).
- **Item 1 fatiado em 5 itens, não 1 (a fase é P0/XL naturalmente)**, seguindo o mesmo raciocínio de "cria-se o primitivo quando um segundo consumidor real pedir" já usado nas Fases 1 e 19: schema/pipeline (fundação, mesma classe de risco da Fase 19) → simulador (valida a fundação ponta a ponta) → endpoint de série (só depende do schema, pode rodar em paralelo ao simulador) → cards em tempo real (consome SSE já estendido pelo item 1, sem endpoint novo) → área de análise configurável (depende do endpoint e da aba). A separação entre "cards em tempo real" e "área de análise" (itens 4 e 5) veio de uma leitura literal do protótipo: os cards são "segundo a segundo" (stream SSE bruto), a área de análise é histórico agregado (endpoint novo) — são duas fontes de dado diferentes, não uma mesma tela dividida arbitrariamente.
- **`02-requisitos.md` atualizado nesta sessão** (RN34 e FNC010), refletindo o ADR-0022 final — não há mudança de RF/FNC além do texto explicativo entre parênteses.

### Replanejamento de 2026-09-27 (fechamento da Fase 25)

**O que mudou:** os 5 itens da Fase 25 (issues #447–#451) foram implementados em sequência via `nova-feature`, cada um com sua própria entrada de CHANGELOG (`feat: ... item N/5`), na mesma branch `epic/446-telemetria-grandezas-por-fase`. O PR #457 (`epic/446-...` → `staging`) mesclou em `staging` em 2026-09-27T20:31:01Z como um único commit squashed (`e5f16b9`, 60 arquivos, +4900/-170) — a `revisao-codigo` rodou sobre o PR antes do merge e devolveu **3 bloqueios + 11 sugestões**; por decisão explícita do usuário ("bloqueios + sugestões"), as 14 foram corrigidas integralmente antes de mesclar, absorvidas no mesmo commit squashed (não sobra um commit de `fix` separado no histórico, diferente das Fases 20–24). O épico #446 foi fechado à mão ~1 minuto após o merge (20:32:03), conforme a convenção de 2026-09-17. A milestone `App v2 — navegação, histórico, relatórios e metas` **não fecha aqui**: fecha na Fase 30.

- **O bloqueio mais sério do laudo era de segurança, não de estilo:** `IoTDataProcessor.process` construía os campos elétricos opcionais com `...optionalRaw` — um rest-spread do payload inteiro do dispositivo menos 4 chaves conhecidas —, o que deixava qualquer payload malicioso ou defeituoso injetar chaves arbitrárias (`meterId`, `energyKwh`, `deltaSeconds`, ou qualquer nome) que eram persistidas na amostra e retransmitidas no SSE. Corrigido com uma função de extração de lista fechada (`extractOptionalFields`), que só copia campos numéricos conhecidos de `OPTIONAL_ELECTRICAL_FIELD_MAP`. Os outros dois bloqueios eram de correção de cálculo (média ponderada por Δt de cada campo opcional dividida pelo Δt total do balde, não pelo Δt das amostras que de fato trouxeram aquele campo — RN34 mascarava o sintoma, porque o resultado errado ainda não virava zero) e de qualidade mecânica (`any[]` com `eslint-disable` num tipo de gráfico, quando a tipagem estrita já existia mais abaixo no componente).
- **Direção de dependência corrigida como uma das 11 sugestões:** `OPTIONAL_ELECTRICAL_FIELD_MAP` (o mapa das 22 colunas opcionais) vivia em `iot/iot-worker/MinuteBuffer.ts` e era importado de volta pelo módulo `meter` — invertido, já que o mapa é contrato de persistência do `meter_readings`, não estado interno do worker. Movido para `meter/meter-reading-optional-fields.ts`; o worker agora importa do módulo de domínio, não o contrário.
- **Achado sem correção de código, só de registro:** o laudo notou que a convenção de sinal de `reactivePowerVar` (positivo = indutivo, negativo = capacitivo) é a convenção padrão de teoria de potência CA, mas não há como confirmá-la contra o datasheet real do CCK 7200D dentro desta sessão — a mudança implementada (aceitar o campo em toda a faixa assinada, em vez de só ≥0) é estritamente mais permissiva que antes e não quebra nada; fica como confirmação pendente, não bloqueio.
- **`02-requisitos.md` atualizado nesta sessão de fechamento, não nos commits de feature** (diferente da Fase 24): RF37, RF38, RN34, FNC005 e FNC010 → `[implementado]`. É uma lacuna do ciclo `nova-feature` desta fase (não atualizou o `02` a cada item, ao contrário do hábito das fases anteriores) — vale reforçar isso na próxima vez que a skill rodar.
- **Sem replanejamento da Fase 26 nesta sessão:** o pedido foi só fechar a Fase 25; a Fase 26 (Histórico e comparações) segue em nível de objetivo, sem bloqueio conhecido do `07` — pronta para ser detalhada quando solicitado.

**Pendências que dependem de você (fora do roadmap):** `origin/staging` segue à frente de `origin/main` (o que veio desde a Fase 19, agora incluindo a Fase 25 inteira, ainda não foi promovido a produção); confirmar a convenção de sinal de `reactivePowerVar` contra o datasheet do CCK 7200D quando for prático (não bloqueia nada hoje).

### Replanejamento de 2026-09-27 (detalhamento da Fase 26)

**O que mudou:** a Fase 26 (Histórico e comparações) foi detalhada de objetivo para 4 itens completos, na mesma sessão em que a Fase 25 fechou. Nenhuma decisão do `07` bloqueava esta fase; a investigação de código (endpoint de série da Fase 25, navegação, padrão de comparação existente em `AclComparisonPage`/`BrancaComparisonPage`, `AnalysisTree`, gráfico `SeriesLineChart`, validação de intervalo de datas) precedeu o fatiamento, mesmo padrão já usado na Fase 25.

- **Duas decisões de escopo levadas ao usuário antes de fatiar, não assumidas:** RF39/FNC006 descrevem "dois períodos arbitrários" sem detalhar o que acontece quando A e B têm durações diferentes, nem qual granularidade de bucket usar num período que pode cobrir semanas ou meses — nenhum precedente no design (`Home v2`) resolve isso. Perguntado e confirmado: (1) A e B devem ter a **mesma duração** (validado em schema, mais simples que alinhar por posição com eixo X ambíguo); (2) granularidade **automática por duração** (hora se ≤1 dia, dia caso contrário), em vez de escolha manual do usuário — evita a necessidade de uma trava de nº máximo de pontos que a escolha manual exigiria.
- **Achado que definiu o item 1 como endpoint novo, não extensão do endpoint de série:** `GET /api/meter-readings/series` (Fase 25) só aceita `window=dia|hora` — uma data (`day`) mais, no máximo, uma hora —, sem `from`/`to` livres. Não é extensível para dois períodos multi-dia sem virar uma variante de shape completamente diferente; o endpoint irmão `GET /api/meter-readings` aceita `from`/`to` livres mas devolve série bruta minuto/hora, sem os buckets de mín/média/máx que RF39 precisa. Dado o pouco reaproveitamento de schema possível, o item 1 é uma rota nova que reaproveita só a camada de agregação (`MeterReadingRepository`) da Fase 25, não a rota em si.
- **Padrão de "diferenças" emprestado das comparações tarifárias, com uma ressalva registrada:** `AclComparisonPage`/`BrancaComparisonPage` já resolvem "veredito com diferença colorida por tom" (`VerdictCard` + `comparisonTone.ts`), mas a tolerância de "diferença desprezível" delas é absoluta em centavos (R$) — RF39 compara grandezas físicas de unidades diferentes (V, A, kW, Hz, %), então o item 4 troca a tolerância absoluta por uma relativa (ex. 1%), decisão nova sem precedente direto, marcada como risco a validar na implementação.
- **Sem mudança em `02-requisitos.md`:** RF39 e FNC006 já estavam corretamente marcados `[planejado — Fase 26]`; nenhuma redação precisou de correção nesta sessão.

**Sem replanejamento das fases seguintes:** o pedido cobriu só a Fase 26; Fases 27–31 seguem em nível de objetivo, sem novo achado.

### Replanejamento de 2026-09-28 (fechamento da Fase 26)

**O que mudou:** os 4 itens da Fase 26 (issues #459–#462) foram implementados em sequência via `nova-feature`, cada um com sua entrada de CHANGELOG, na branch `epic/458-historico-e-comparacoes`. O PR #463 (→ `staging`) mesclou em 2026-09-28T22:58:29Z como um único commit squashed (`e7afe5d`). A `revisao-codigo` rodou sobre o PR antes do merge e devolveu **1 bloqueio + 9 sugestões**, todos corrigidos por decisão do usuário ("bloqueio + sugestões"); depois o job `e2e` do CI falhou e teve correção própria (abaixo). O épico #458 foi fechado à mão ~4 minutos após o merge (23:02:12Z). A milestone `App v2 — navegação, histórico, relatórios e metas` **não fecha aqui**: fecha na Fase 30.

- **Divergências do plano, todas decididas com o usuário durante a implementação (não assumidas):** (1) o seletor de alvo é um `<select>` agrupado por propriedade/área/dispositivo, não o `AnalysisTree` que o item 2 previa; (2) as grandezas são as 9 elétricas da Fase 25 (o protótipo tinha 5); (3) as duas séries são **linhas sobrepostas**, não barras; (4) a mesma duração de A e B, prevista no plano, foi mantida e virou regra do schema e do formulário.
- **Decisão sem consulta, registrada no CHANGELOG e no PR:** o item 4 previa reaproveitar `VerdictCard` e `resolveDiffToneClass`, ambos específicos de R$ (verde = economia). Virou componente próprio, com a cor do design (alta = vermelho, queda = verde) e tolerância **relativa** de 1% (`resolvePeriodVariationToneClass`). **Ressalva de produto em aberto:** a cor indica a direção da variação, não um juízo de valor — fator de potência subindo aparece em vermelho, e THD subindo também. Se confundir, o caminho é neutralizar a cor ou torná-la dependente da grandeza.
- **Baldes relativos ao início de cada período, não a fronteiras de calendário:** garante a mesma contagem de baldes em A e B, então o gráfico alinha por posição. O plano falava em "posição de balde" sem fixar isso; a implementação escolheu e testou.
- **O achado mais sério do laudo era de cálculo:** o percentual da variação dividia pela média de A **com sinal**; com potência reativa capacitiva (A = −200 var, B = −100 var) a diferença absoluta dava +100 e o percentual −50%, e a tela mostrava "B abaixo de A" em verde ao lado de "+100 var". Corrigido dividindo pelo módulo. As sugestões incluíram teste do cast `::timestamp` com a sessão do banco fixada em `America/Sao_Paulo` (o Postgres do CI roda em UTC e não pegaria a regressão), fronteira do teto de 92 dias, cada `refine` de período invertido exercitado isoladamente, `0,0%` sem sinal, 404 com mensagem própria e `aria-invalid`/`aria-describedby` nos campos de data. O laudo supôs que voltar para `::timestamptz` passaria verde no CI; a mutação mostrou que só a forma com `AT TIME ZONE 'UTC'` (o bug original, que deslocava os baldes em +3h) é regressão.
- **Falha de e2e no CI, fora do que o vitest cobre:** o teste da sidebar partia de `/dashboard`, cujas chamadas o spec não mockava; no CI elas vazam para o backend, o 401 devolve ao login e o link some no meio do clique (Chromium e Firefox). Passou a partir de `/sobre`. A falha não foi reproduzida localmente antes da correção; a confirmação foi o run seguinte do CI.
- **`02-requisitos.md` já saiu atualizado com a implementação** (RF39 e FNC006 → `[implementado]`, com as restrições reais: dias inteiros, mesma duração, até 92 dias, 9 grandezas elétricas) — a lacuna da Fase 25 não se repetiu.
- **Sem replanejamento das fases seguintes:** Fases 27–31 seguem em nível de objetivo, sem novo achado; a Fase 27 (Relatórios) está pronta para ser detalhada quando solicitado.

**Pendências que dependem de você (fora do roadmap):** `/design-sync` para o Claude Design conhecer `PeriodComparisonForm`, `PeriodComparisonChart` e `PeriodComparisonDifferences` (a memória do projeto registra que o `/design-sync` real é pesado; avalie se compensa); contraste visual nos dois temas; desempenho das quatro consultas em paralelo com 92 dias; fuso da sessão do Postgres de produção; `origin/staging` segue à frente de `origin/main`.

### Replanejamento de 2026-09-28 (detalhamento da Fase 27)

**O que mudou:** a Fase 27 (Relatórios) foi detalhada de objetivo para 5 itens completos, na mesma sessão em que a Fase 26 fechou. Nenhuma decisão do `07` bloqueava a fase, mas três escolhas condicionavam o modelo e foram levadas ao usuário antes de fatiar.

- **Armazenamento do arquivo (ADR-0023):** bytes no PostgreSQL. O disco do Render (staging) é efêmero, então volume local perderia o histórico; regerar no download violaria RN35.
- **Envio agendado (ADR-0024):** anexo. Link autenticado inviabiliza destinatário terceiro. O custo (dado pessoal indo para caixa de terceiros) está coberto pela ADR-0014 enquanto os ambientes forem só demonstração; ROPA e aviso de privacidade entram no item 4.
- **Periodicidade:** as 6 do RF41, não as 3 do design (Mensal/Semanal/Trimestral). Divergência deliberada a favor do requisito; `02-requisitos.md` não muda.
- **Destino de `/relatorios`:** a consulta de consumo por granularidade é absorvida pela nova tela; o histórico de consumo segue acessível em Análise.
- **Sem mudança em `02-requisitos.md`** nesta sessão: RF40, RF41, RN35, RN36, FNC007 e FNC008 já estavam corretos como `[planejado — Fase 27]`.

**Sem replanejamento das fases seguintes:** Fases 28–31 seguem em nível de objetivo.

**Pendências que dependem de você (fora do roadmap):** validar com a `auditoria-conformidade` o fluxo de destinatários de terceiros antes de qualquer abertura de cadastro real (ADR-0014); `/design-sync` para o Claude Design conhecer os componentes novos, se compensar.

### Replanejamento de 2026-09-28 (implementação do item 1)

**O que mudou:** a implementação do item 1 (modelo, geração e emissão sob demanda) começou na branch `epic/464-relatorios` e cortou o escopo como o plano já previa como saída: **mensal e consumo** entregues; **alertas, qualidade de energia e demanda** viraram um item próprio ("Relatórios: tipos alertas, qualidade de energia e demanda", P0 · M), porque o handoff só especifica o layout do relatório de consumo. Decisão confirmada com o usuário antes de codificar.

- **Custo só no mensal:** o cálculo de custo do módulo de consumo falha fechado para dia/hora e para sub-nível do Grupo A e da Tarifa Branca (a conta é da propriedade inteira no mês). O relatório de consumo, de período livre, mostra só kWh e potência média; o mensal traz o custo do mês (bucket mensal) e, onde não há custo calculável, "-" em vez de falhar.
- **Endereço fora do arquivo:** o template mostra o endereço da propriedade; o relatório omite (minimização — o arquivo pode ser enviado a terceiros no agendamento). Divergência deliberada do design.
- **Mês por seletor, não `<input type="month">`:** o Firefox de desktop não tem seletor de mês. O relatório mensal é pedido por `AAAA-MM` e o intervalo é derivado no servidor.
- **Sem alertas do período nem observações no PDF:** dependem dos tipos que ficaram para o item seguinte.

### Replanejamento de 2026-09-29 (implementação do item 3)

**O que mudou:** o item 3 (agendamento: modelo, CRUD e sub-página Configurações → Relatórios) foi implementado na branch `epic/464-relatorios`, sem corte de escopo. O design e os requisitos deixavam pontos em aberto que a implementação fechou; **o item 4 (execução e envio) herda todos eles**.

- **Alvo único por configuração:** o design oferece "Todas as propriedades" no escopo; o modelo aceita um alvo (propriedade, área ou dispositivo), como o formulário de emissão. "Todas" exigiria um escopo por usuário — feature à parte, sem demanda declarada.
- **Dia do envio depende da frequência:** nenhum na diária; **dia da semana 1–7 (segunda a domingo)** na semanal; dia do mês 1–31 nas demais, com o mês mais curto caindo no último dia. O design usa um número livre de 1 a 28.
- **Trimestral, semestral e anual são de calendário, ancorados em janeiro** (trimestral: jan/abr/jul/out; semestral: jan/jul; anual: janeiro). O design só desenha a trimestral e ancora do mesmo jeito; semestral e anual seguem a mesma lógica. **Pergunta em aberto para o usuário:** se o anual deveria ter mês configurável.
- **O relatório mensal só combina com frequência mensal** (validado no schema e travado no formulário); os demais usam o tipo consumo.
- **Envio às 06:00 de São Paulo, fixo** (o histórico do design mostra 06:00). É a função pura `computeNextRun` (`report-schedule/nextRun.ts`) que decide, e o item 4 e o item 5 (próximos envios) devem usá-la, não reimplementar.
- **Tetos contra abuso:** 10 destinatários por configuração e 20 configurações por usuário — cada envio sai para endereços de terceiros.
- **Contas de demonstração só leem** (`blockDemoWrite`): a escrita guarda e-mail digitado pelo usuário, possivelmente de terceiros.
- **Destinatários em texto simples**, como `User.email` — não há cifra de e-mail em nenhuma tabela do projeto; registrado no ROPA (operação 8).
- **Sem chave estrangeira para o alvo** (coluna polimórfica, como em `Report`): alvo excluído depois deixa a configuração órfã. **O item 4 precisa tratar alvo que sumiu** — pausar a configuração e registrar, sem derrubar o processo.
- **Atenção ao item 4 — período do relatório agendado:** o relatório mensal cobre o mês anterior; o de consumo deve cobrir o período decorrido desde o último envio (dia, semana, mês, trimestre, semestre, ano). O teto de 92 dias do relatório manual **não cabe** em semestral (~184 dias) e anual (~365): o schema de execução precisa de um teto próprio (sugestão: 366 dias) e o limite de baldes diários da emissão manual (100) acompanhar.
- **Export do titular:** as configurações (com destinatários) entram no payload e no PDF do export.


### Replanejamento de 2026-09-29 (implementação do item 4)

**O que mudou:** o item 4 (execução automática e envio por e-mail) foi implementado na branch `epic/464-relatorios`, sem corte de escopo. Decisões tomadas na implementação, que o item 5 e qualquer evolução do envio herdam:

- **`nextRunAt` gravado:** a configuração guarda a próxima execução (nula se pausada), recalculada por `computeNextRun` a cada criação ou edição. Só avança depois do envio concluído, ou de esgotar as tentativas — é isso que dá idempotência e recuperação. Editar ou reativar reancora o calendário a partir de agora. O item 5 pode ler `nextRunAt` e projetar os envios seguintes com `computeNextRun`.
- **Uma passada a cada 15 minutos**, além do boot: o envio sai até 15 minutos depois das 06:00. Falha de SMTP ou de banco deixa a execução vencida e a passada seguinte tenta de novo, até **4 tentativas** por execução; depois disso ela é descartada (log de erro) e a configuração segue para a próxima.
- **Servidor fora do ar por vários períodos envia um relatório só**, o do slot mais recente vencido — não um por período perdido.
- **Período do relatório agendado:** o mensal cobre o mês-calendário anterior ao slot; o de consumo cobre o intervalo desde o envio anterior (1 dia, 7 dias, 1/3/6/12 meses), terminando à meia-noite local do dia do slot. Teto de 366 dias para agendados; o de 92 dias da emissão manual não mudou.
- **Alvo excluído, de outro dono ou sem medidor pausa a configuração** (`active=false`, `nextRunAt=null`) e registra o motivo no log; as demais configurações seguem.
- **Envio em cópia oculta**, com o remetente em "Para", para um destinatário não ver o endereço do outro. Só nome e código do erro vão para o log, porque a mensagem de um erro de SMTP costuma repetir o endereço.
- **Auditoria:** o envio agendado grava `REPORT_GENERATE` com origem `SCHEDULED` e o número de destinatários, sem novo valor no enum.
- **Política de privacidade passou para a versão 1.6** (envio a terceiros é mudança material), o que dispara o reaceite dos usuários; o ROPA (operação 8) lista o SMTP como operador e os destinatários como terceiros.

### Replanejamento de 2026-10-03 (implementação do item 5)

**O que mudou:** o item 5 (próximos envios) foi implementado só no frontend, sem endpoint novo. O bloco lê a lista de configurações e filtra por `nextRunAt`, que o servidor grava a cada criação, edição ou execução. Mostra uma linha por configuração ativa com envio em até 15 dias (uma diária aparece uma vez, não 15), incluindo a que já venceu e ainda não saiu. Com isso o épico #464 só deixa pendente o fechamento da fase: requisitos (RF41 e FNC007 ainda `[planejado — Fase 27]`) e o PR.

### Replanejamento de 2026-10-03 (implementação do item 2 — tipos restantes)

**O que mudou:** o item "tipos alertas, qualidade de energia e demanda" foi implementado na branch `epic/464-relatorios`, e com ele a Fase 27 fecha todos os itens (1 a 5 mais este). O handoff não especificava o conteúdo, então foi decidido com o usuário antes de codificar:

- **Qualidade de energia:** resumo do período (mínimo, média e máximo por grandeza e fase) mais tabela diária de médias.
- **Demanda:** o usuário escolhe o mês (a demanda é apurada por mês de faturamento); só propriedade do Grupo A; por posto, contratada contra medida.
- **Alertas:** episódios iniciados no período, já encerrados.
- **Os três também são agendáveis**, ampliando o escopo original: alertas e qualidade seguem o período livre desde o envio anterior; demanda cobre o mês anterior e só combina com frequência mensal.
- **`GET /api/properties/tree` devolve `tariffGroup`**, para a tela só oferecer a demanda onde ela existe; a regra é conferida de novo no servidor.

### Replanejamento de 2026-10-04 (fechamento da Fase 27)

**O que mudou:** os 6 itens da Fase 27 (issues #465–#470) foram implementados em sequência via `nova-feature`, cada um com sua entrada de CHANGELOG, na branch `epic/464-relatorios` (de 2026-09-28 a 2026-10-03). O PR #475 (→ `staging`) abriu com 6 commits de feature, recebeu 2 de correção e mesclou em 2026-10-04T20:49:52Z como um único commit squashed (`21323fa`): 137 arquivos, +11.769/−373 linhas, cerca de dez vezes o limite de ~1.200 do `08`. A `revisao-codigo` rodou sobre o PR antes do merge e o CI falhou duas vezes antes de passar; os 15 checks estavam verdes no commit final. O épico #464 foi fechado à mão (20:53:03Z, ~3 min após o merge) e as sub-issues foram fechadas à mão a cada entrega, como nas fases anteriores. A milestone `App v2 — navegação, histórico, relatórios e metas` **não fecha aqui** (cobre as Fases 23–30): está com 31 issues fechadas e 0 abertas porque as Fases 28–30 ainda não têm issues, e a data de entrega configurada no GitHub é 2026-10-04 — vale reajustá-la.

- **Divergências do plano decididas com o usuário antes de codificar:** (1) o item 1 foi cortado em dois no início: mensal e consumo ficaram nele, e alertas, qualidade de energia e demanda viraram a issue #470, porque o handoff só especifica o layout do relatório de consumo; (2) o conteúdo dos três tipos, sem layout no design: **qualidade** = resumo por fase (mínimo, média e máximo) mais tabela diária, **demanda** = por mês, só propriedade do Grupo A, contratada contra medida por posto, **alertas** = episódios que começaram no período e já terminaram — com um renderer único de resumo e tabelas, não três layouts; (3) os cinco tipos ficaram **agendáveis**, o que ampliou o escopo da #470 (mensal e demanda só combinam com frequência mensal); (4) `GET /api/properties/tree` passou a devolver `tariffGroup` (campo aditivo, não é dado pessoal) para a tela só oferecer a demanda onde ela existe — 17 arquivos de teste e de suporte do frontend precisaram do campo novo nas fixtures.
- **Divergências tomadas na implementação, sem consulta, e registradas no CHANGELOG e nas seções de implementação:** (5) o arquivo omite o endereço da propriedade que o template mostra (minimização: o arquivo pode ir a terceiros); (6) o escopo "Todas as propriedades" do design não existe, a configuração aceita um alvo; (7) o dia do envio depende da frequência (o design usa um número livre de 1 a 28) e trimestral, semestral e anual ancoram em janeiro; (8) o item 5 saiu só no frontend, lendo o `nextRunAt` do servidor, uma linha por configuração, sem endpoint novo.
- **O laudo da revisão (`MUDANÇAS NECESSÁRIAS`, 3 bloqueios + 10 sugestões), corrigido por decisão do usuário ("bloqueios + sugestões"):**
  - **O achado mais sério era de calendário, justamente o caso que o RN36 existe para proteger.** Com `sendDay` entre 29 e 31, o início do período de consumo, alertas e qualidade recuava a partir do dia do slot já ajustado ao mês curto, e relatórios seguidos se sobrepunham: no mensal com dia 31, os dias 28 a 30/01 entravam em dois relatórios, e o trimestral tinha o mesmo defeito, o que mandaria kWh em dobro para quem soma os relatórios (um contador, por exemplo). Os testes de RN36 cobriam a data do envio, mas os do período só olhavam um slot isolado, nunca a continuidade entre dois — a mesma classe de armadilha do RN25 que o plano da fase já apontava como risco do item 4. Corrigido passando o `sendDay` ao cálculo do período, com teste de continuidade (`sendDay` 1 a 31 × mensal, trimestral, semestral e anual × 24 envios seguidos) que falhava antes.
  - **LGPD:** o ROPA (operação 8) listava só "Usuários" e "execução de contrato", sem cobrir os e-mails de terceiros. Os destinatários passaram a constar como titulares, com **legítimo interesse (Art. 7º, IX)** e balanceamento escrito. **Essa base foi a escolha do projeto nesta sessão e precisa de confirmação** na `auditoria-conformidade` que a ADR-0014 exige antes de titular real.
  - **Controles de privacidade sem teste:** nada falhava se o log passasse a carregar o endereço do destinatário (a mensagem de um erro de SMTP costuma repeti-lo) ou se os destinatários saíssem em `to` em vez de `bcc`. Testes escritos e **mutação verificada**; a primeira versão do teste de log não pegava a regressão porque `JSON.stringify` descarta a `message` de um `Error`.
  - **Sugestões que mudaram comportamento:** erro de validação determinístico (relatório grande demais) descarta só a execução, sem gerar o relatório 4 vezes; tetos de 20 configurações e de 100 relatórios manuais guardados por usuário, checados sob trava (advisory lock) para pedidos simultâneos não passarem — a conta de demonstração continua podendo emitir e excluir, decisão registrada no ADR-0023; **editar só destinatário, formato ou tipo mantém o `nextRunAt`, e só mudar frequência ou dia e reativar reancoram o calendário** (a seção de 2026-09-29, que diz "editar ou reativar reancora", vale agora só para esses casos); o PDF do export do titular mostra o fim exclusivo do período no fuso de São Paulo.
  - **Sem mudança de comportamento:** código sem uso removido (o caminho "ativa sem `nextRunAt`"), comentários fiéis à garantia real de envio — **"pelo menos uma vez, com uma instância só"**, anotada no ADR-0024 — e `MAX_SCHEDULED_REPORT_PERIOD_DAYS` renomeado para `LONGEST_SCHEDULED_PERIOD_DAYS`, com teste de que o limite de baldes diários da emissão comporta o relatório anual (o "teto de 366 dias" da seção de 2026-09-29 é uma invariante testada, não um limite aplicado).
  - **Não feito de propósito:** juntar as duas migrações de agendamento — os bancos locais já aplicaram as duas e alterar uma migração aplicada exige reset; a fase termina com três migrações (`relatorios_emitidos`, `agendamento_de_relatorios`, `execucao_de_relatorios_agendados`). A sugestão de saída da lista pelo destinatário virou item do `07`, não código.
- **Falhas de CI, fora do que o vitest cobre:**
  - **e2e (2 de 178, o mesmo teste nos dois navegadores):** a sub-navegação de Configurações → Relatórios partia do Cadastro sem mockar `/api/distributors` e `/api/properties`; no CI as chamadas chegam ao backend real, o 401 devolve ao login e o link some no meio do clique — a mesma classe da Fase 26, documentada em `support/appShell.ts`. Desta vez **foi reproduzida localmente antes de corrigir**, simulando 401 nas chamadas sem mock: falhava antes e passa depois.
  - **Os três `npm audit --audit-level=high` (backend, frontend e simulador):** avisos novos publicados depois do último PR verde (`brace-expansion`, `undici`, `nodemailer`, `braces`), sem relação com a branch — nenhum `package.json` dela os causou. `npm audit fix` nos três pacotes e `nodemailer` do 9 para o 10 (a API usada não mudou). O `braces` não tem versão corrigida (afeta até a 3.0.3, a última) e só entra pela ferramenta de build `tsc-alias`; **decisão do usuário: `backend-audit` e `iot-simulator-audit` passam a bloquear só por dependência de produção (`--omit=dev`)**, com o relatório completo não bloqueante, e o `frontend-audit` segue auditando tudo. Voltar ao gate completo quando sair uma versão corrigida do `braces` (o Dependabot avisa).
- **Heranças para a Fase 28 e a 29:** (1) `tariffGroup` na árvore de cadastro permite esconder a meta de demanda (o RF42 a prevê para o Grupo A) em propriedade do Grupo B sem consulta nova; (2) a comparação de demanda contratada × medida por posto agora existe em dois lugares com semânticas diferentes — `measuredDemandKwFor` devolve 0 sem janela medida e `ReportService.buildDemand` devolve ausência ("-") —, então a meta de demanda e o gráfico de demanda da Fase 29 devem escolher uma e unificar, não criar uma terceira; (3) se o alerta de meta precisar de avaliação periódica, o padrão `nextRunAt` + runner + trava por passada do envio agendado, e o teto por usuário sob advisory lock, são o modelo a reutilizar (nota técnica: o Prisma não desserializa o retorno `void` de `pg_advisory_xact_lock` em `$queryRaw`, use `$executeRaw`).
- **Sem replanejamento das fases seguintes:** Fases 28–31 seguem em nível de objetivo. Nenhuma decisão do `07` bloqueia a Fase 28 (Metas); ela foi detalhada em 2026-10-04 (ver seção abaixo).

**Pendências que dependem de você (fora do roadmap):**
- Confirmar o **legítimo interesse** como base legal dos destinatários e rodar a `auditoria-conformidade` antes de qualquer titular real (ADR-0014).
- **Testar o envio com um SMTP de verdade** (por exemplo Mailtrap): o envio só foi exercitado com a função de envio simulada; aceite parcial, rejeição e o limite de anexo do provedor nunca foram observados.
- Item novo do `07` (saída da lista pelo destinatário, identificação de quem programou o envio, verificação do e-mail do titular) a decidir **antes de contratar SMTP ou abrir cadastro real**.
- A **política de privacidade v1.6** dispara o reaceite de todos os usuários na próxima promoção `staging → main`, que segue pendente: `origin/staging` está 34 commits à frente de `origin/main`, agora com 3 migrações novas de relatórios.
- Pergunta em aberto desde o item 3: o relatório **anual** deveria ter mês configurável (hoje ancora em janeiro)?
- **Processo:** o revisor recomendou um PR por sub-issue contra a branch do épico, deixando o PR do épico só para a promoção, dado o tamanho (~10× o limite). Contradiz a convenção atual do `08` (um PR por épico); decidir se vale mudá-la antes do próximo épico grande.
- `/design-sync` para o Claude Design conhecer `ReportEmissionForm`, `ReportHistory`, `ReportScheduleForm`, `ReportScheduleList` e `ReportUpcoming`, se compensar (a memória do projeto registra que o `/design-sync` real é pesado).
- Não avaliados em nenhum ponto da fase: fidelidade visual do PDF A4 ao handoff, desempenho do relatório anual de qualidade de energia (cerca de 525 mil leituras por medidor) e precisão da demanda contra uma fatura real do Grupo A.

### Replanejamento de 2026-10-04 (detalhamento da Fase 28)

**O que mudou:** a Fase 28 (Metas) foi detalhada de objetivo para 6 itens, na mesma sessão em que a Fase 27 fechou. Nenhuma decisão do `07` bloqueava a fase. Quatro escolhas condicionavam o modelo e foram levadas ao usuário antes de fatiar.

- **Tipos de meta:** só kWh na primeira leva (itens 1–4, com o design existente). Custo (R$, P1) e demanda (Grupo A, P2) são os itens 5 e 6, aguardando design. RF42 fica parcial até lá; `02-requisitos.md` marca a parte kWh como implementada quando o item 1 sair.
- **Escopo:** a meta é **por propriedade**, única por propriedade e ano e filtrada pela propriedade da topbar. Combina com o Painel da Fase 29 (que já é por propriedade) e comporta a meta de demanda do Grupo A depois.
- **Alerta:** um só percentual por meta (o design tem um campo só), avaliado contra a meta do **mês** e contra o **acumulado do ano**. O `Goal` guarda duas marcas de "já notificado". Um mês e um ano notificam no máximo uma vez cada.
- **RN37:** ano vigente e futuros são editáveis e excluíveis; só ano passado é imutável, e segue como base de referência. O texto atual da RN37 só libera o vigente, o que travaria quem cria a meta de 2027 em dezembro; a reescrita acontece junto do item 1.
- **Padrão do avaliador:** o `DemandAlertScheduler` (leitura do agregado, idempotência por período), não o runner de relatórios que a herança da Fase 27 sugeria. O alerta é idempotente e não envia nada externo, então `nextRunAt` e a trava por passada não se justificam. A trava por usuário também fica de fora, porque a unicidade por propriedade e ano já limita o volume.
- **Divergências do design, deliberadas:** o desvio acumulado usa o mês corrente proporcional aos dias decorridos (o design compara realizado parcial com meta cheia); o "consumo específico alvo" é só atalho de preenchimento, não persiste; a meta anual é a soma dos 12 meses.
- **Lacunas de design:** seção "Alertas de meta" na página de Alertas, formulário e tela em R$ e meta de demanda. O alerta de demanda existente continua sem tela, fora do escopo.
- **Ponto técnico a tratar no item 4:** o tipo da notificação em memória (`alertId`, `meterId` obrigatórios) não comporta uma meta, que pertence a uma propriedade.

**Pendências que dependem de você (fora do roadmap):**
- Produzir o design da seção de alertas de meta (ou autorizar reaproveitar a `AlertTable`) antes do item 4, e o de R$ e demanda antes dos itens 5 e 6.
- As pendências da Fase 27 seguem valendo (legítimo interesse, SMTP real, política v1.6 e promoção `staging → main`, item do `07` sobre e-mail a terceiros).
- Reajustar o vencimento da milestone `App v2` (2026-10-04, já passou): ela só fecha na Fase 30.

### Replanejamento de 2026-10-05 (fechamento da Fase 28 e detalhamento da Fase 29)

**O que mudou:** os 6 itens da Fase 28 (issues #482–#487) foram implementados em sequência via `nova-feature`, cada um com sua entrada de CHANGELOG e um commit, na branch `epic/481-metas`. O PR #488 (→ `staging`) abriu com 73 arquivos e cerca de 9,4 mil linhas, recebeu duas passadas de `revisao-codigo` e mesclou em 2026-10-05T22:35:33Z; o épico #481 e as seis sub-issues estão fechados. O `02-requisitos.md` saiu atualizado no próprio PR (RF42, RF43, RN37, FNC008, FNC011 e FNC013 → `[implementado]`).

- **R$ e demanda saíram de "aguardando design":** em vez de esperar o desenho, o usuário decidiu em cada item: o seletor de unidade reaproveita o toggle kWh | R$ do Painel; a demanda é a terceira aba do seletor, só para Grupo A; o bloco "Alertas de meta" reaproveita o padrão da `AlertTable`. Nenhum desses três tem layout no design e todos estão marcados para sincronizar com o Claude Design.
- **kWh, R$ e kW coexistem:** a unicidade passou de (propriedade, ano) para (propriedade, ano, unidade), e a API renomeou `monthlyKwh` para `monthlyTargets` e os campos do acompanhamento (`targetKwh`, `realizedKwh` → `target`, `realized`). Foram **quatro migrações** (tabela `goals`, marcas de aviso, unidade com `RENAME COLUMN` e o valor `KW` do enum, sozinho na migração).
- **Demanda por pico, não por soma:** a meta do mês é um teto de kW; no ano, a "meta" é a maior meta mensal, o "realizado" é a maior demanda medida e o desvio é o do pior mês, sem proporcional ao mês corrente. O alerta de demanda é só mensal (pico não acumula) e a meta só existe para o Grupo A, recusada no servidor nos demais.
- **R$ no mês corrente conta contra a meta cheia** (mudou em relação ao critério do item 2): o custo já traz as cobranças fixas (iluminação pública, piso de disponibilidade, demanda contratada) desde o dia 1, então compará-lo com a meta proporcional aos dias inflava o desvio e disparava aviso falso. Achado da revisão do PR, decidido com o usuário; kWh segue proporcional aos dias, e o custo fixo já incorrido conta para atingir o percentual de alerta.
- **Notificação sem medidor:** o tipo da notificação em memória passou a aceitar `meterId` nulo (backend e frontend), sem ADR; o aviso de meta leva a `/configuracoes/metas?propertyId=` e a página abre na propriedade do aviso, sem alterar a que o Painel guardou.
- **Corrigido na revisão, por decisão do usuário ("bloqueios + sugestões", duas vezes):** o valor de kW que abria 12 vezes menor na edição; a reivindicação do aviso passou a exigir a versão (`updatedAt`) lida pelo avaliador, para uma edição no meio da avaliação não gerar aviso da meta antiga; o histórico que cortava nas 31 primeiras metas; o avaliador que disparava todos os grupos em paralelo, agora sequencial; o gráfico de metas, com tabela `sr-only` e sem foco no desenho oculto; a meta do ano por unidade, que estava em dois lugares, virou `yearlyTarget`.
- **Lição de processo:** com 9,4 mil linhas, o PR passou muito do ponto em que a revisão rende. Num épico longo, abrir um PR por sub-issue contra a branch `epic/` mantém cada leitura pequena.
- **Limitações registradas:** a meta de demanda não é validada contra a demanda contratada; o custo em R$ é recalculado a cada carga da página e a cada passada do avaliador (cachear os anos passados se pesar); as notificações seguem em memória por instância.

**Fase 29 detalhada de objetivo para 5 itens**, depois de três decisões do usuário:
- **Blocos atuais do Painel ficam:** KPIs, tempo real, histórico e comparação seguem, abaixo dos widgets novos; o design v2 não os desenha, e a divergência é deliberada, como na Fase 24.
- **Peso de cada medidor = áreas com medidor da propriedade**, o nível que o design mostra e que não conta o consumo duas vezes; o medidor geral e os de dispositivo ficam fora.
- **Faixa de horário de ponta (Grupo A) é item próprio, P2**, o último da fase.

Só o item de demanda tem backend novo certo; a tabela de consumo de hoje e a pizza reaproveitam `GET /api/consumption/summary` (até 50 ids por tipo de alvo), a meta reaproveita `GET /api/goals/progress`, e a faixa de ponta pode precisar expor o kWh por posto que a conta do Grupo A já calcula.

- **Heranças da Fase 28 para a 29:** (1) a leitura de demanda mensal por rollup já existe no `GoalConsumptionReader` (maior potência entre os postos ÷ 1000, mês sem janela é ausência), e o gráfico de demanda deve reaproveitar essa semântica, não criar outra; (2) `yearlyTarget` e `computeGoalProgress` servem às contas do widget de meta; (3) `usePropertySelection` aceita `preferredId`, útil para links com a propriedade; (4) o gráfico de metas ensinou que o Recharts 3 deixa o `<svg>` focável por teclado, então todo gráfico novo leva `accessibilityLayer={false}` com tabela `sr-only` quando o desenho fica oculto.
- **Risco aberto da Fase 29:** a projeção de fechamento em R$ no Painel herda o problema do custo fixo; a decisão fica para a chegada do item.

**Pendências que dependem de você (fora do roadmap):**
- Tirar a label `status: bloqueada` das issues #486 e #487, que seguem com ela mesmo fechadas.
- Sincronizar o Claude Design: bloco "Alertas de meta", seletor de unidade, aba de demanda (Grupo A) e os textos em R$ e kW.
- Reajustar o vencimento da milestone `App v2` (2026-10-04, já passou): ela só fecha na Fase 30.
- As pendências da Fase 27 seguem valendo (legítimo interesse, SMTP real, política v1.6 e promoção `staging → main`, item do `07` sobre e-mail a terceiros).

### Replanejamento de 2026-10-08 (fechamento da Fase 29 e detalhamento da Fase 30)

**O que mudou:** os 5 itens da Fase 29 (issues #490–#494) foram implementados em sequência via `nova-feature`, cada um com sua entrada de CHANGELOG e um commit, na branch `epic/489-painel-v2`. O PR #495 (→ `staging`) abriu com 71 arquivos e cerca de 6,7 mil linhas, recebeu uma passada de `revisao-codigo` (0 bloqueios e 9 sugestões, todas aplicadas por decisão do usuário, "opção b") e mesclou em 2026-10-08T23:07:17Z; o épico #489 foi fechado à mão ~40 segundos depois (convenção de 2026-09-17), e a milestone `App v2` segue aberta até a Fase 30.

- **Backend não era zero, e o primeiro item o descobriu:** o plano dizia "sem backend novo" para a meta. Mas `GET /api/consumption` recusava o bucket diário (e de hora e minuto) de propriedade do Grupo A e da Tarifa Branca, o que derrubava o Mês do Painel e o "Consumo hoje" nesses grupos. **Decisão do usuário:** abrir o kWh sub-mensal sem custo. `costBrl` virou opcional na lista de consumo (ausência é "não calculável", nunca 0), tratado em todos os consumidores do frontend e do backend.
- **R$ no Mês é só a parte variável (risco aberto da Fase 29, resolvido):** o custo diário não traz piso, iluminação pública nem demanda. **Decisão do usuário:** somar o custo diário e projetar só a parte variável, com nota na tela. A revisão apontou que a Situação (projeção variável contra a meta cheia) erra sempre a favor do usuário; ela deixou de aparecer no Mês em R$, e a página Metas e o alerta, que contam o mês cheio, seguem mostrando um número maior.
- **Peso de cada medidor ganhou tokens:** o design pinta a pizza com 16 hex soltos e o tema só tinha 2 tokens de gráfico. **Decisão do usuário:** `--color-chart-cat-1` a `16` no `industry.css`, os tons do protótipo no claro e clareados com `color-mix` no escuro. "Área com medidor" é a que o resumo do mês devolve (o resumo não distingue "sem medidor" de "sem leitura no mês").
- **Demanda: o rollup não tem série do dia.** `MeterDemandRollup` guarda um máximo por medidor × mês × posto; a Máxima do mês e a Ultrapassagem saem dele, mas a Demanda atual e a curva do dia saem das leituras por minuto de hoje, pela mesma regra de janela (15 leituras consecutivas, buraco é ausência). Endpoint novo `GET /api/demand/overview` (posse, Grupo B recusado, 422 para modalidade sem cálculo e para distribuidora sem janela de ponta, nas duas modalidades). **Decisão do usuário:** na Azul a contratada é um degrau por posto. A semântica "sem medição é ausência" ficou unificada em `measuredDemandKwOrNull` (`measuredDemandKwFor` segue 0 para custo e alerta); relatório e meta reaproveitam a mesma base. A faixa de ponta desenhada no gráfico sai do posto de cada janela.
- **Faixa de horário de ponta (#494) não precisou de backend:** o resumo mensal do Grupo A já traz o kWh por posto e a API de distribuidoras já devolvia a janela; só o tipo do frontend não a declarava. A label `área: backend` daquela issue não se aplicava.
- **Corrigido na revisão e no CI, por decisão do usuário:** a Máxima do mês na Azul pintada de vermelho pelo posto errado (a resposta ganhou `monthMax.post`); a releitura de 60 s que continuava depois de erro permanente; e, só refatoração, `resolveMonthMax` e `summaryBatch` em módulos compartilhados, `SectionParts` no lugar de quatro cópias de esqueleto e alerta, e o README da API.
- **Lição de processo (repetida):** com 6,7 mil linhas o PR passou do ponto em que a revisão rende, de novo, como na Fase 28. A recomendação do laudo e da Fase 28 não foi aplicada: **em épico longo, um PR por sub-issue contra a branch `epic/`**. A Fase 30 tem só dois itens pequenos, então um PR único é razoável, mas qualquer épico com 4 itens ou mais deve abrir um PR por sub-issue.
- **Lição de CI:** o job e2e roda contra um backend real. Toda chamada nova do app logado sem `page.route` volta 401 e derruba o teste no login, e localmente isso só aparece como erro de proxy. Os mocks padrão do Painel moram em `mockAppShellBackground` e `setupDashboard` (goals, árvore de cadastro, medidor por alvo), e a Fase 30 precisa dos da Segurança. Além disso, um teste frágil da Fase 28 (`goal.repository`, versão da meta por `updatedAt` com precisão de milissegundo) falhou no runner mais rápido e foi estabilizado, e três jobs de `npm audit` quebraram por advisories novos, resolvidos com `npm audit fix`.
- **`02-requisitos.md` saiu atualizado nesta sessão de fechamento** (FNC004 → `[implementado]`), não nos commits de feature.

**Fase 30 detalhada de objetivo para 2 itens:** ver as sessões (decisão do que captar no login, migração e LGPD) e encerrá-las (individual e "todas as outras"). A decisão de produto sobre "dispositivo, origem" é o primeiro passo e deve virar item do `07` e ADR na chegada: IP e user-agent são dado pessoal e exigem base legal, minimização, retenção, ROPA e exportação do titular antes de qualquer migração.

- **Heranças da Fase 29 para a 30:** (1) mockar no e2e toda rota nova da Segurança, no padrão de `mockAppShellBackground`; (2) contas de demonstração: leitura representativa e escrita bloqueada por `blockDemoWrite`; (3) o encerramento da própria sessão leva ao login, e o reuso de refresh token já trocado continua sendo sinal de roubo; (4) estados de carregamento, erro e vazio com `SectionSkeleton` e `SectionError` (`components/dashboard/SectionParts.tsx`) ou o equivalente da Segurança.
- **Risco aberto da Fase 30:** o escopo depende da decisão de captura. "Canal e data" é uma visão sobre `RefreshToken` e `AuthToken` sem tabela nova; com user-agent e IP entra migração, ROPA e retenção.

**Pendências que dependem de você (fora do roadmap):**
- Sincronizar o Claude Design com o que a fase criou sem layout: a paleta `--color-chart-cat-*`, a classe `lt-today-row` e os estados da tabela de consumo de hoje, o menu de seleção da pizza, o bloco "Meta de consumo" no Painel (e o aviso de R$ sem situação), o degrau da contratada na Azul, os avisos de estado da demanda e a faixa "Horário de ponta" também sem meta cadastrada.
- Reajustar o vencimento da milestone `App v2` (2026-10-04, já passou) e fechá-la ao concluir a Fase 30.
- Acompanhar o advisory do `braces` (alta severidade, sem versão corrigida, só em devDependency via `tsc-alias`): não bloqueia o gate de produção; quando houver correção, atualizar.
- As pendências da Fase 27 seguem valendo (legítimo interesse, SMTP real, política v1.6 e promoção `staging → main`, item do `07` sobre e-mail a terceiros).

### Replanejamento de 2026-10-09 (fechamento da Fase 30 e detalhamento da Fase 31)

**O que mudou:** os 2 itens da Fase 30 (issues #500 e #501) foram implementados via `nova-feature`, **um PR por item, sem épico**: o PR #502 (ver as sessões; 50 arquivos, cerca de 1,9 mil linhas) e o PR #503 (encerrar; 27 arquivos, cerca de 1,3 mil linhas), ambos contra `staging`, ambos com uma passada de `revisao-codigo` e mesclados em 2026-10-09 (#502 às 21:36 UTC, #503 às 23:25 UTC). Com isso a milestone `App v2` ficou com 0 issues abertas e 48 fechadas.

- **A decisão de captura virou ADR-0025 antes do código, como o plano mandava:** o login e o refresh gravam só um rótulo reduzido de navegador e sistema (`Chrome · Windows`) e o IP mascarado (`189.45.xx.xx`; IPv6 só pelo prefixo); user-agent e IP brutos não são gravados. **Decisões do usuário:** rótulo reduzido e IP mascarado; `sessionId` nas duas tabelas de token, sem tabela `Session`; cidade e UF do desenho ficaram de fora (exigiriam geolocalização por IP). O plano previa que a lista podia ser "só uma visão sobre `RefreshToken` e `AuthToken`, sem tabela nova", mas a visão **não bastava**: sem um id de sessão que ligue o JWT de acesso ao refresh token não existe "sessão atual" nem revogação por sessão, e a migração do `sessionId` entrou de qualquer jeito.
- **"Último acesso" é a emissão do token vigente** (web: o último refresh, em geral há menos de 1 h; mobile: o login), sem escrita por requisição. Em produção a origem vem de `trust proxy`; no staging (Render) pode ser a do proxy.
- **Conta de demonstração:** a conta é compartilhada entre visitantes, então a lista real exporia sessões de terceiros; recebe uma lista fixa representativa, e o encerramento é bloqueado por `blockDemoWrite`.
- **O item 2 (Size S, risco "baixo") foi bem maior que o plano:** a revogação por sessão mexeu em três regras do refresh que o plano não previa. (1) **Cascata de reuso:** qualquer refresh token revogado fora da graça revogava todos os do usuário, então o aparelho encerrado por outra sessão (que ainda tem o cookie) derrubaria também a sessão atual; agora só token **rotacionado** é reuso. (2) **Janela de graça:** o laudo da revisão achou que um token rotacionado há menos de 5 s reativava a sessão já encerrada (e o logout e o reset de senha tinham a mesma brecha); a graça só reemite se a sessão ainda tem refresh vigente. (3) **Auditoria:** `SESSION_REVOKE` por ação e `REVOKED_TOKEN_USE` (falha, sem token) para o uso de um token já cortado, em duas migrações `ADD VALUE`. A revogação cobre também os JWTs de acesso da sessão, que valem até 1 h; o logout passou a revogar todos os refresh vigentes da sessão.
- **Divergência do critério da issue, por decisão do usuário:** a sessão atual **não** tem botão de encerrar (como no desenho; o "Sair" do menu já a encerra). O servidor aceita o id da atual e a encerra como logout, com teste.
- **Corrigido na revisão, por decisão do usuário ("opção b"):** no #502, 1 bloqueio e 6 sugestões (a migração sem default no banco quebraria login e refresh do backend anterior no deploy e no rollback; a exportação do titular listava um "refresh token" por rotação em vez de uma linha por sessão; o token substituído na rotação perde dispositivo e origem; logout revoga todos os refresh da sessão; `sessionId` no `Omit` do cast de `authenticate`; fuso de São Paulo no fallback de data; teste do canal web); no #503, 1 bloqueio (a janela de graça) e 3 sugestões (auditoria do token cortado, encerramento atômico com 404 quando nada é revogado, teste da graça em "Encerrar todas as outras").
- **Lição de processo (aplicada, com ressalva):** a recomendação de um PR por sub-issue foi seguida e a revisão rendeu: em cada PR o revisor achou um bloqueio real de segurança ou de deploy que o autor não viu. Os dois PRs ainda passaram de ~1,2 mil linhas (metade teste e documentação), então "um PR por item" não basta para um item que cruza banco, auth, exportação e UI; o #502 podia ter sido três (migração e `sessionId`, módulo `session` e exportação, frontend).
- **Lição de deploy (expand/contract):** migração que tira o default depois de adicionar a coluna `NOT NULL` quebra o backend anterior durante o deploy (a migração roda com o container antigo ainda servindo). Coluna nova em tabela de escrita contínua mantém o default no banco, ou nasce nula e vira `NOT NULL` numa migração seguinte.
- **Incidente de staging, fora das fases:** o login de demonstração do staging deu 500 depois do merge do #502. O log do Render mostrou o banco do Neon **sem as migrações de pelo menos três fases** (`reports`, `goals` e `avgVoltagePhaseA` não existiam, além do `sessionId`): o Render redeploya a cada push em `staging` mas não aplica migração (sem release hook no plano gratuito), e o passo manual do `DEPLOY.md` ("Atualizar o staging depois de um merge") não era repetido desde a Fase 25. A correção é operacional: `npx prisma migrate status` e `npm run db:migrate:deploy` com a connection string administrativa do Neon, mais `npm run db:seed` (idempotente) por causa dos catálogos do Grupo A e da Branca. Pendência do usuário abaixo; vale automatizar o aviso.
- **`02-requisitos.md` saiu atualizado nos próprios PRs** (RF44 e FNC012 → `[implementado]`, com o "Hoje" da Segurança), não neste fechamento. No `02`, o que segue `[planejado]` é o Modbus do simulador (FNC009, Fase 31) e, sem fase, o catálogo tarifário com vigência (RF45) e a tarifa efetiva em R$/kWh (RN16).

**Fase 31 detalhada de objetivo para 2 itens:** a decisão do `07` ("Simulador Modbus TCP/RTU embutido × externo × manter só MQTT") vira ADR no primeiro item, e o servidor Modbus TCP embutido (se a decisão for essa) é o segundo. Nenhuma outra fase está definida depois dela.

- **Heranças da Fase 30 para a 31:** (1) todo teste e2e do app logado precisa de `page.route` para a rota nova (o job roda contra backend real); (2) ADR antes do código quando o item abre com decisão; (3) migração com `ADD VALUE` de enum fica sozinha no arquivo; (4) a UI do simulador é separada do app (`iot-simulator/ui`, tokens duplicados localmente por decisão da Fase 5): controle novo sem layout vai para a lista de sincronização do Claude Design.
- **Risco aberto da Fase 31:** o RTU (serial) e o endereçamento por fase dos adaptadores de polling, adiado na Fase 25 por não ser testável. Ambos dependem do ADR do item 1.

**Pendências que dependem de você (fora do roadmap):**
- **Aplicar as migrações no Neon (urgente):** o login de demonstração do staging só volta depois disso (comandos acima e no `DEPLOY.md`). Vale um aviso "este PR traz migração" no `preparar-pr` ou uma checagem de `migrate status` no CI de `staging`; diga se quer.
- **Fechar a milestone `App v2` no GitHub** (0 issues abertas, vencimento atual 2026-10-11).
- Sincronizar o Claude Design com o que a fase criou sem layout: o bloco "Sessões ativas" sem cidade/UF, os estados de carregamento, erro e "sem outra sessão", os diálogos de confirmação de "Encerrar" e "Encerrar todas as outras" (textos e botões) e os avisos de sucesso e erro.
- **Contraste no tema escuro:** `.tag-accent` fica ilegível (o escuro redefine `--color-accent-100` e `--color-accent-700`, mas o tag usa `--color-accent-800`, só definido no claro; o desenho tem o mesmo par), o que já afeta Perfil, Dispositivo, Alertas de meta e agora o selo "Esta sessão"; o "Encerrar" em `--color-status-danger` também tem contraste baixo no escuro. É decisão de tokens do design, não alterei.
- Acompanhar o advisory do `braces` (alta severidade, sem versão corrigida, só em devDependency via `tsc-alias`).
- As pendências da Fase 27 seguem valendo (legítimo interesse, SMTP real, política v1.6 e promoção `staging → main`, item do `07` sobre e-mail a terceiros).
- A promoção `staging → main` leva agora as Fases 25 a 30, com várias migrações: aplicá-las na VPS de produção antes de subir o código (ordem do `DEPLOY.md`).

### Remediação das auditorias de outubro (Fases 32–36, planejadas em 2026-10-12)

- **O Alto e o contexto primeiro (Fase 32):** a exportação da demonstração (#534) é a única exposição de dado de visitante real e abre a fase. O índice de ADRs (#525) vem antes de qualquer ADR nova, porque o esquecimento se repetiu em todas as ADRs desde agosto e a Fase 33 já cria uma (#535). Os ajustes baratos e sem decisão (#537, #538, #542) entram na mesma fase para não ficarem esperando um bloco inteiro.
- **Desempenho antes da segurança de sessão (33 antes de 34):** os itens de desempenho são P0 e o armazenamento tem um teto físico (Neon, 0,5 GB), enquanto o épico de sessão e MFA é P1 e já tem a severidade reduzida pela ADR-0014. A segurança de sessão não fica para depois por ser menos séria em abstrato, e sim porque o dado exposto hoje não é de titular real.
- **Medir, depois otimizar, depois dividir (dentro da 33):** o #535 gera o baseline que os demais reaproveitam; o épico #509 otimiza em cima do código medido; o refactor #536 roda por último, sobre arquivos que o #509 já terminou de mexer. Fazer o refactor primeiro adiaria o ganho mais barato (#518, só frontend); fazê-lo em paralelo geraria conflito nos mesmos arquivos.
- **#543 antes do #522:** o acesso direto ao Prisma em `iot-stream.routes.ts` e a revalidação por polling vivem na mesma função; mover a consulta para o repository primeiro evita reescrever o mesmo trecho duas vezes. Pelo mesmo motivo, #541 e #540 (retry e TLS do MQTT) vão em sequência, e o item de e-mail do #548 espera a mudança para `shared/` do #543.
- **Travas por último (Fase 36):** a varredura dos ~45 comentários (#532), a ampliação do JSDoc (#533) e a medição de tetos (#530) só fazem sentido com o código já arrumado pelas fases anteriores; ampliar as regras antes obrigaria cada PR intermediário a carregar a dívida do arquivo que toca.
- **Fase 31 depois da 36:** é P2, não entrega valor de usuário final e está bloqueada por uma decisão do `07`. Não foi renumerada, para não alterar as referências do `02` (FNC009) e do histórico. A #315 foi para a milestone `Simulador IoT` pelo mesmo vínculo.

### Replanejamento de 2026-10-12 (auditorias de outubro; fechamento da milestone `App v2`)

**O que mudou:** as auditorias de segurança e desempenho (2026-10-10) e de qualidade (2026-10-12) foram rodadas a partir de `staging` e salvas em `.agents/docs/`. Os 85 achados viraram 47 issues novas (5 épicos, 21 sub-issues, 12 individuais e 9 pacotes de baixa prioridade) na milestone `Endurecimento pós-Fase 30` (#7), mais as antigas #444 e #445, que ficaram 19 dias abertas fora de qualquer fase. A milestone `App v2` foi fechada no GitHub em 2026-10-12, depois de a Fase 30 terminar com 0 issues abertas.

- **A remediação deste bloco é diferente da de agosto em um ponto:** os laudos de agosto apontavam lacunas do que existia; estes apontam, em boa parte, **custos que as Fases 25 a 30 criaram** (linha de `meter_readings` 2× mais larga, evento SSE ~3,7× maior, exportação que ganhou sessões, cálculo tarifário concentrado numa classe de 1779 linhas). Nenhum problema novo apareceu no código que já existia; as travas mecânicas das Fases 12 e 15.5 passaram a funcionar de fato.
- **Fases 32–36 inseridas, com a 31 adiada.** Decisão do usuário: executar o bloco antes da Fase 31, sem renumerá-la.
- **Decisões do usuário nesta sessão:** (1) bloco antes da Fase 31; (2) na Fase 33, o épico #509 antes do refactor #536; (3) #315 movida para a milestone `Simulador IoT`; (4) o que sobrar dos pacotes de baixa prioridade ao fim da Fase 36 sai da milestone para o backlog.
- **Correções feitas junto:** a contagem do laudo de segurança passou de 30 para 31 achados (a tabela do resumo listava 20 Baixas; são 21).
- **Estimativas de custo dos laudos de desempenho não foram medidas** (centenas de ms na varredura sem janela, ~3,1 GiB/ano, ~57 dias no Neon): o primeiro passo da Fase 33 é medi-las, e a implementação de qualquer rollup ou retenção só nasce depois de uma ADR.
- **Pontos de atenção no código, registrados nos itens:** o #517 (cookies `__Host-`) desloga todos no deploy e exige conferir os mocks do e2e; o #515 adiciona coluna em tabela de escrita contínua e segue a lição de expand/contract da Fase 30; o #523 só entra se o Profiler com 11 medidores confirmar.
- **`02-requisitos.md`:** nenhuma mudança. As fases não criam RF; o RF22 (simulação) segue como implementado só pela API, e o #542 só o faz falhar fechado fora do Grupo B Convencional.

**Pendências que dependem de você (fora do roadmap):**
- **Na chegada de cada item, uma decisão:** conteúdo representativo ou recusa na exportação da demonstração (#534); a ADR retroativa dos caches em processo (#526); o destino do endpoint de simulação (#542, não bloqueia); a decisão do `LOGIN` auditado a cada refresh (#551); a política 403 × 404 (#545); o armazenamento de `meter_readings` (#535). Cada uma vira item do `07` e ADR quando o item chega.
- As pendências do replanejamento de 2026-10-09 seguem valendo, exceto o fechamento da milestone `App v2`: aplicar as migrações no Neon antes de depender do login de demonstração do staging, sincronizar o Claude Design com o que as fases criaram sem layout, o contraste do `.tag-accent` no tema escuro, o advisory do `braces`, as pendências da Fase 27 e a promoção `staging` → `main` (que agora leva as Fases 25 a 30, com várias migrações a aplicar na VPS antes do código).

### Replanejamento de 2026-10-12 (fechamento da Fase 32 e detalhamento da Fase 33)

**O que mudou:** os itens da Fase 32 foram implementados **um PR por item**, todos contra `staging`, todos com uma passada de `revisao-codigo`, e mesclados em 2026-10-12: #555 (#534, 12 arquivos, +333 linhas) às 16:15 UTC, #556 (#538, 3 arquivos) às 17:09, #557 (#537, 7 arquivos) às 20:36, #558 (#542, 4 arquivos) às 21:41 e #559 (épico #511, 20 arquivos de texto, 6 commits) às 00:13 UTC de 13/10 (21:13 em São Paulo). As issues #534, #538, #537, #542, #511 e #525–#529 estão fechadas; a milestone `Endurecimento pós-Fase 30` fica com 39 issues abertas. A suíte do backend fechou a fase com 2.191 testes (eram 2.147 depois do primeiro item) e a do frontend com 1.485.

- **Revisão de cada PR (todas as correções aplicadas por decisão do usuário):** #555: 0 bloqueios e 5 sugestões (teste do teto de tokens, nota de truncamento das sessões, a janela de 12 meses do export contra a retenção de 730 dias registrada no `09`, comentário das levas, nota do PDF testável); #556: 0 e 4 (cada defesa presa a um teste próprio: o teste de tempo virou comparação de custo 16 KB × 64 KB, que falha se só a regex ou só o truncamento for revertido); #557: 0 e 3 (status vindo do próprio erro, os demais erros do body-parser, logger injetável); #558: 0 e 3 (mensagem por ramo, `groupBModality` nulo, lista de permissão); #559: 2 bloqueios e 4 sugestões, todos de texto.
- **Decisões do usuário nesta fase:** (1) exportação da demo com conteúdo fixo representativo, em vez de recusa; (2) o endpoint de simulação segue sem tela; (3) um PR por item, na ordem do roadmap; (4) ADR-0026 retroativa e curta para os caches em processo; (5) todas as sugestões de cada revisão.
- **O que a implementação fez diferente do plano:** (a) **#534:** a demo é identificada pelo e-mail no service (não pelo controller), para falhar fechado; os tokens também ganharam teto (2.000 por canal) e o PDF informa a janela; a janela do log (12 meses) ficou menor que a retenção (730 dias), aceito sob a ADR-0014. (b) **#538:** medido 105 ms → 0,1 ms; truncamento em 512 caracteres; fora do corte, Edge e Opera apareceriam como Chrome (documentado). (c) **#537:** generalizado para todo erro de cliente do http-errors (400, 413, 415, 403), não só `entity.*`; o `createErrorHandler` passou a receber o logger da aplicação; um teste instável do login ("Ao vivo", passo aleatório do ticker) derrubou o CI e foi corrigido na mesma branch. (d) **#542:** o guard é lista de permissão (Convencional ou nulo), vale para qualquer alvo, e uma modalidade nova do Grupo B exige rótulo em tempo de compilação. (e) **#511:** o `.agents/docs/README.md` virou o índice canônico (26 ADRs) e o `03`, o `04` e a seção "Resolvidas" do `07` só remetem a ele; o protocolo de ADR do `CLAUDE.md` e de quatro skills manda acrescentar a linha no índice; o `10` ganhou a aba "Cálculos e tarifas" (desenhada e sem código); o `04` e o `06` foram reescritos contra `ci.yml`, `package.json` e `eslint.config.js`.
- **Lição — documentação também introduz drift:** o PR de documentação teve 2 bloqueios, e os dois eram afirmações novas nossas (o e2e "contra backend real", quando os 19 specs mockam a API com `page.route`; e a origem e os mapas da ADR-0026). Contagem copiada de laudo deve ser reconferida no código, e o que se infere de um arquivo só (o `ci.yml`) precisa ser conferido do outro lado (os specs).
- **Incidente — o `CHANGELOG.md` foi truncado no PR #557 (erro do assistente, reparado):** a correção da revisão do #537 reescreveu o arquivo gravando só o trecho final, e o squash levou isso (de 4.736 para 16 linhas). O histórico estava íntegro em `18cebd7` e foi restaurado em commit próprio, só com acréscimo (nenhuma linha anterior perdida, verificado com `diff`). **Lição aplicada:** o CHANGELOG só recebe acréscimo (`>>`), e o `git diff --stat` do arquivo é conferido antes de entregar o commit. Decisão do usuário: sem trava no CI.
- **`02-requisitos.md`:** nenhuma mudança (a fase não criou RF; o RF22 segue implementado só pela API, agora falhando fechado fora do Grupo B Convencional). **ADRs:** a 0026 nasceu na fase; a próxima é a 0027, a do #535.

**Fase 33 detalhada de objetivo para 3 itens e 1 épico:** medir e decidir o armazenamento (#535), o épico do Painel (#518 → #519 → #520) e o refactor do `ConsumptionService` (#536), com parte dos pacotes #551 e #552 colada aos itens que mexem nos mesmos arquivos.

- **Por que esta ordem:** o #535 abre porque gera o baseline que o épico reaproveita (a massa de hoje tem 9 colunas, não 22). No épico, o #518 vem primeiro por ser a maior alavanca e a menor mudança; o #519 antes do #520 porque cria o helper de contagem de queries. O #536 fica por último e em etapas: fazê-lo antes adiaria o ganho barato, e em paralelo geraria conflito nos mesmos arquivos. A parte do #535 que depende do usuário (VPS e Neon) não bloqueia o épico; só a implementação do que a ADR decidir.
- **Por que a redistribuição dos pacotes:** a regra do bloco é que os pacotes ficam presos à fase em que se mexe nos mesmos arquivos. Cinco itens dos pacotes #551 e #552 tocam auth, Caddy, o scheduler de metas e a paginação, que as Fases 34, 35 e 36 vão abrir de qualquer forma.
- **Heranças da Fase 32 para a 33:** (1) mudou endpoint ou parâmetro que uma página chama? conferir os `page.route` do e2e; (2) "medir antes" (`06`): o baseline do #535 é a referência de todo ganho declarado; (3) cada afirmação nova em documento é conferida no código antes de escrever; (4) um PR por etapa e `revisao-codigo` em cada um; (5) o CHANGELOG só recebe acréscimo.
- **Riscos abertos da Fase 33:** (1) o #518 muda o que a tela mostra em três casos de borda (pergunta na chegada); (2) a ADR do #535 pode gerar um item grande (rollup ou tabela irmã) que não cabe nesta fase; (3) o #536 em três PRs sequenciais segura qualquer outra mudança em `consumption`.

**Pendências que dependem de você (fora do roadmap):**
- **Números da VPS e do Neon** (comandos prontos no baseline do #535), incluindo a contagem de `audit_logs` e de tokens do usuário demo que ficou pendente do #534; repetir após 7 dias.
- **Na chegada de cada item, uma decisão:** a semântica das janelas do #518 (os três casos de borda); se o erro de infraestrutura do resumo propaga, no #520; a opção de armazenamento da ADR-0027, no #535. As decisões antigas seguem: o `LOGIN` auditado a cada refresh (agora na Fase 34, com o #551 B-11), a política 403 × 404 (#545).
- As pendências do replanejamento de 2026-10-12 anterior seguem valendo: aplicar as migrações no Neon antes de depender do login de demonstração do staging, sincronizar o Claude Design com o que as fases criaram sem layout, o contraste do `.tag-accent` no tema escuro, o advisory do `braces`, as pendências da Fase 27 e a promoção `staging` → `main`, que agora leva as Fases 25 a 32 (a 32 não trouxe migração).

### Replanejamento de 2026-10-15 (fechamento da Fase 33)

**O que mudou:** os três itens da Fase 33 foram implementados **um PR por item do roadmap** (o épico #509 conta como um), todos contra `staging`, na ordem planejada, todos revisados pelo `revisao-codigo` e com os 15 checks do CI verdes (o e2e inclusive): #566 (#535, 8 arquivos, +304/−28, 3 commits) mesclado em 2026-10-14 às 21:57 UTC, #567 (épico #509, 34 arquivos, +1.262/−191, 4 commits: um por sub-issue e um das correções da revisão) às 23:56 UTC e #568 (#536, 24 arquivos, +3.363/−2.420, 4 commits) em 2026-10-15 às 22:41 UTC. As issues #535, #518, #519, #520, #509 e #536 estão fechadas, todas à mão (convenção de 2026-09-17: `Closes #N` não fecha a partir de branch que não é a padrão). A milestone `Endurecimento pós-Fase 30` fica com 35 issues abertas e 20 fechadas (eram 39 abertas ao fim da Fase 32: seis fechadas e duas novas, #564 e #565) e segue aberta até a Fase 36. A suíte do backend fechou a fase com 2.226 testes (2.191 ao fim da Fase 32) e a do frontend com 1.492 (1.485). A fase não trouxe migração.

- **Gate da fase: atingido para o Painel e o custo, parcial no armazenamento.** O Painel deixou de agregar o histórico inteiro do medidor, o custo mensal do Grupo A e da Branca deixou de ser N+1, e o armazenamento de `meter_readings` está medido e decidido (ADR-0027). O que ficou de fora é a proteção do Neon: o expurgo em lotes (#564) e a retenção menor do staging (#565) são as duas ações da ADR e seguem abertas, e o tamanho real do Neon ainda não foi medido (o usuário dispensou a medição nesta fase).
- **Riscos do plano, como terminaram:** (1) os três casos de borda do #518 foram aceitos pelo usuário, sem a alternativa de ancorar a janela no backend; (2) a ADR não gerou item grande: manteve a estrutura e deixou dois ajustes pequenos, ainda abertos; (3) o #536 não segurou nenhuma outra mudança em `consumption`, porque rodou no fim, num PR só.

**Medições (o ganho):**

| Consulta ou operação | Antes | Depois |
|---|---|---|
| `findAggregated` por hora, 1 medidor (janela de 3 h) | ~200 ms | 0,1 ms |
| `findAggregated` por dia (janela de 5 dias) | ~195 ms | ~2 ms (32–41 ms na VPS, com 40 dias de dado) |
| `findAggregated` por mês (janela de 1 mês) | ~196 ms | ~15 ms |
| `findLatestAggregatedForMeters` por hora, 11 medidores (janela de 3 h) | 702–1.048 ms | ~0,8 ms |
| Lista mensal do Grupo A, 6 meses | 35 queries | 10 |
| Lista mensal da Tarifa Branca, 6 meses | 17 queries | 7 |
| Comparação Convencional × Branca, 6 meses | 11 queries | 6 |
| Resumo de 50 áreas | 54 queries | 5 |

- **Como ler os números:** os tempos são os do baseline do #535 (Postgres local 18, 5,7 M linhas, execução quente, duas rodadas), comparando a mesma consulta sem e com a janela que o #518 passou a mandar; **não houve remedição no Painel depois da implementação**. As contagens de queries vêm de `countQueries` nos testes de integração, com 6 meses e somando as consultas de contexto (propriedade, medidor, distribuidora, bandeira, catálogo): o lote não cresce com os meses, mas o critério do #519 pedia 12 meses pelo endpoint, com o log de queries ligado, e a medição não foi feita assim. O resumo de 50 áreas subestima o ganho com propriedades, porque o Prisma já agrupa a busca de áreas por id.
- **Limites que seguem:** o histórico de 12 meses lê o ano inteiro do medidor (a janela é o próprio período); o resumo mensal de vários medidores ainda varre ~8% da tabela mesmo com janela (223–560 ms com 11 medidores, no local), porque o planner prefere varrer; o `EXPLAIN` do B-10 não foi refeito (com retenção de 365 dias o ganho só aparece com histórico de vários anos).

- **Revisão de cada PR (todas as correções aplicadas por decisão do usuário, "bloqueios + sugestões"):** #566: duas passadas, 1 bloqueio e 11 sugestões, depois 1 bloqueio e 6 sugestões (vários números e afirmações do baseline estavam errados: os blocos lidos pela varredura, o índice de um plano, uma porcentagem e o tempo da janela de hora e de dia); #567: 1 bloqueio e 8 sugestões (o teste do filtro de posse por Dispositivo passava com o controle removido; `mapWithConcurrency` só cumpria o contrato com limite 1; as consultas de posse liam o endereço sem precisar; a chave de cache não carregava o tamanho da janela); #568: 1 bloqueio e 8 sugestões, todas aplicadas menos a de levar a mudança do teto do revisor para um `chore` à parte. O bloqueio do #568 foi a regra de JSDoc, que deixou de enxergar o código movido; a sugestão de maior valor foi uma regressão de desempenho introduzida na própria divisão (o índice de consumo por posto do Grupo A reconstruído a cada mês), que a igualdade dos resultados não acusava.
- **Decisões do usuário nesta fase:** (1) ADR-0027: manter 365 dias e as 22 colunas, com dois ajustes baratos, em vez de rollup, tabela irmã ou zerar colunas antigas; (2) medir a VPS só em leitura e **não** medir o Neon nem os logs do Render; (3) #518 com a janela no frontend, aceitando os três casos de borda; (4) o épico #509 num PR só, com revisão e PR no fim dele; (5) o #536 num **PR só**, em vez de um por etapa, e o teto de diff do `revisao-codigo` subiu de ~1,2 mil para ~2,5 mil e depois para ~5,1 mil linhas; (6) todas as sugestões de cada revisão.
- **O que a implementação fez diferente do plano:**
  - **#535:** o gerador de massa passou a preencher as 22 colunas e o baseline nasceu em `2026-10-13-baseline-desempenho-meter-readings.md`; as estimativas de `backend/src/config/env.ts` e do RIPD §3.3 foram corrigidas (~3,1 GiB/ano no esquema novo; ~2,0 GiB extrapolados na VPS, que ainda roda o esquema antigo). A opção de zerar as grandezas por fase depois de N dias caiu (ganho de ~23%, `UPDATE` pesado, espaço só volta ao reúso depois do vacuum, e os 92 dias do laudo são o tamanho máximo do período, `MAX_COMPARE_PERIOD_DAYS`, não a idade do dado). Os critérios do Neon e dos logs do Render não foram feitos, por decisão do usuário. A ADR-0027 traz a condição de revisão (disco da VPS, expurgo sem margem, Análise de períodos longos pesada, usuário real).
  - **#518:** `latestRange(bucketSize, N)` devolve um descritor; as datas só são calculadas no `queryFn` e a chave da consulta leva o tamanho da janela, não as datas (o que resolve o B-09); `range` é obrigatório em `useConsumption` e `useConsumptionSummary`. As contas do Grupo A e da Branca usam **só o mês corrente** (o plano dizia corrente e anterior): mais barato, e o caso "sem dados" já estava aceito. `staleTime` de 1 h em `useDistributors` e `useTariffFlag` (B-01). O B-08 foi conferido e dispensado: o devtools não entra no bundle de produção. Mudanças visíveis aceitas: o "Consumo hoje" de um alvo com medidor e sem leitura no dia passa de 0 kWh para "—"; as comparações omitem quem não tem leitura no mês; a conta do Grupo A ou da Branca sem leitura no mês cai no estado vazio.
  - **#519:** o B-10 (`findMonthlyKwhForYears` com faixa em `minuteStart`) ficou aqui, como previsto; o helper `countQueries` nasceu em `queryCounter.ts` (o `prismaTest` repassa os eventos de query a ele); `list()` calcula o mês de Grupo A e Branca em lote e `compareBrancaToConvencional` usa um só `findKwhByPostGroupedByMonth`. Os testes comparam a página de 6 meses com 6 chamadas de 1 mês (resultado idêntico) e fixam um teto de queries.
  - **#520:** posse por `findMany` com `userId` no `where` para Propriedade, Área e Dispositivo (`resolveOwnedRootProperties`), medidores em lote (`findMeterIdsByTargets`) e cada distribuidora buscada uma vez. Custo dos itens em paralelo limitado: **um item por vez quando o lote tem Grupo A** (pico de seis conexões contra um pool de dez) e três por vez nos demais. **O `catch` que escondia erro de banco saiu**: id inexistente ou alheio segue fora do resultado, erro de pool propaga (há teste). O B-13 virou outro desenho: a propriedade lida pelo medidor sai sem os quatro campos de endereço cifrados (`PropertyWithoutAddress`), e não com o `select` de cinco campos do plano, porque os schedulers de demanda precisam dos campos de tarifa e demanda; o B-07 virou `select` das colunas de conexão. Agrupar o custo do Grupo A por propriedade não foi feito: cada propriedade tem o próprio medidor e nenhuma medição mostrou que importa.
  - **#536:** as três etapas num PR só: `ConsumptionService` de 1.856 linhas (1.779 quando o laudo o mediu) para 402, e de 12 para 9 dependências (7 repositórios e 2 calculadoras). Nasceram `billing/` (`GroupABillCalculator`, `GroupBWhiteBillCalculator`, `PropertyMonthCostCalculator`, `YearlyPropertyCostCalculator`, `BucketCostCalculator`, que não estava no plano, mais `createBillCalculators`, `monthWindow` e `billing.types`), `comparison/` (`PropertyComparisonService` e controller, mesmas URLs) e `shared/propertyBillingContext.ts`. O `loadOwnedPropertyBillingContext` serve às duas comparações; a `SimulationService` reaproveita só os passos soltos (`loadOwnedProperty`, `requireDistributor`, `requireFlagPer100Kwh`), porque não tem medidor e lê distribuidora e bandeira depois de validar o alvo, e o helper inteiro mudaria qual erro vence. O override de `max-lines-per-function: 90` foi **removido**, não trocado: `summary()` e `list()` foram divididos para caber no teto global de 60. A regra `jsdoc/require-jsdoc` passou a cobrir `billing/`, `comparison/` e `propertyBillingContext.ts`.
- **Pacotes #551 e #552:** feitos na fase B-07, B-10 e B-13 (#551) e B-01 e B-09 (#552); o B-08 foi dispensado. Seguem com a fase planejada: B-04, B-11 e B-15 (Fase 34), B-12 (Fase 35) e B-06 (Fase 36). Os itens feitos **ainda estão sem marca** nas listas das duas issues no GitHub.
- **Fora do plano, por pedido direto do usuário:** auditoria e endurecimento da produção (contêineres, proxy e backup), o guia `SEGURANCA-VPS.md` e o reinício do simulador da VPS, que apagou os medidores em memória até serem recriados (o seed não é idempotente, e isso está no guia). Entraram por commits diretos em `staging` em 2026-10-13 e foram revisados depois (2 bloqueios e 8 sugestões, aplicados). As ações que dependem do operador seguem no próprio guia.
- **Lições (heranças para as Fases 34–36):**
  1. **Mover código tira a trava de onde ela estava.** A regra de JSDoc cobria `src/modules/*/*.{service,repository,controller}.ts`; ao mover mais de mil linhas para subpastas, elas saíram da cobertura sem que o lint dissesse nada, e estendê-la expôs `@param` de objeto faltando em duas funções. O #533 (Fase 36) parte da cobertura real, e quem mover código para pasta nova confere os globs do `eslint.config.js`.
  2. **Resultado igual não é custo igual.** Dividir um método para caber no limite de linhas pode mudar o custo sem mudar a resposta; refactor puro pede revisão método a método, não só a suíte verde.
  3. **Teste de controle de acesso tem de falhar sem o controle.** O teste de posse do #567 passava com o filtro removido porque o dado do usuário alheio nunca chegava até o resultado; agora os dois lados têm medidor e leitura, e o controle é removido de verdade para ver o teste cair.
  4. **Número em documento é conferido de novo.** O baseline do #535 saiu com números e afirmações errados na primeira passada (mesma lição da Fase 32: documentação também introduz drift). Contagem ou plano copiado, inferido ou lembrado é reconferido na fonte antes de escrever.
  5. **Repositório público:** nenhum host, IP, usuário, nome de contêiner, caminho de deploy, URL de banco, credencial ou e-mail real em arquivo, PR, issue, comentário ou CHANGELOG; usar marcadores (`<usuario>@<host-da-vps>`), varrer o diff antes de entregar e dizer o mesmo aos subagentes de revisão. Vale para as Fases 34 e 35, que tocam perímetro, Caddy e operação.
  6. **Tamanho de PR:** o #567 passou da regra de ~1,2 mil linhas e o #568 chegou a ~5,8 mil, com a revisão feita commit a commit; o revisor pediu que a mudança de regra de governança (o teto novo) fosse num `chore` próprio, e o usuário manteve no PR. O que sobra é uma divergência a decidir (ver as pendências).
- **`02-requisitos.md`, `03-arquitetura.md` e ADRs:** nenhum RF novo. Os ponteiros de RN20, RN38, RN39 e RN41 do `02` passaram para `billing/GroupABillCalculator.ts` e `comparison/property-comparison.service.ts`, e o `03` lista `propertyBillingContext.ts` entre os helpers de resolução de `shared/`. A ADR-0027 nasceu na fase e o índice canônico tem 27 ADRs; a próxima é a 0028.

**A Fase 34 (Segurança: sessão, MFA e perímetro) é a próxima e continua como está no plano, "será detalhada ao chegar"; este fechamento não a detalha.**

**Pendências abertas ao fechar a fase (sem fase no plano):**
- **#564 (expurgo de `meter_readings` em lotes, P1 · S) e #565 (retenção menor no staging, P1 · XS).** São as duas ações da ADR-0027 e nasceram depois do plano da fase. Têm ordem fixa (o #565 depende do #564 e do número do Neon). **Proposta, ainda não decidida:** o #564 entra na Fase 35, junto do #553 B-14 (o mesmo expurgo de retenção: o B-14 isola cada etapa do `retention.service.ts`, o #564 apaga `meter_readings` em lotes) e o #565 logo depois; se a medição do Neon mostrar que o plano gratuito enche antes disso (a estimativa do baseline é de ~59 dias a 8,6 MiB/dia só de `meter_readings`), os dois passam à frente da Fase 34.

**Pendências que dependem de você (fora do roadmap):**
- **O tamanho do Neon**, para fechar o #565: `SELECT pg_size_pretty(pg_database_size(current_database()))` no banco do staging.
- **Depois da promoção `staging` → `main`:** repetir na VPS o bloco de comandos do baseline (tamanho com as 22 colunas) e o `EXPLAIN` do `findAggregated` por dia, porque com 40 dias de dado o planner da VPS escolheu o índice por `minuteStart`, pior que o composto por medidor (o #518 pedia remedir).
- **Uma decisão de processo:** a regra do bloco ("PR acima de ~1,2 mil linhas se quebra") e o teto do `revisao-codigo` (~5,1 mil) divergem; dizer qual vale para o planejamento das Fases 34–36.
- **Marcar nas issues #551 e #552** os itens feitos (B-07, B-10, B-13; B-01, B-09; B-08 dispensado).
- As pendências do replanejamento de 2026-10-12 anterior seguem valendo: aplicar as migrações no Neon antes de depender do login de demonstração do staging, sincronizar o Claude Design com o que as fases criaram sem layout, o contraste do `.tag-accent` no tema escuro, o advisory do `braces`, as pendências da Fase 27 e a promoção `staging` → `main`, que agora leva as Fases 25 a 33 (a 32 e a 33 não trouxeram migração).

### Replanejamento de 2026-10-15 (detalhamento da Fase 34)

**O que mudou:** a Fase 34 deixou de ser "será detalhada ao chegar" e passou a 6 itens de execução mais uma decisão (#545): #539 (+ B-15), e o épico #508 com #513 (+ B-11), #514 (+ B-04), #515, #516 e #517. Nenhuma issue nova; nenhum RF novo. Todas as afirmações abaixo foram conferidas no código de `staging` (HEAD `9d99192`), salvo o que está marcado como não medido.

- **Por que esta ordem:** o #539 não toca código de auth e dá retorno rápido no staging, então abre. No épico, #513 e #514 mexem nas mesmas funções do `auth.service.ts` (ordem para evitar conflito); o #515 vem depois pelo mesmo arquivo; o #516 é a única UI; o #517 fica por último porque renomeia cookies e desloga todos no deploy, e leva junto `iss`/`aud` do JWT de sessão e a remoção do `express.urlencoded` para um único evento de logout.
- **O que o código mostrou e difere do plano anterior:**
  1. **#539 já estava pela metade:** o Caddy ganhou `Referrer-Policy` e `Permissions-Policy` no endurecimento de 2026-10-13, fora do plano; sobram o `headers:` do Render, a CSP por header e o B-15. `'unsafe-inline'` em `style-src` fica (o sonner injeta `<style>` em runtime).
  2. **#549 e #550 em parte também:** `no-new-privileges`, `cap_drop` (simulador e proxy) e o `umask` do backup já entraram no mesmo commit; os corpos das issues não dizem isso.
  3. **#514 não deriva o início da sessão do primeiro token**, como o laudo sugere: o expurgo apaga refresh token revogado após 30 dias, quase o prazo do teto. Coluna `sessionStartedAt`.
  4. **#513 e as contas demo compartilhadas:** o reuso hoje revoga o usuário inteiro; com os JWTs revogados, um visitante derrubaria todos os outros na hora. Recomendação de escopo por sessão (decisão na chegada, ADR 0028).
  5. **#545 não é XS se a resposta for "404 em tudo":** 24 pontos de "Acesso negado" em 15 arquivos, e o `errorHandler` grava `ACCESS_DENIED` de cada `ForbiddenError`. Os módulos novos (metas, agendamentos, relatórios, sessões) já respondem 404 por filtrar o dono na query.
  6. **#516 mexe em UI sem handoff** (regra de ausência do `10`); `DELETE` passa a ter corpo.
  7. **#517:** o `.env.example` fixa os nomes dos cookies, então o prefixo é aplicado pelo código em produção; o e2e mocka a API e só o staging real prova o `__Host-`.
  8. **#515:** o limite por `mfaToken` não barra quem tem a senha e refaz o login; o limite por conta é o lockout do `07` e fica fora.
- **Decisões do usuário nesta sessão (aprovou as recomendações):** (1) PR: #539 próprio e o épico #508 num PR com um commit por sub-issue; a regra de ~1,2 mil linhas vira referência (resolve a pendência de processo da Fase 33 para as Fases 34–36, e o #517 sai separado acima de ~2,5 mil linhas); (2) #564 e #565 ficam na Fase 35 (o tamanho do Neon não foi informado, e a proposta só muda se ele encher antes); (3) dos pacotes #549 e #550 entram só `DATABASE_URL` com TLS no boot e o `.dockerignore` da raiz.
- **Decisões que continuam para a chegada do item (com recomendação):** escopo da revogação no reuso e B-11 (#513); valor do teto (#514, 30 d); freio do `mfaToken` só por token (#515); diálogo de exclusão provisório com `TODO(design)` (#516); manter 403 e registrar a regra (#545).
- **ADRs previstas:** 0028 (ciclo de vida da sessão WEB: teto absoluto e escopo da revogação) e 0029 (recurso alheio: 403 × 404, se a decisão for registrar a regra). A próxima livre hoje é a 0028.
- **Não medido:** o `EXPLAIN` do expurgo de tokens (B-04) e a sintaxe de `headers:` do Render, que se confirma na documentação ao implementar.

**Riscos abertos da Fase 34:** (1) a promoção `staging` → `main` segue pendente com as Fases 25–33; as 2 migrações da 34 vão juntas (antes do código) e o logout global do #517 chegaria misturado a 9 fases, então a sugestão é promover as Fases 25–33 antes de mesclar o #517; (2) o anti-replay muda a experiência (segundo uso do código em 30 s é recusado); (3) o stream SSE aberto sobrevive ao logout até o #522.

**Pendências que dependem de você (fora do roadmap):**
- O tamanho do Neon, para fechar o #565 e decidir se #564/#565 sobem antes da Fase 35.
- Autorizar a edição dos corpos de #539, #549 e #550 (trechos já feitos) e a marcação dos itens feitos em #551 e #552.
- As pendências do replanejamento de 2026-10-15 (fechamento da Fase 33) seguem valendo, exceto a decisão de processo sobre o tamanho de PR, que ficou resolvida acima.

### Replanejamento de 2026-12-26 (itens avulsos da promoção)

**O que mudou:** três issues entram em "Itens avulsos, fora das fases": #636 (CodeQL e dependency review, P1, separada da #549), #637 (`overrides` de `effect`, P3) e #638 (pausas nos testes do backend, P3). A ordem das Fases 34–36 não muda.

- **#636 agora, na `staging`:** é pequena, só mexe no CI e entra na promoção em curso (PR #635). A #637 está presa à publicação do Prisma e a #638 é investigação sem efeito na produção.
- **Sem issue:** o `08` também prevê matriz Linux + Windows em PR para a `main`, que o `ci.yml` não tem.

### Replanejamento de 2026-12-26 (produção em dia; estado da Fase 34 e dos itens abertos)

**O que mudou desde o detalhamento da Fase 34:**

- **As Fases 19–33 chegaram à produção** (PR #569, 2026-10-18), o que encerra o risco (1) registrado no detalhamento da 34: o logout global do #517 não vai mais misturado a nove fases.
- **Hotfix #577** (PR #588): quem trocava de conta via o Painel da conta anterior. Entrou o fluxo de hotfix no kit.
- **Fase 34 começou:** #539 entregue (PR #589). O épico #508 não tem sub-issue iniciada.
- **Promoções de 2026-12-26** (PRs #635 e #659), com o deploy feito e os sites, o envio de e-mail e os 11 medidores conferidos pelo usuário. `main` e `staging` têm o mesmo conteúdo.
- **Itens fora das fases:** ver "Itens avulsos, fora das fases". Abertos: #637, #638, #660 e #661.

**Estado em 2026-12-26:** nenhum PR aberto, nenhum alerta de CodeQL ou do Dependabot; a milestone `Endurecimento pós-Fase 30` tem 35 issues abertas; a `Simulador IoT` tem a #315; o #576 segue esperando correção do `braces`.

**`02-requisitos.md`, `03-arquitetura.md` e ADRs:** nenhum RF novo e nenhuma ADR nova. A próxima ADR segue sendo a 0028.

**Pendências que dependem de você:**

- O tamanho do banco do staging, para fechar o #565 e decidir se #564/#565 passam à frente.
- O `EXPLAIN` do `findAggregated` por dia e o tamanho de `meter_readings` na VPS, agora que o esquema de 22 colunas está em produção (pendência da Fase 33).
- Conferir com `curl -I` os cabeçalhos nos dois ambientes (#539).
- O envio de e-mail funciona em produção, e o ROPA e a política de privacidade dizem que não há provedor contratado. Falta informar qual é e em que país processa os dados.
- Editar os corpos de #549 e #550 (trechos já feitos) e marcar os itens feitos em #551 (B-07, B-10, B-13) e #552 (B-01, B-09, B-15; B-08 dispensado).

**Ordem de retomada (decidida em 2026-12-26):**

1. **Ingestão de leituras, adiantada da Fase 35:** #444 → #541 → #445.
2. **Fase 34:** épico #508 (#513 → #517) e a decisão do #545.
3. **Resto da Fase 35:** #543 → épico #510 (#521–#524), #540, #547, #553, #564 e #565.
4. **Fase 36** e, por último, a Fase 31.

**Por que adiantar:** a ingestão parada é a única falha em aberto que já aconteceu em produção (2,8 dias sem leitura, com o `/health` em 200); a severidade da Fase 34 é reduzida pela ADR-0014; e as três issues não tocam os arquivos de autenticação.

### Replanejamento de 2026-12-26 (pendências fechadas antes de retomar as fases)

**O que mudou:**

- **#444** (PR #662): o simulador cria os 11 medidores ao subir em produção, e o script de carga passou a não duplicá-los. No mesmo PR saiu o #661.
- **E-mail e PROFIBUS** (PR #663): o envio passa a exigir STARTTLS quando a conexão não começa cifrada, e o RF09 e a arquitetura descrevem o PROFIBUS como stub (#660). Do #548 só o item de e-mail foi feito.

**Estado:** os dois PRs estão em `staging` e **ainda não foram promovidos**. As issues #444, #660 e #661 seguem abertas no GitHub até chegarem à `main`.

**Na próxima promoção:** conferir que os 11 medidores voltam sozinhos no deploy e que o e-mail de redefinição de senha chega, já que um servidor SMTP sem STARTTLS passa a ser recusado.

**Ordem de retomada:** a mesma decidida acima, agora a partir do #541.

### Replanejamento de 2026-12-27 (retry do MQTT entregue; épico de pendências avulsas)

**O que mudou:**

- **#541** (PR #664) está em `staging`: a conexão com o medidor que falha no boot é tentada de novo, com espera crescente, até o broker responder. O cenário manual (backend de pé antes do simulador) não foi executado.
- **Decisão do usuário:** as issues avulsas são tratadas **antes** de voltar aos épicos e às fases, agrupadas num único épico (#665, branch `epic/665-pendencias-avulsas`), com **uma branch, um CI completo e um PR**. Substitui a "Ordem de retomada" de 2026-12-26.
- **Exceção à trava de agrupamento da `criar-issues`** (épico acima de ~5 sub-issues vira branch de vida longa): assumida pelo usuário para não repetir CI e PR a cada item.

**Estado antes do épico:** 40 issues abertas. São 3 épicos com 13 sub-issues (#508, #510, #512) e 24 avulsas:

| Situação | Issues |
|---|---|
| Feitas | #444, #541, #660, #661 (fecham na promoção) e #552 (fechada em 2026-12-27) |
| Travadas por fora | #315 (sem equipamento de referência), #576 (`braces` sem correção), #637 (Prisma ainda traz o `effect` antigo) |
| Entram no épico | 16 existentes, mais a #666, aberta agora |

**Composição do #665 (18 sub-issues), em ordem de execução:**

| Bloco | Issues |
|---|---|
| Ingestão | #445, #540, #666 (excluir o alvo não encerra a conexão do medidor) |
| Arquitetura | #543 |
| Armazenamento | #564, #565 |
| Segurança | #545, #546, #547, #548, #549, #550 |
| Desempenho | #551, #553 |
| Qualidade | #544, #554, #638 |
| Documentação | #669 (P2 · S, o ROPA descreve como pendentes controles que o código já tem) |

**Decisões que travam partes do épico:** política 403 × 404 (#545); valor da retenção no staging, a partir do tamanho do banco (#565); lockout por conta e limite de 72 bytes na senha (#546); destino do backup fora do servidor (#550). Item sem decisão fica na issue, que permanece aberta.

**Ordem de retomada:**

1. **#667** (validação do destino de conexão), em PR próprio, e depois o **épico #665**.
2. **Fase 34:** épico #508 (#513 → #517).
3. **Fase 35:** épico #510 (#521–#524). O #543, pré-requisito do #522, sai no passo 1.
4. **Fase 36:** épico #512 (#533 → #530) e, por último, a Fase 31.

### Replanejamento de 2026-12-27 (#667 entregue; começa o épico #665)

**O que mudou:**

- **#667** (PR #668) está em `staging`. No deploy, um medidor EtherNet/IP ou Profinet sem porta e em rede interna precisa do host em `IOT_ALLOWED_HOSTS`, tanto para conectar quanto para ser editado.
- **Épico #665** é o próximo trabalho, começando pela ingestão (#445).

**Para acompanhar:**

- **Promoção:** recomenda-se promover a `staging` à `main` sem esperar o épico.
- **#638:** a suíte do backend voltou a estourar o tempo limite (6 testes de módulos não alterados, sem repetir na execução seguinte). Como cada falha custa uma rodada de CI, vale fazê-la no começo do épico.

### Replanejamento de 2026-12-27 (quatro sub-issues do #665 feitas; entra a #669)

**O que mudou:**

- **Feitas na branch `epic/665-pendencias-avulsas`,** ainda fora da `staging`: #445 (sinal de ingestão parada, ADR-0028), #540 (MQTT com TLS fora da rede interna, ADR-0029), #666 (excluir o alvo encerra a conexão do medidor) e #543 (Prisma só em repository e e-mail em `shared/`).
- **#669 (P2 · S)** entra no épico. Ao revisar o ROPA na #543, três trechos estavam atrás do código: a retenção de leituras e de eventos de alerta, a cifragem da senha do medidor e o TLS no SMTP.

**Para o deploy do épico:** reiniciar o Caddy e criar os monitores de ingestão (#445). Um medidor MQTT com broker público só volta a conectar quando o broker oferecer TLS (#540).

**Ordem:** segue a do épico, a partir do armazenamento (#564, #565). A #669 fica para o fim.

### Replanejamento de 2026-12-27 (#565 fechada; o staging vai mudar de hospedagem)

**O que mudou:**

- **#564** feita na branch do épico.
- **Decisão do usuário:** depois das issues e dos épicos abertos, o staging sai do Render e do Neon e passa para servidor próprio.
- **#565** fechada sem mudança, porque o limite de armazenamento que a motivou deixa de existir.

**Quando a migração do staging for planejada:** ela pede ADR, já que substitui decisões de hospedagem, e atualização do `DEPLOY.md`, do ROPA e da política de privacidade.

### Replanejamento de 2026-12-27 (épico #665 entregue, aguardando a `main`)

**O que mudou:**

- As 18 sub-issues executáveis do **#665** estão feitas na branch `epic/665-pendencias-avulsas`, no PR #678 para a `staging`. A #565 foi fechada sem mudança e entraram a #669 e a #677 (pedidos de troca de e-mail sem expurgo).
- **#638** resolvida: os testes esperavam o disco a cada commit, e o limite voltou a 5 s.

**Para o deploy:** os passos estão no corpo do PR #678.

**Próximo:** a Fase 34 (épico #508), seguida das Fases 35 (#510) e 36 (#512) e depois a Fase 31. A política de senha (#676) fica sem fase.

### Replanejamento de 2026-12-27 (#665 mesclado em `staging`)

**O que mudou:**

- O PR #678 foi mesclado em `staging`, com o CI local e o do GitHub passando. A revisão do PR não apontou bloqueio, e os ajustes sugeridos entraram antes do merge.
- As sub-issues do #665 estão fechadas. O épico e as entregas anteriores (#444, #541, #660, #661 e #667) continuam abertos e fecham quando chegarem à `main`.

**O que a entrega muda nas próximas fases:**

- **Fase 34:** o B-04 e o B-11 saíram com o #551, então o #514 e o #513 não os levam mais. As ADRs 0028 a 0031 foram usadas; a ADR do ciclo de vida da sessão WEB, prevista como 0028, passa a ser a 0032.
- **Fase 35:** o #543, pré-requisito do #522, está feito. No #524, o 429 do stream já espera 30 s antes de tentar de novo; o backoff nos demais erros segue por fazer.
- **Fase 36:** resta o épico #512.

**Próximo:**

1. Promover a `staging` à `main`, com os passos de deploy do PR #678 e os das entregas anteriores ainda não promovidas (#444, #541, #663 e #667).
2. Fase 34: épico #508 (#513 → #517).
3. Fase 35 (#510), Fase 36 (#512) e, por último, a Fase 31.

**Abertos:** os PRs do Dependabot #670 a #675 para a `staging`. O #674 e o #675 levam o TypeScript à versão 7, um salto de versão principal que pede conferência antes do merge.

### Replanejamento de 2026-12-28 (Fase 31 ampliada)

**O que mudou:**

- A Fase 31 passou de 2 para 17 itens, em três épicos: consumo realista e painel novo (A), Modbus TCP e RTU (B) e textos, e-mails e relatório PDF (C). Requisitos novos: RF50 a RF59, RN42 a RN49, RNF12 a RNF15, FNC014 e FNC015. O épico C não traz requisito novo por enquanto; as regras das frases de resumo do PDF entram no `02` no item 15.
- **Decisões do usuário:** o Modbus fica dentro do simulador, com TCP e RTU (ADR-0033); a configuração do simulador vai para um arquivo em volume (ADR-0034); o painel na VPS só é acessado por túnel SSH e pede o token do simulador; medidor fora do horário envia 0 W; a Metalúrgica Demo mantém todas as grandezas; a cópia de 2026-12-28 do canvas é o alvo das telas (ADR-0035); na contagem de medidores por rede vale a tela, e a FNC009 foi ajustada.
- A #444 e a #541 já cobrem a volta dos medidores depois de um reset. Gravar as mudanças do painel ficou na Fase 31.
- A decisão "Simulador Modbus TCP/RTU embutido × externo" saiu do `07`. A #315 deixa de esperar equipamento de referência na parte do Modbus.
- A milestone `Simulador IoT` deixou de ter data de vencimento.
- A ADR do ciclo de vida da sessão WEB, da Fase 34, passa a ser a 0036 (desde 2026-12-29, 0037: a 0036 ficou com o encerramento do ambiente no Render e no Neon, #689).

**Ordem:** épico A → Fase 34 (#508) → Fase 35 (#510) → Fase 36 (#512) → épico C → épico B. A milestone `Endurecimento pós-Fase 30` espera o épico A.

**Próximo:**

1. Promover a `staging` à `main`, o que já resolve a volta dos medidores na produção.
2. Abrir as issues do épico A e criar a branch a partir de `staging`.
3. Item 2 (configuração do simulador gravada em arquivo).

### Replanejamento de 2026-12-28 (kit v24.3 em `staging`)

**O que mudou:**

- O PR #679 atualizou o kit de desenvolvimento da v24 para a v24.3 e foi mesclado em `staging`. Nenhuma fase, prioridade ou ordem muda.
- Vale para os próximos itens:
  - o gitleaks (8.19 ou mais novo) roda no pre-commit e no pre-push, e cada máquina precisa tê-lo instalado;
  - como o repositório é público, o CI local completo deixa de ser exigido antes do PR: quem verifica é o CI do GitHub;
  - a etapa completa do CI passa a conferir a documentação;
  - as skills de construção rodam só os testes ligados à mudança.

A ordem e os próximos passos da entrada anterior continuam valendo.

### Replanejamento de 2026-12-28 (issues do épico A da Fase 31)

**O que mudou:**

- O épico A virou o #680, com as sub-issues #681 a #686 (itens 2 a 7), na milestone `Simulador IoT`.
- **Decisão do usuário:** todas as sub-issues são implementadas na branch `epic/680-simulador-consumo-realista`, sem branch nem PR próprios. A mesma regra passa a valer para os épicos das Fases 34, 35 e 36.
- Os épicos B e C só viram issues quando chegar a vez deles, depois das Fases 34, 35 e 36.

**Próximo:** #681 (configuração do simulador gravada em arquivo). A promoção da `staging` à `main` continua pendente.

### Replanejamento de 2026-12-29 (épico A da Fase 31 implementado, aguardando a `main`)

**O que mudou:**

- As seis sub-issues do #680 (#681 a #686) entraram na `staging` pelo PR #687, em 2026-12-29. Fora delas, a regra de que sub-issue de épico não tem branch própria entrou no `08` e nas skills.
- O gate da Fase 31 continua aberto: falta a leitura Modbus (épico B), os textos, e-mails e PDF (épico C) e a conferência na VPS.

**Para o deploy:**

- Antes do código, a migração aditiva do alerta só acima da faixa (#683) e, depois dele, o script `mark-alerts-only-above` uma vez.
- O consumo das contas de demonstração cai, porque as cargas passam a ter horários.
- Depois da promoção: conferir de fora que as portas 4100 e 1883 não respondem; reiniciar a VPS e anotar a hora da última leitura dos 11 medidores (critério 6 da #681, RNF12).
- Na promoção seguinte, apagar o `deploy/seed-simulator-devices.sh`.

**Da revisão do PR:** 3 bloqueios e 9 sugestões, todos corrigidos antes do merge. Os principais: seções do guia de segurança da VPS apagadas por engano, travamento do backend por host muito longo e a API do simulador aceitando tópico repetido.

**Próximo:** promoção da `staging` à `main` e, depois, a Fase 34 (#508).

### Replanejamento de 2026-12-29 (saída do Render e do Neon)

**O que mudou:**

- A decisão de 2026-12-27 foi executada: o PR #691 entrou na `staging` e os serviços no Render e o projeto no Neon foram excluídos pelo usuário em 2026-12-29. A ADR-0036 registra o encerramento e substitui as ADRs 0010 e 0013 e a parte de staging da 0012.
- A aplicação publicada passa a ter um único operador, no Brasil, sem transferência internacional. A Política de Privacidade foi para a versão 1.7.
- O stream de leituras funciona só na mesma origem. O item 11 da Fase 31 (Modbus RTU) deixa de citar o `Dockerfile` da raiz e o Render.
- Nenhuma fase, prioridade ou ordem muda.

**Para o deploy:** a conferência do e-mail de privacidade só vale a partir do deploy seguinte ao que a levar. Na promoção que a leva, atualizar o código e rodar `deploy/check-privacy-contact.sh frontend` à mão antes do script.

**Abertos:** #689 e #690 fecham quando chegarem à `main`.

**Próximo:** promoção da `staging` à `main` e, depois, a Fase 34 (#508).

### Replanejamento de 2026-12-29 (promoção em produção; épico A concluído)

**O que mudou:**

- A promoção #692 levou a `staging` à `main` e o deploy foi feito, com backup antes, a migração do alerta só acima da faixa e o script `mark-alerts-only-above` (10 alertas). Ficam em produção o épico A da Fase 31, o épico #665, a saída do Render e do Neon e as correções #444, #541, #660, #661, #667, #689 e #690.
- **RNF12 medido:** depois do reinício da máquina, os 11 medidores gravaram leitura nova em 73 segundos, sem comando. Era o último critério da #681; ela e o épico #680 foram fechados.
- Antes do deploy não havia leitura gravada fazia cerca de três horas. A causa provável é a #444, ainda não corrigida em produção naquele momento; os logs antigos não foram conferidos.
- As portas 4100 e 1883 não respondem de fora.
- A #513 pode começar: o épico A, que vinha antes da Fase 34, está em produção.

**Falta conferir (usuário):**

- Login de demonstração no Painel e e-mail de redefinição de senha.
- Monitor de `/health/ingestion` no Uptime Kuma e no serviço externo (`DEPLOY.md`).

**Na próxima promoção:** apagar o `deploy/seed-simulator-devices.sh`.

**No kit, sem issue:** o `.agents/scripts/projeto.mjs` só lê as cinco primeiras issues que um PR fecha, e as demais não vão sozinhas para In Review.

**Próximo:** Fase 34 (#508), com a decisão do escopo da revogação na #513. A ADR do ciclo de vida da sessão WEB é a 0037.

### Replanejamento de 2026-12-30 (fechamento da Fase 34)

**O que mudou:** o épico #508 foi implementado numa branch única, com um commit por mudança. Aguarda a `main`.

- **Diferente do plano:**
  - No reuso de refresh, as contas de demonstração perdem só a sessão afetada, porque muitos visitantes dividem a mesma conta. Com o login de demonstração desligado, vale a revogação de todas (ADR-0037).
  - O `express.urlencoded` e o `iss`/`aud` do JWT, previstos no #517, já estavam feitos.
  - A reautenticação recusada responde 403, e não 401, porque o 401 encerrava a sessão no frontend.
- **Achado no caminho:** o cookie CSRF de renovação não era legível pela SPA, e toda renovação web era recusada. Corrigido no épico.
- **Entraram no épico:** contraste das cores de status (#702 e #704), recarga com o token vencido (#703) e reconexão do tempo real (#705).
- **Antes da promoção:** conferir na `staging` login, alteração de dado, renovação, saída e os nomes dos cookies. O deploy encerra as sessões web uma vez, e há duas migrações aditivas.
- **Residual:** o stream aberto sobrevive ao logout por até 60 s, até o #522 (Fase 35).

### Replanejamento de 2026-12-31 (Fase 34 concluída em `staging`)

**O que mudou:**

- O PR #706 entrou na `staging` em 2026-12-31. As sub-issues do #508 estão fechadas; o épico fica aberto até chegar à `main`.
- As revisões do PR acrescentaram três correções ao épico: a renovação e o login que corriam junto com uma revogação (#707 e #708) e os pedidos pendentes de recuperação e de troca de e-mail quando a credencial muda (#709). O desafio do segundo fator e o logout também foram ajustados.
- Nenhuma fase, prioridade ou ordem muda.

**Para a promoção:**

- Conferir na `staging` login, alteração de dado, renovação, saída, nomes dos cookies, login de demonstração, redefinição de senha, espera do segundo fator e exclusão de conta.
- Duas migrações aditivas, aplicadas antes do código, e a variável `SESSION_ABSOLUTE_MAX` (padrão de 30 dias).
- O deploy encerra as sessões web uma vez. Backend e frontend sobem juntos.

**Milestone `Endurecimento pós-Fase 30`:** restam o épico #510 (Fase 35), o épico #512 (Fase 36), o #576 e o #508 até a promoção.

**Próximo:** promoção da `staging` à `main` e, depois, o épico #510.

### Replanejamento de 2026-12-31 (detalhamento do que falta da Fase 35)

**O que mudou:**

- O épico #510 foi detalhado. O #522 passa a cobrir todos os caminhos de revogação, e não só o `SessionService`. O #521 assume a reconexão do stream para pedir o detalhe de um medidor.
- O épico #510 não espera a promoção da Fase 34: as Fases 34 e 35 sobem juntas para a `main`. As conferências da Fase 34 continuam valendo, e o #508 fica aberto até lá.
- Nenhum item avulso entra na fase. Nenhum trata de tempo real ou ingestão; o #576 e o #637 seguem sem correção publicada (`braces` 3.0.3 é a última versão, e o Prisma ainda traz `effect` 3.20.0); o #315 é da Fase 31; o #676 aguarda decisão.

**Próximo:** épico #510; depois, detalhar a Fase 36.

### Replanejamento de 2026-12-31 (épico de tempo real entregue)

**O que mudou:** o épico #510 foi implementado e aguarda a `main`.

- **Diferente do plano:**
  - O #523 não foi implementado. Com 11 medidores e o processador quatro vezes mais lento, o re-render custa no máximo 10,5 ms por segundo.
  - No #522, o aviso leva só a conta, e cada stream refaz a checagem da própria sessão.
  - No #524, o acúmulo de listeners já não existia; só o intervalo de reconexão mudou.
- **Medição do #521:** num servidor real, com 11 medidores a 1 Hz, o evento `reading` cai de 730 para 163 bytes, ou de 470 para 105 KiB por minuto. A conferência no DevTools continua pendente.
- **Pendências abertas:** #710 (E2E de leitura obsoleta instável) e #711 (preparo lento dos testes de posse), as duas P3 e fora das fases.

**Milestone `Endurecimento pós-Fase 30`:** restam o épico #512 (Fase 36), o #576 e os épicos #508 e #510 até a promoção.

**Próximo:** promoção da `staging` à `main` e detalhamento da Fase 36.

### Replanejamento de 2026-12-31 (Fase 35 concluída em `staging`)

**O que mudou:**

- O PR #712 entrou na `staging` em 2026-12-31, com o CI aprovado. As sub-issues do #510 estão fechadas; o épico fica aberto até chegar à `main`.
- A revisão do PR mudou o que o replanejamento anterior registrou no #522: o aviso de revogação passa a chegar só às conexões das sessões afetadas. Ela também corrigiu uma revogação que se perdia na abertura do stream e a demora para reconectar depois do limite de conexões.
- Nenhuma fase, prioridade ou ordem muda.

**Para a promoção**, além do que a Fase 34 já pede:

- O evento `reading` mudou de formato, sem compatibilidade com o anterior. Backend e frontend sobem juntos. A Fase 35 não traz migração nem variável nova.
- Conferir na `staging` as leituras ao vivo no Painel, as grandezas por fase na aba Grandezas Elétricas e o fechamento do stream ao sair.
- Conferir no DevTools os bytes por minuto do `/api/iot/stream` (critério 1 do #521).

**Próximo:** promoção da `staging` à `main` e detalhamento da Fase 36.

### Replanejamento de 2026-12-31 (detalhamento da Fase 36)

**O que mudou:**

- O épico #512 foi detalhado, com o débito de cada trava medido de novo. O #532 passa à frente do #533, e o #533 sobe de M para L.
- O #710 e o #711 entram na fase: CI instável atrapalha mais com uma promoção grande pela frente.
- O #576 e o #637 continuam sem correção publicada (`braces` 3.0.3 é a última versão, e o `@prisma/config` ainda traz `effect` 3.20.0); o #676 aguarda decisão; o #315 é da milestone do simulador.
- **A promoção à `main` fica para depois**, por decisão do usuário: a maior parte do que falta sobe de uma vez (Fase 36 e épicos C e B da Fase 31). Até lá, as correções da Fase 34 ficam fora de produção. Em 2026-12-31 o lote tinha 37 commits, 265 arquivos e 2 migrações. As conferências das Fases 34 e 35 continuam valendo.

**Próximo:** épico #512; depois, os épicos C e B da Fase 31.

### Replanejamento de 2026-12-31 (pendências avulsas viram a Fase 37)

**O que mudou:**

- As seis issues abertas fora de épico foram agrupadas, por decisão do usuário: #710, #711, #676, #315, #576 e #637. O #710 e o #711 saem da Fase 36.
- Quatro delas não podem começar agora (decisão, dispositivo real ou publicação de terceiro), e o épico fica aberto até que possam.

**Próximo:** épico #512; depois, o #710 e o #711, e os épicos C e B da Fase 31.

### Replanejamento de 2027-01-01 (Fase 36 implementada)

**O que mudou:**

- O épico #512 entrou na `staging` em 2027-01-01, pelo PR #714, na ordem prevista, e foi fechado no mesmo dia. O código ainda depende da promoção para chegar à `main`.
- **#532:** além do lint, a trava da raiz cobre os arquivos de infraestrutura (`.env.example`, `.gitignore`, `Dockerfile`, compose e `deploy/*.sh`), que também tinham citação de issue e de fase. Nome de teste foi reescrito, mas nenhuma trava o verifica.
- **#533:** 416 pontos documentados em 74 arquivos.
- **#531:** uma regra local substituiu o seletor, que contava um erro por string e deixaria passar um valor novo numa string já catalogada. Sete valores viraram token. Restam 111 ocorrências, contadas nas supressões.
- **#530:** a verificação entra no `npm run lint` de cada pacote, sem mudança no workflow do CI. Na revisão, o arredondamento para a dezena se mostrou grosso para complexidade, que passou a ser arredondada de 5 em 5; as linhas por função continuam na dezena.
- **#715:** sub-issue aberta durante a revisão. Saiu da `AppError` o `isOperational`, que nenhum código lia.
- **Revisão:** o PR passou por duas. A primeira bloqueou dois blocos de documentação que prometiam garantias de segurança que o código não dá, e apontou furos nas travas; tudo foi corrigido antes do merge. Boa parte dos blocos tinha sido escrita a partir da assinatura e do começo de cada função, e bloco desse tipo precisa ser lido contra o corpo inteiro.
- **Milestone `Endurecimento pós-Fase 30`:** continua aberta só com o #576, que depende de publicação de terceiro. Na promoção é preciso decidir se ele sai da milestone para ela fechar.

**Para a promoção:** a Fase 36 não traz migração nem variável nova. Como o #531 troca classes em telas, conferir na `staging` os rótulos em caixa alta, as entrelinhas dos títulos, os vãos entre blocos e os cards de meta e de demanda do Painel, que ficam mais baixos porque o `cn()` deixou de descartar a entrelinha dos valores. Em 2027-01-01, o lote entre a `main` e a `staging` tinha 53 commits, 424 arquivos e as mesmas 2 migrações.

**Próximo:** épico #713 (Fase 37), começando pelo #710 e pelo #711, e depois os épicos C e B da Fase 31.

### Replanejamento de 2027-01-02 (Fase 37 implementada)

**O que mudou:**

- O épico #713 foi implementado na própria branch. O código ainda depende do merge na `staging` e da promoção para chegar à `main`.
- **#710 e #711:** as duas instabilidades eram dos testes. No E2E, a leitura com hora fixa já chegava obsoleta quando a tela demorava a carregar. No backend, o preparo dependia do DNS da máquina para um nome inventado.
- **#676:** a senha passa a exigir 15 caracteres, com composição e sem espaços, e é recusada se constar na lista de vazadas. A composição e a recusa de espaços divergem do `05`, por decisão do usuário (ADR-0041, RN53).
- **#719 e #720:** sub-issues abertas durante o trabalho. O gerenciador de conexões passou a ser entregue ao `createApp`, e uma falha ao conectar um medidor deixou de derrubar o backend.
- O #315, o #576 e o #637 saíram do épico. A Fase 37 fecha sem eles.

**Para a promoção:** a Fase 37 não traz migração nem variável nova. Conferir na `staging` o cadastro e a redefinição de senha com a regra nova, e a conexão de um medidor ao ser criado e ao ser editado, porque o `server.ts` é quem passa a entregar o gerenciador e nenhum teste cobre essa linha.

**Próximo:** épicos C e B da Fase 31.

### Replanejamento de 2027-01-02 (Fase 37 mesclada em `staging`)

**O que mudou:**

- O PR #721 foi mesclado na `staging` em 2027-01-02, às 13:08 UTC.
- A revisão aprovou sem bloqueios e deixou sete sugestões, todas implementadas no mesmo PR. O seed de demonstração confere a senha antes de apagar as contas. A senha que é só uma palavra comum com números e símbolos passou a ser recusada, e a lista de vazadas guarda o hash de cada entrada. Uma falha ao buscar a configuração de um medidor é tentada de novo. O `server.ts` deixa de compilar sem o gerenciador de conexões, o que cobre a linha apontada no replanejamento anterior como sem teste.
- O #722 entrou como sub-issue: o `.env.example` dizia que a senha aleatória do seed era impressa.
- O CI falhou uma vez depois dessas correções, por um teste que dependia do relógio e por um alerta do CodeQL sobre o hash da lista, que passou de SHA-256 para scrypt. As duas correções entraram antes do merge.
- O `Closes` não fecha o épico fora da branch padrão, então o #713 é fechado à mão.

**Para a promoção:** sem migração nem variável nova. Nos ambientes que definem `DEMO_SEED_PASSWORD`, conferir se o valor atende à regra nova, porque o seed para quando não atende. Continuam valendo as conferências do replanejamento anterior.

**Milestones:** nada a fechar. Com o #713 fechado, a `Endurecimento pós-Fase 30` fica só com o #576, a decidir na promoção.

**Próximo:** épico C da Fase 31 (itens 13 a 17). A conferência da cópia nova contra o que mudou desde 2026-12-28 achou a regra de senha, registrada no item 13. As demais telas não foram comparadas.

### Replanejamento de 2027-01-02 (épico C da Fase 31 implementado)

**O que mudou:**

- O épico C virou o #724, com as sub-issues #725 a #729 (itens 13 a 17), implementadas na branch `epic/724-revisao-design`. O código ainda depende do merge na `staging` e da promoção para chegar à `main`.
- **#725:** textos do app e da landing na cópia nova e mensagens de erro em português. A Política de Privacidade vai para a 1.8, os Termos para a 1.1 e a versão do consentimento para 1.8. As telas de senha seguem a RN53, e não os 8 caracteres da cópia.
- **#726:** os quatro e-mails usam um modelo comum, com o logo anexado à mensagem. Falta vê-los num cliente de e-mail real.
- **#727 a #729:** os relatórios em PDF têm capa, cabeçalho e rodapé comuns, indicadores e gráficos. As regras das frases de resumo entraram no `02` como RN54, RN55 e RN56. O CSV não mudou.
- **Faixa de tensão (RN56):** os limites foram conferidos no Anexo 8.A da REN ANEEL 956/2021, numa cópia hospedada por terceiro. Revisões posteriores do Módulo 8 não foram verificadas.
- **Fica de fora:** o PDF da exportação de dados pessoais mantém a identidade antiga, e a validação do servidor sem mensagem própria ainda responde em inglês, o que só se alcança fora da interface. A citação da REN ANEEL 1.000/2021, art. 301, na nota do relatório de demanda veio do desenho e não foi conferida.

**Para a promoção:** o épico C não traz migração nem variável nova. Conferir na `staging` os PDFs de cada tipo com dados de demonstração, um e-mail recebido de fato quando houver provedor, e um cadastro novo gravando o consentimento na versão 1.8. Continuam valendo as conferências do replanejamento anterior.

**Próximo:** épico B da Fase 31 (itens 8 a 12).

### Replanejamento de 2027-01-02 (épico C da Fase 31 mesclado em `staging`)

**O que mudou:**

- O PR #730 foi mesclado na `staging` em 2027-01-02, às 18:00 UTC.
- A revisão pediu mudanças, com dois bloqueios e oito sugestões, todos implementados no mesmo PR. Um dia isolado apagava o trecho de linha anterior nos gráficos diários, e a frase da meta comparava o mês em curso com a meta inteira.
- O CI falhou uma vez: o teste da versão do consentimento procurava o cabeçalho antigo da Política de Privacidade.
- **#731:** sub-issue aberta durante a revisão. Uma tabela que começava no fim da página saía com o cabeçalho duplicado, defeito anterior ao épico.
- **Regras:** a RN54 deixa o mês em curso fora da frase da meta, a RN55 diz "até a emissão" quando o mês não terminou, e a RN56 passa a deduzir a tensão nominal da fase de maior média.
- O `Closes` não fecha o épico fora da branch padrão, então o #724 é fechado à mão.

**Para a promoção:** o épico C não traz migração nem variável nova. A aparência dos PDFs não foi conferida depois das correções: abrir um de qualidade de energia com falhas de leitura, um de demanda na modalidade Azul e o mensal do Grupo A. Continuam valendo as conferências dos replanejamentos anteriores.

**Próximo:** épico B da Fase 31 (itens 8 a 12), que ainda não tem issues.

### Replanejamento de 2027-01-02 (detalhamento do épico B e ordem da promoção)

**O que mudou:**

- O épico C sobe à `main` antes de o épico B começar.
- **Item 8:** ganhou o critério 8, com os limites de unidade, velocidade e intervalo. Hoje o servidor aceita qualquer número nos três campos. O intervalo para em 4 segundos porque o padrão atual, de 5, coincide com o limite de leitura obsoleta da RN30.
- **Itens 9 e 11:** o teste de integração fica no backend e sobe o simulador como processo, porque são pacotes separados.
- **Item 9:** o arquivo de estado vai para a versão 3.
- **Item 11:** a instalação do `socat` foi testada e deixou de ser a principal incerteza.
- A #315 segue aberta só para o PROFINET, e a #723 fica fora do épico.

**Próximo:** promover a `staging` à `main` e depois abrir as issues do épico B (itens 8 a 12), na milestone "Simulador IoT".
