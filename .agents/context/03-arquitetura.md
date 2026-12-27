# 03 — Arquitetura

## Princípios (do kit, valem em qualquer estilo arquitetural)

- **Fronteiras explícitas por domínio**: cada módulo/serviço possui seus dados e nunca se acessa a tabela de outro módulo diretamente. A comunicação atravessa um contrato declarado (interface ou evento).
- **Linguagem ubíqua (DDD-lite):** módulos, classes, funções e tabelas usam os **termos do domínio do negócio**: se o usuário fala "tarefa", o código diz `Tarefa`, não jargão técnico inventado.
- **Direção de dependência apontando para dentro**: a regra de negócio (domínio) não depende de Express, Prisma ou Sentry; a infraestrutura depende do domínio (portas e adaptadores / DIP).
- Validação de input na borda; lógica de negócio isolada de framework e testável sem subir banco.
- Decisões arquiteturais relevantes registradas como **ADR** em `.agents/docs/adr/` (template em `adr/0000-template.md`; numeração sequencial `0001-titulo.md`).

## Considerações de System Design (proporcional ao estágio)

> **Trava:** o default é o menor número de peças móveis que atende o requisito, neste projeto **monólito modular + PostgreSQL**. Componente novo (cache, fila, réplica, serviço separado) só entra quando um requisito real e medido forçar. Sem isso é over-engineering (mesma lógica do YAGNI em `06`).

Antes de adicionar qualquer componente de infraestrutura, responda:

- **Escala esperada:** quantos usuários/requisições no horizonte real? (não no hipotético)
- **Perfil de carga:** leitura-pesada ou escrita-pesada? Onde está o gargalo?
- **Orçamento de latência:** o que precisa ser rápido o suficiente para o usuário?
- **Tolerância a falha:** o que **precisa** continuar de pé se um componente cair?
- **Assíncrono:** o que pode sair do caminho da requisição (e-mail, relatório, processamento) para uma **fila**?
- **Estado:** onde cada dado mora? O que é fonte da verdade?

Gatilhos que justificam evoluir (e o componente que costuma resolver):

- Mesma leitura cara repetida muitas vezes → **cache**.
- Trabalho lento bloqueando a resposta → **fila / job assíncrono**.
- Relatórios pesados competindo com o tráfego normal → **réplica de leitura**.
- Cada decisão dessas vira um **ADR** registrando o requisito que a motivou.

## Contratos entre módulos

- **Toda comunicação entre módulos passa por contrato explícito.** Defina qual estilo o projeto usa e quando cada um se aplica:
  - **Síncrona por interface/porta**: o chamador precisa da resposta para continuar. Acopla no tempo: se o outro módulo cair, este cai junto.
  - **Assíncrona por evento**: o emissor não precisa saber quem consome. Desacopla, ao custo de consistência eventual e de ordenação/duplicidade a tratar.
- **Evento é contrato público:** nome, payload e semântica versionados; alterar campo de evento quebra consumidores tanto quanto alterar assinatura de método.
- **Sem dependência circular entre módulos**: se A e B precisam um do outro, ou a fronteira está errada ou falta um terceiro conceito. Verificável por regra do dependency-cruiser (`06`).
- **Anti-corruption layer nas integrações externas:** o modelo do fornecedor não entra no domínio. Traduza na borda (adapter). Sem isso, uma mudança de API de terceiro se espalha por todo o código, e a troca de fornecedor vira reescrita.

## Consistência e transações

- **Fronteira transacional declarada:** o que precisa ser atômico e o que pode ser eventual. Transação que atravessa módulos costuma indicar fronteira mal traçada.
- **Consistência eventual é decisão de produto**: se o usuário vê um estado intermediário, a UI precisa refletir isso (`10`).
- **Idempotência** em tudo que pode ser reentregue (job, webhook, retry). Ver `05` e `12`.
- **Transação não abrange sistema externo:** chamada a terceiro dentro de transação de banco segura conexão e falha de forma inconsistente. Use *outbox* ou compensação quando importar.

## Cross-cutting concerns

Declare onde mora cada preocupação transversal. Todo recém-chegado pergunta isso, e quase nunca está escrito:

- Autenticação e autorização · Validação de entrada · Tratamento de erro · Logging e correlação de requisição · Configuração por ambiente · i18n · Feature flags · Cache · Auditoria.

Regra geral: transversal vive em **um lugar só**, aplicado na borda ou por composição, sem réplica em cada módulo. Se um módulo precisa de exceção, isso é ADR.

## Visão documentada da arquitetura

ADR registra **decisão pontual**; ninguém entende o sistema lendo doze ADRs em sequência. Mantenha uma visão de conjunto:

- **Nível 1 (contexto):** o sistema, seus usuários e os sistemas externos com que fala.
- **Nível 2 (contêineres):** as peças executáveis (frontend, API, banco, worker, cache) e como se comunicam.
- **Nível 3 (componentes)** só onde a complexidade justificar. Não desenhe o que o código já mostra.
- Formato leve e versionado (Mermaid no repositório é suficiente); atualizar o diagrama faz parte da mudança. Diagrama desatualizado engana mais do que a ausência dele.

## Específico do projeto

> Os princípios acima são do kit e permanecem; esta seção é do LumiTrack. Diferente de um projeto greenfield, aqui as decisões já estão tomadas e registradas em ADRs, e não há entrevista de fundação pendente.

- **Estilo arquitetural:** **monólito modular** por domínio (ADR-0004).
- **Módulos de domínio:** 24 módulos em `backend/src/modules/` (lista abaixo, em "Padrão de módulo").
- **Comunicação entre módulos:** síncrona por interface (service → service), com o repositório como único ponto de acesso ao banco de cada módulo. Não há fila. O trabalho fora da requisição é a ingestão IoT (amostra → buffer → rollup), a entrega ao navegador via SSE (`UserEventHub`) e sete schedulers que sobem no mesmo processo em `backend/src/server.ts`: rollup por minuto, rollup de demanda, alerta de demanda, alerta de meta, expurgo de retenção, sincronização da bandeira tarifária e envio de relatório agendado.
- **Cross-cutting:** tudo em `backend/src/shared/` (detalhado abaixo): auth/authz em `middlewares`, erro no error handler central, log em `logger` (pino), config por ambiente com fail-fast no boot, auditoria em `audit`. Sem i18n. Quatro feature flags, sem fonte de verdade compartilhada entre elas: `REGISTRATION_ENABLED` e `DEMO_LOGIN_ENABLED` (`backend/src/config/env.ts`), `DEMO_BOOTSTRAP_ENABLED` (`iot-simulator/server/src/config/env.ts`) e `VITE_DEMO_MODE` (build do frontend, `LoginPage.tsx`). Esta última é independente de `DEMO_LOGIN_ENABLED` (`render.yaml` documenta a armadilha: as duas precisam ser ligadas juntas manualmente).
- **Fronteira transacional:** atômico dentro de um agregado (usuário + consentimento, medidor + alvo); eventual entre amostra ingerida e leitura por minuto persistida (`MinuteRollupScheduler`) e entre episódio de alerta e notificação.
- **Forma da aplicação:** SPA (`frontend/`) + API separada (`backend/`), mais o worker de ingestão IoT e os sete schedulers no mesmo processo do backend.
- **Integrações externas:** SMTP (nodemailer), a API de Dados Abertos da ANEEL e os sete protocolos IoT (ver abaixo).
- **Atores e autorização:** usuário comum e `ADMIN` (RBAC lido do banco a cada requisição); não é multi-tenant: o isolamento é por posse de recurso (ver "Posse e autorização").
- **Dados sensíveis (cruzar com `09`):** CPF, CNPJ, endereço, segredo MFA e credencial MQTT do medidor, todos cifrados em repouso com AES-256-GCM e chaves segregadas por finalidade; retenção e expurgo em `shared/retention`. Há ainda dado pessoal que não é cifrado: os e-mails de destinatários dos relatórios agendados (`report_schedules.recipients`), que são de terceiros informados pelo titular, e o rótulo de dispositivo e o IP mascarado das sessões (`deviceLabel` e `origin` nas tabelas de token, ADR-0025). A classificação e a base legal desses campos são do `09`.
- **Componentes de infra além do default:** nenhuma fila nem réplica; a trava acima se mantém. Há três caches **em processo** com TTL de 5 minutos (bandeira tarifária, distribuidoras e catálogo de tarifas), que não são componente de infra mas têm a ADR que a trava exige: ADR-0026. Não há cache compartilhado.

### Monorepo

Três pacotes independentes, cada um com seu próprio `package.json`, lint e testes:

- **`backend/`**: API HTTP + worker de ingestão IoT (Express 5, Prisma 7, PostgreSQL).
- **`frontend/`**: SPA (React 19, Vite 8, Tailwind 4).
- **`iot-simulator/`**: workspace npm (`server/` + `ui/`) que simula dispositivos IoT reais via broker MQTT embutido (`aedes`), usado para desenvolvimento/demonstração sem hardware físico.

### Padrão de módulo (backend)

Todo módulo em `backend/src/modules/<nome>/` segue a mesma cadeia de camadas:

```
*.routes.ts → *.controller.ts → *.service.ts → *.repository.ts
```

- **`*.schema.ts`**: validação Zod na borda (parseia `req.body`/`req.query`/`req.params` antes de qualquer lógica).
- **`*.controller.ts`**: tradução HTTP ↔ domínio; sem regra de negócio.
- **`*.service.ts`**: regra de negócio, testável sem Express nem banco (mockando o repository).
- **`*.repository.ts`**: único ponto de acesso ao Prisma no módulo. Só o repository dono lê a tabela. A regra `prisma-only-in-repository` do dependency-cruiser recusa import de valor do Prisma fora de repository e de teste, e o ESLint (`no-restricted-syntax`) recusa a consulta feita num client injetado de nome `prisma` ou `prismaClient`.
- Módulos sem estado próprio persistido (ex.: `simulation`) omitem `*.repository.ts`.
- **Acesso cross-módulo:** um `*.service.ts` pode importar e chamar o `*.repository.ts` de outro módulo. É o padrão sancionado para consultas agregadas ou de resolução de posse que precisam ler mais de um domínio (ex.: `ConsumptionService` lendo `MeterRepository`/`PropertyRepository`/`AreaRepository`/`DeviceRepository`; os helpers `resolveRootProperty`/`resolveMeterTarget` de `shared/targetResolution.ts` existem exatamente para isso). Continuam proibidos o import de framework ou infra de outro módulo (`no-express-in-domain`) e o acesso direto ao Prisma que pule o repository do módulo dono. Ver ADR-0016.

24 módulos ativos: `acl-contract`, `admin`, `alert`, `alert-event`, `area`, `auth`, `consumption`, `demand`, `demand-alert`, `device`, `distributor`, `export`, `goal`, `iot` (worker de ingestão, sem rota própria além do stream SSE), `meter`, `notification`, `pld-quote`, `property`, `report`, `report-schedule`, `session`, `simulation`, `tariff-flag`, `user`.

### Injeção de dependência

`createApp(deps: AppDependencies)` em [backend/src/app.ts](../../backend/src/app.ts) monta o Express recebendo (ou construindo default para) `prismaClient`, `processor` (IoT), `userEventHub` (SSE), `alertEvaluator`, `notificationStore` e os rate limiters. Esse é o ponto de composição: testes de integração instanciam `createApp` com um `PrismaClient` de teste e mocks pontuais, sem precisar subir o processo real.

### `shared/`: infraestrutura transversal

`backend/src/shared/` concentra o que não pertence a nenhum módulo de domínio: `crypto` (AES-256-GCM para endereço, PII, segredo MFA e credencial de medidor; blind index, TOTP, hash de token, QR code), `audit` (trilha OWASP A09/Art. 46), `config` (e-mails das contas de demonstração), `session` (rótulo de dispositivo e IP mascarado das sessões), `sse` (`UserEventHub`), `email` (transporte SMTP e um arquivo por finalidade), `notifications`, `tariff` (`TariffService`), `retention` (expurgo agendado), `middlewares` (`authenticate`, `requireRole`, `blockDemoWrite`, rate limiters, error handler), `security` (CSRF, guard de SSRF em conexões de saída via `outboundHost`, redirect HTTPS com host canônico via `httpsRedirect`), `logger` (pino), `database` (client Prisma singleton e `timeBucket.ts`, que decodifica bucket agregado, classe de bug já corrigida duas vezes em consumo/dashboard), `errors` (`AppError.ts`, base de todo tratamento de erro, capturado no error handler central), `targetResolution.ts` (resolução de posse, o ponto central de autorização por recurso, ver "Posse e autorização" abaixo), `propertyBillingContext.ts` (pré-condição das comparações de propriedade: propriedade do usuário, medidor, distribuidora e bandeira, nessa ordem; helper de resolução sancionado como o `targetResolution.ts`, que importa repositórios de outros módulos), `pdf` (export DSAR), `legal` (versão de consentimento), `time`, `validation`, `pagination` e `test` (fixtures e clientes Prisma dedicados aos testes de integração).

### Integrações externas

- **SMTP** (nodemailer, `shared/email/`), com quatro finalidades: recuperação de senha, confirmação de troca de e-mail (enviada ao endereço novo), aviso de troca (enviado ao endereço antigo) e relatório agendado com anexo (ADR-0024), este último enviado a destinatários que o titular informou, e não ao próprio titular. Nenhum provedor SMTP está contratado nos ambientes publicados.
- **Protocolos IoT**: MQTT, Modbus TCP/RTU, EtherNet/IP, Profibus, PROFINET, RS232, RS485 (adaptadores em `modules/iot/iot-worker/protocols/`). O do Profibus é um stub: o medidor é cadastrado, mas `connect()` sempre falha.
- **API de Dados Abertos da ANEEL** (`AneelTariffFlagSource.ts`): a única chamada de saída não-IoT do backend: `fetch` para `https://dadosabertos.aneel.gov.br` no boot e a cada 24h, com schema de anti-corrupção próprio (ADR-0007). Relevante para quem mexer em SSRF/allowlist de saída.
- O UptimeRobot que fazia polling do `/health` no staging foi removido pela ADR-0013. A ADR-0015 decidiu (re)expor `/health` na produção via Caddy para um futuro monitor externo (ex.: UptimeRobot). A exposição já está versionada (`deploy/Caddyfile`), e criar o monitor em si é ação pendente do usuário fora do repositório. A produção também tem monitoramento interno (Uptime Kuma auto-hospedado, ADR-0009), que não é integração externa.
- Nenhuma integração de pagamento, mapa ou terceiro de observability (Sentry/APM) está implementada (ver `07-decisoes-em-aberto.md`).

### Posse e autorização

Toda autorização é por posse de recurso, resolvida bottom-up: `MeterReading/Alert → Meter → (Property | Area | Device) → Property → User`. RBAC (`Role.ADMIN`) é lido do banco a cada requisição (nunca de um claim do JWT), para que promoção/rebaixamento tenha efeito imediato sem exigir novo login (ver ADR-0004 e `docs/RBAC_DESIGN.md` para uma evolução futura do modelo).

### ADRs

O índice canônico, com a decisão e o status de cada ADR (inclusive as substituídas), está em [`../docs/README.md`](../docs/README.md). Esta seção não repete a lista. Quando uma decisão muda o que este documento descreve, atualize o texto acima além do índice.
