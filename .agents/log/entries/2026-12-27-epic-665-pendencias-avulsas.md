## 2026-12-27 — Alerta de ingestão parada

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #445
- **O que mudou:** `GET /health/ingestion` responde 503 quando há medidor do qual esperar leitura e nada é gravado há mais que `INGESTION_STALE_AFTER_SECONDS` (padrão 300). A rota é exposta pelo Caddy, e o `/health` continua como estava.
- **Decisão:** ADR-0028.
- **Para o deploy:** reiniciar o Caddy e criar o monitor no Kuma e no serviço externo (`DEPLOY.md`).
- **Pendências:** nenhuma.

## 2026-12-27 — MQTT com TLS fora da rede interna

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #540
- **O que mudou:** broker que `IOT_ALLOWED_HOSTS` não cobre conecta por `mqtts://` com o certificado verificado. Dentro da lista, o TLS é opcional, pela caixa "Conexão cifrada (TLS)" do formulário do medidor.
- **Decisão:** ADR-0029.
- **Para o deploy:** medidor MQTT já cadastrado com host público só volta a conectar quando o broker oferecer TLS. Os 11 da demonstração não mudam.
- **Pendências:** nenhuma.

## 2026-12-27 — Exclusão em cascata encerra a conexão do medidor

- **Tipo:** fix
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #666
- **O que mudou:** excluir imóvel, área, dispositivo ou conta apagava o medidor no banco e deixava a conexão dele ativa até o servidor reiniciar. Agora, depois de cada `DELETE` bem-sucedido em `/api`, o worker compara os medidores que mantém em memória com os do banco. Para os que sumiram, encerra a conexão e descarta os baldes pendentes, a última leitura e os episódios de alerta. A exclusão direta de um medidor passa pelo mesmo caminho.
- **Limite:** medidor apagado fora da API, ou uma consulta que falhe, só é resolvido na próxima exclusão ou no reinício.
- **Para o deploy:** nada.
- **Pendências:** nenhuma.

## 2026-12-27 — Prisma só em repository e e-mail em `shared/`

- **Tipo:** refactor
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #543
- **O que mudou:** a consulta de medidores do stream SSE foi para o `MeterRepository` (`findIdsOwnedBy`), e a regra de posse por imóvel, área ou dispositivo ficou escrita em um só lugar nele. Fora de repository, o Prisma entra só como tipo nos módulos. O e-mail saiu de `modules/auth` para `shared/email/`, com os mesmos assuntos e corpos.
- **Travas:** o dependency-cruiser ganhou a regra `prisma-only-in-repository`, e o client gerado voltou ao grafo para ela poder enxergá-lo. Como a consulta por um client injetado não aparece como import, o ESLint também a recusa, reconhecendo o client pelo nome (`prisma` ou `prismaClient`). As duas falharam com uma violação posta de propósito.
- **Documentação:** `03-arquitetura.md` e `ROPA.md` atualizados e revisados por inteiro no texto, sem mudança de conteúdo além dos caminhos e das travas.
- **Para o deploy:** nada.
- **Pendências:** #669, aberta como sub-issue do #665 e incluída no roadmap: o `ROPA.md` descreve como pendentes controles que o código já tem.

## 2026-12-27 — Expurgo de leituras em lotes

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #564
- **O que mudou:** o expurgo de `meter_readings` apaga um dia por transação. Se for interrompido, o que já saiu continua apagado e a execução seguinte termina. Na tabela inteira (5,7 milhões de linhas), o maior lote levou 16,6 s, contra o teto de 120 s. A medição está no baseline de 2026-10-13.
- **Correção fora do escopo:** o teto de `RETENTION_PURGE_STATEMENT_TIMEOUT_MS` não valia, porque o Prisma encerra a transação interativa em 5 s por padrão. Atingia todos os expurgos que usam `withPurgeTimeout`.
- **Para o deploy:** nada.
- **Pendências:** nenhuma.

## 2026-12-27 — Retenção do staging fica como está

- **Tipo:** docs
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #565
- **O que mudou:** a issue foi fechada sem alteração de configuração. O staging vai trocar de hospedagem depois das issues e dos épicos abertos, decisão registrada no roadmap.
- **Pendências:** nenhuma.

## 2026-12-27 — Recurso de outra conta responde 404

- **Tipo:** fix
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #545
- **O que mudou:** imóveis, áreas, dispositivos, medidores, leituras, consumo, simulação, demanda, alertas e contratos de outra conta respondem 404 com a mesma mensagem de um id inexistente. Antes respondiam 403. A tentativa continua na auditoria. Os 403 de conta de demonstração, papel, CSRF e `/api/users/:id` não mudam.
- **Correção na auditoria:** o registro de acesso negado gravava `resourceId` nulo, porque o Express limpa `req.params` antes de o erro chegar ao handler. O id agora vem do caminho quando ele o traz logo depois do nome do recurso.
- **Decisão:** ADR-0030.
- **Para o deploy:** nada.
- **Pendências:** nenhuma.

## 2026-12-27 — Autenticação e API: seis correções da auditoria de segurança

- **Tipo:** fix
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #546
- **O que mudou:**
  - O login compara a senha contra um hash mesmo quando o e-mail não tem conta, e o "esqueci minha senha" responde sem esperar o SMTP.
  - As rotas de autenticação ganharam um teto por IP (`AUTH_IP_RATE_LIMIT_MAX`, padrão 30 por janela), somado ao limite por IP e e-mail.
  - Os tokens têm algoritmo, emissor e audiência fixos, e o intermediário do MFA usa audiência própria.
  - A API deixou de aceitar corpo de formulário.
  - A senha nova tem no máximo 72 bytes, o limite do bcrypt. O login não mudou.
  - O filtro por ação da auditoria administrativa usa a mesma lista que o tipo, e passou a aceitar `SESSION_REVOKE` e `REVOKED_TOKEN_USE`.
- **Decisão:** sem bloqueio de conta. O item continua aberto no `07`.
- **Para o deploy:** tokens emitidos antes deixam de valer. A sessão web se renova pelo refresh token, e a mobile precisa de novo login.
- **Pendências:** sugeridas, sem issue ainda: conferir senha contra lista de senhas vazadas e alinhar a política de senha ao `05` (mínimo de 15 caracteres sem MFA, sem regras de composição).

## 2026-12-27 — Logs, tempo real e reconexão de medidores

- **Tipo:** fix
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #547
- **O que mudou:**
  - O log de requisição não leva a query string, onde viajava o ticket do tempo real, e grava o IP mascarado.
  - Cada conta mantém até 5 conexões de tempo real, e os tickets são limitados a 30 por minuto em cada sessão. Nas contas de demonstração o teto de conexões é por sessão.
  - O destino do medidor é resolvido e validado a cada conexão, inclusive nas que o adaptador refaz sozinho. Nome listado em `IOT_ALLOWED_HOSTS` continua como estava.
- **Decisão:** `trust proxy` fica em 1, que é o que a produção pede. A dúvida da issue era sobre o staging que vai ser desativado.
- **Para o deploy:** nada.
- **Pendências:** nenhuma.

## 2026-12-27 — Conta demo, travas de lint e simulador

- **Tipo:** fix
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #548
- **O que mudou:**
  - A conta de demonstração não exclui relatório e guarda os 10 relatórios manuais mais recentes. Um PDF mensal com o mês preenchido tem cerca de 4 KB.
  - O lint recusa `$queryRawUnsafe` e `$executeRawUnsafe` no backend, fora dos testes, e `dangerouslySetInnerHTML` no frontend. A única exceção é o `SET LOCAL` do expurgo.
  - No simulador, `/api/broker/info` pede o token e o stream de status abre com um ticket de uso único. O painel pede outro ticket a cada reconexão.
  - Os três ajustes de e-mail da issue já estavam no código, com teste.
- **Decisão:** as notificações da conta demo continuam como estão, porque ficam em memória e são geradas de novo.
- **Para o deploy:** API e painel do simulador sobem juntos.
- **Pendências:** nenhuma.

## 2026-12-27 — Endurecimento de contêineres e varredura das imagens

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #549
- **O que mudou:**
  - A raiz ganhou um `.dockerignore`, e os três passam a excluir qualquer arquivo de ambiente, em qualquer pasta.
  - As imagens dos Dockerfiles, do compose, do gitleaks e do Trivy são fixadas por digest. O Dependabot passa a cobrir a raiz, os Dockerfiles e o compose.
  - No compose, nenhum contêiner ganha privilégio. Postgres e backend perdem as capabilities, e o Postgres recebe de volta só o que a inicialização usa. Há variáveis opcionais de limite de memória e CPU.
  - O CI ganhou o job `image-scan`, que reprova vulnerabilidade alta ou crítica com correção publicada nas imagens do backend e do simulador.
  - As imagens finais do backend e do simulador não levam mais `npm` nem `npx`. Migração e seeds chamam `prisma` e `tsx` direto.
- **Decisão:** tirar o `npm` em vez de excluir a pasta dele da varredura. O Postgres de teste do CI continua por tag, porque é descartável.
- **Para o deploy:** na primeira promoção, rodar `git pull --ff-only origin main` antes do `update-production.sh` (`DEPLOY.md`). Postgres, Caddy e Uptime Kuma são recriados uma vez. Sem as variáveis, não há limite de memória nem de CPU.
- **Pendências:** nenhuma.

## 2026-12-27 — TLS do banco, inventário de segredos e backup

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #550
- **O que mudou:**
  - Em produção, o backend só sobe com banco fora da máquina se a URL pedir `sslmode=require` ou `verify-full`. Um teste falha se o driver passar a aceitar `require` sem conferir o certificado.
  - O runbook ganhou o inventário de segredos, a ordem em caso de vazamento e o passo a passo de cada troca.
  - Correções no mesmo runbook: a redefinição de senha por `UPDATE` não existia, revogar sessão precisa alcançar `refresh_tokens`, as consultas do `audit_logs` usavam nomes de coluna errados e o export não traz consumo.
- **Decisão:** sem cópia externa dos backups, porque o banco só tem dado sintético (ADR-0014). Registrada no `DEPLOY.md`.
- **Para o deploy:** onde o banco for externo, conferir o `sslmode` da `DATABASE_URL` antes de promover.
- **Pendências:** o próximo teste de restauração fica para a mudança de servidor.

## 2026-12-27 — Renovação de sessão fora da trilha de auditoria e agrupamentos sem cópia

- **Tipo:** feature (com um refactor)
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #551
- **O que mudou:**
  - A renovação de sessão deixa de gravar `LOGIN` em `audit_logs` (ADR-0031). Login, logout, reuso de refresh token e uso de token revogado seguem registrados.
  - `groupSessionsForExport` e o `GoalAlertScheduler` montam os grupos com `push`, em vez de copiar o array a cada item.
  - ROPA §5 informa que a renovação não é registrada; o roadmap da Fase 34 deixa de carregar os dois itens que iam com o #513 e o #514.
- **Decisão:**
  - Sem índice para o expurgo de `auth_tokens`, `refresh_tokens` e `password_resets`. Medido num Postgres descartável com 500 mil linhas em cada tabela: apagando 1% delas, cada `DELETE` levou de 0,1 a 0,55 s. Apagando metade de uma vez, `auth_tokens` levou de 0,5 a 1,7 s, `refresh_tokens` cerca de 2,5 s e `password_resets` de 0,2 a 11,9 s. A leitura sequencial custa cerca de 0,1 s; o resto é a exclusão e a chave estrangeira de `refresh_tokens`, que um índice em data não reduz. O teto do expurgo é de 120 s.
  - Sem teto de `pageSize` próprio: `/api/meter-readings` não pagina e a tela de consumo pede 30 itens por página.
- **Pendências:** nenhuma.

## 2026-12-27 — Jobs, worker IoT e estado em memória

- **Tipo:** fix (com um refactor)
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #553
- **O que mudou:**
  - O `AlertEvaluator` deixa de gravar o mesmo episódio duas vezes quando amostras chegam durante o fechamento ou quando só a notificação falha. Se a gravação do evento falhar, a amostra seguinte tenta de novo. A contagem de um alerta desabilitado é descartada.
  - Os alertas de demanda e o rollup de demanda ignoram um ciclo que começa antes de o anterior terminar. Nos alertas, a sobreposição notificava em dobro.
  - Cada etapa do expurgo de retenção falha sozinha, com o nome no log e `null` no resumo.
  - A leitura inválida passa a registrar só o nome dos campos recusados, com um `warn` por sequência de inválidas de cada medidor.
  - Na notificação, `alertId` virou `sourceId` e `sourceType`. A entrada do usuário sai da memória quando a lista esvazia.
- **Decisão:**
  - Sem índice de episódios por usuário (o `Map` tem no máximo uma entrada por alerta) e sem guarda nos schedulers de 24 h nem no rollup por minuto, onde ela atrasaria a gravação dos outros medidores.
  - A poda dos mapas por medidor já é feita na exclusão. A leitura em bloco dos protocolos industriais ficou anotada na Fase 31.
- **Para o deploy:** o formato da notificação mudou, então backend e frontend sobem juntos. As notificações ficam só em memória e não há migração.
- **Pendências:** corrigida fora da lista da issue: excluir um alerta em disparo respondia com erro de chave estrangeira, já com o alerta removido, e ele continuava na lista dos que disparavam. O e2e `realtime.spec.ts` não rodou por falta do navegador da versão instalada do Playwright.

## 2026-12-27 — Formulário de propriedade dividido em componentes

- **Tipo:** refactor
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #544
- **O que mudou:**
  - `PropertyForm.tsx` caiu de 760 para cerca de 160 linhas. Os blocos de faturamento, Grupo A, Grupo B, contrato ACL e endereço, e os valores iniciais, foram para `components/property/form/`.
  - A exceção do ESLint para o arquivo (complexidade 30, 190 linhas) foi apagada: o formulário cumpre o teto geral do frontend.
  - Os casts de `watch` saíram sem mudança no schema, porque os tipos de entrada já bastavam.
  - Três testes novos conferem o que é enviado depois de voltar atrás entre grupo, modalidade e ambiente de contratação, escritos antes da divisão.
- **Decisão:** sem mudança de comportamento nem de marcação. Testes de componente e o `properties.spec.ts` passaram antes e depois.
- **Pendências:** nenhuma. Os outros arquivos com exceção de teto seguem no escopo do #530.

## 2026-12-27 — Cores, constantes e tipos soltos, e testes dos utilitários de segurança

- **Tipo:** refactor (com uma validação nova no boot)
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #554
- **O que mudou:**
  - As cores escritas direto no código viraram tokens em `industry.css`, fixos nos dois temas. A trava de hex do ESLint passa a valer em todos os arquivos; os que ainda têm espaçamento fora da escala liberam só esse seletor.
  - `APP_TIMEZONE` e as durações (`DAY_MS` e afins) ficam em um lugar de cada lado. O `31` das listagens virou `MAX_PAGE_SIZE`.
  - Os dois `any` dos gráficos viraram `unknown[]`, o cast duplo da criação de usuário saiu e o `eslint-disable` do `RealtimeContext` foi removido.
  - `parseJwtExpiry`, `hashToken` e os limitadores de requisição ganharam testes.
- **Decisão:**
  - `JWT_WEB_EXPIRES_IN`, `MOBILE_TOKEN_EXPIRES_IN` e `JWT_REFRESH_EXPIRES_IN` passam a ser conferidas no boot. Antes, um formato inválido virava 15 minutos sem aviso.
  - O stream em tempo real depende do id do usuário, e a navegação é lida de um ref. Com `navigate` nas dependências, cada troca de página reabriria a conexão.
  - O deslocamento fixo de `localTime.ts` ficou como está.
  - As cores foram conferidas por captura de tela antes e depois, sem tolerância, em claro e escuro: nenhum pixel mudou.
- **Para o deploy:** conferir o formato das três variáveis de prazo em cada ambiente antes de promover.
- **Pendências:** três testes de `area.spec.ts` falharam na primeira rodada completa do e2e e passaram isolados e na segunda rodada (117 de 117).

## 2026-12-27 — Pausas nos testes do backend

- **Tipo:** fix
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #638
- **O que mudou:**
  - As conexões dos testes passam a usar `synchronous_commit=off`, com um teste que falha se a opção sair.
  - O `testTimeout` de 15 s saiu do `vitest.config.ts`; vale o padrão de 5 s. Os testes lentos de propósito (MFA e o teto do expurgo) já tinham limite próprio.
- **Causa:** cada commit esperava o WAL chegar ao disco. Com o disco ocupado por outra atividade da máquina, a espera passava do limite do teste ou do hook.
- **Medição:**
  - Antes, três rodadas completas: duas sem falha e uma com 8 falhas e 1030 s. Nos testes lentos, o sistema passava de 50% a 88% do tempo parado em disco, o Postgres esperava em `WalSync`, `WalWrite` e `WALWrite`, as consultas da sonda respondiam em milissegundos e o event loop do Node seguia livre.
  - Três arquivos com um escritor de disco ao lado: de 253 s, 34 testes acima de 3 s e 2 falhas para 55 s, nenhum acima de 3 s e nenhuma falha.
  - Depois, três rodadas completas: 2481 testes passando em todas, entre 511 e 542 s, com o limite de 5 s.
- **Decisão:** a opção vale só nas conexões dos testes, cujos dados são descartáveis. A configuração do PostgreSQL e a da aplicação não mudam.
- **Pendências:** nenhuma.

## 2026-12-27 — Expurgo dos pedidos de troca de e-mail

- **Tipo:** fix
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #677
- **O que mudou:** o `RetentionService` apaga o pedido de `email_changes` usado ou expirado há mais de `DATA_RETENTION_EMAIL_CHANGE_DAYS` (padrão 30). Antes, o endereço novo ficava até a conta ser excluída. O RNF06 passa a citar o prazo.
- **Para o deploy:** a variável tem padrão, então nenhum ambiente precisa ser alterado. O primeiro expurgo apaga os pedidos antigos acumulados.
- **Pendências:** nenhuma.

## 2026-12-27 — ROPA e RIPD conferidos com o código

- **Tipo:** docs
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #669
- **O que mudou:**
  - ROPA: prazos de leituras e eventos de alerta, senha MQTT cifrada, TLS obrigatório no e-mail e a auditoria deixando de ser apresentada como guarda do Marco Civil (ADR-0018). Entraram a troca de e-mail, os alertas de demanda, as metas e contratos (item 9) e as cópias de segurança (item 10).
  - RIPD: retenção de 365 dias no lugar de "indefinida", a cobertura atual do expurgo e o 404 para recurso de outra conta (ADR-0030).
  - Os dois textos foram revisados com o `humanizer`.
- **Decisão:** a retenção das cópias do banco de staging fica anotada como não conferida, porque segue o plano do provedor.
- **Pendências:** nenhuma.

## 2026-12-27 — Ajustes da revisão do PR #678

- **Tipo:** fix
- **Branch:** `epic/665-pendencias-avulsas`
- **Issue:** #665
- **O que mudou:**
  - O stream do frontend trata o 429 como passageiro e tenta de novo em 30 s, na mesma origem e entre origens.
  - A saúde da ingestão conta o silêncio a partir do mais recente entre a última gravação e o início do monitoramento.
  - A falha ao encerrar um medidor excluído não impede o descarte dos demais.
  - A conexão MQTT sem TLS recusa, também nas reconexões, o nome que passar a resolver para fora da allowlist (ADR-0029).
  - DEPLOY.md: o passo do `git pull` manda conferir o `deploy/.last-deployed-sha`, e o build manual do frontend usa a imagem por digest.
  - O lote do expurgo de leituras usa a constante `DAY_MS`.
- **Para o deploy:** nada além do que a descrição do PR já traz.
- **Pendências:** nenhuma.
