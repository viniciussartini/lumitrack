# 02 — Requisitos e Funcionamento

> Guia de preenchimento: RF testável, na forma "o sistema deve permitir que [ator] [ação]".
> RNF mensurável (ex.: "p95 < 300ms"). RN é regra de negócio — restrição que vale independentemente da tela. FNC descreve o fluxo passo a passo.

## Convenções deste documento

**Status por item.** Todo requisito carrega um marcador:

- `[implementado]` — existe no código hoje; o texto foi conferido contra a implementação, não contra a intenção.
- `[planejado — Fase N]` — tem fase no `.agents/docs/roadmap.md`.
- `[planejado — sem fase]` — nasce do handoff de design ou do documento de referência do setor elétrico e ainda não foi sequenciado. Não é compromisso de entrega; é escopo conhecido.

**Numeração é append-only.** Um número nunca é reaproveitado nem renumerado — o roadmap, os laudos de auditoria e as issues do GitHub referenciam RFs por número (RF08, RF10, RF12, RF13 aparecem em várias fases). Requisito que deixa de valer é marcado como removido, não apagado.

**Onde cada coisa mora.** Regra que vale independentemente da tela é **RN**, não RF — o piso de disponibilidade é RN, "consultar o custo" é RF. Fluxo de tela é **FNC**. Toda RN de origem normativa cita a norma; toda RN de origem interna cita o serviço ou o ADR que a implementa.

**Fontes desta revisão (2026-09-06):** código atual (`backend/src/modules/`), handoff de design `.agents/design/2026-09-06-lumitrack-completo/` (telas `LumiTrack Home v2` e `LumiTrack Relatório A4`), `.agents/docs/roadmap.md` (Fases 19–22) e `.agents/docs/O-Sistema-Eletrico-Brasileiro.md`.

## 2.1 Requisitos Funcionais

### Conta e autenticação

- RF01 `[implementado]`: o sistema deve permitir que um visitante se cadastre como pessoa física (nome, e-mail, senha, CPF) ou jurídica (razão social, e-mail, senha, CNPJ), registrando consentimento LGPD versionado. O cadastro público é **fechável por configuração** (`REGISTRATION_ENABLED`, default **desligado** desde a ADR-0014 — fail-closed): desligado, `POST /api/users` recusa com 403 — premissa de validade da ADR-0008/ADR-0014 no ambiente de demonstração pública.
- RF02 `[implementado]`: o sistema deve permitir que um usuário autentique via e-mail/senha, com canal `WEB` (cookie `HttpOnly`) ou `MOBILE` (Bearer token de longa duração).
- RF03 `[implementado]`: o sistema deve permitir que um usuário habilite MFA via TOTP (QR code) e receba um lote de códigos de backup de uso único.
- RF04 `[implementado]`: o sistema deve exigir o segundo fator no login quando o MFA estiver habilitado, aceitando código TOTP ou código de backup.
- RF05 `[implementado]`: o sistema deve permitir logout (revogação do token/sessão) e recuperação de senha por e-mail, sem revelar se o e-mail existe (anti-enumeração).
- RF06 `[implementado]`: a sessão WEB deve renovar-se via refresh token opaco rotacionado, detectando e reagindo ao reuso de um token já trocado.
- RF20 `[implementado]`: o sistema deve exigir a senha atual para iniciar uma troca de e-mail e só efetivá-la após confirmação pelo novo endereço (token hasheado, com expiração), revogando todas as sessões da conta na confirmação.
- RF21 `[implementado]`: o sistema deve permitir entrar em contas de demonstração (residencial e comercial) sem e-mail nem senha, com o backend resolvendo a conta internamente, quando `DEMO_LOGIN_ENABLED` estiver ligado — independente de `REGISTRATION_ENABLED`.
- RF44 `[implementado]`: o sistema deve permitir que um usuário veja suas sessões ativas (dispositivo, origem, último acesso) e encerre qualquer uma delas, individualmente ou todas as outras de uma vez. O login grava, em `AuthToken`/`RefreshToken`, só o rótulo reduzido do dispositivo (navegador e sistema) e o IP mascarado, ligados por um `sessionId` (ADR-0025); a lista de sessões ativas (`GET /api/sessions`) e o encerramento (`DELETE /api/sessions/:id` e `POST /api/sessions/revoke-others`) vivem no módulo `session`, e o bloco "Sessões ativas" da página Segurança (`SessionsSection`) os usa.

### Hierarquia do consumidor

- RF07 `[implementado]`: o sistema deve permitir que um usuário cadastre Propriedades (endereço, distribuidora, sistema elétrico, classe de faturamento B1/B2/B3), Áreas dentro de uma Propriedade e Aparelhos dentro de uma Área.
- RF08 `[implementado]`: o sistema deve permitir que um usuário consulte o catálogo de distribuidoras de energia (somente leitura, dados tarifários reais) e a bandeira tarifária vigente.
- RF24 `[implementado]`: o sistema deve manter a bandeira tarifária vigente sincronizada automaticamente com a fonte oficial da ANEEL (ADR-0007), permitindo override manual por usuário `ADMIN` — a sincronização automática nunca é o único caminho para corrigir um valor errado.
- RF46 `[implementado]`: o sistema deve concentrar a gestão do cadastro (Propriedade, Área, Dispositivo) numa tela única de Configurações, exibindo a estrutura hierárquica completa com ações de edição e exclusão em cada nível. Implementado em `RegistrationPage.tsx` (criação) e `RegistrationTree.tsx` (estrutura, edição e exclusão), alimentada por `GET /api/properties/tree` (`property-tree.service.ts`), que devolve só id, nome e potência — sem endereço. Criar e excluir vivem só no Cadastro; **editar** continua também nas páginas de detalhe de Análise (botões "Editar", "Editar área" e "Editar dispositivo"), como no design vigente.

### Medição IoT

- RF09 `[implementado]`: o sistema deve permitir que um usuário vincule um Medidor a exatamente um alvo (Propriedade, Área ou Aparelho), configurando o protocolo de conexão (MQTT, Modbus TCP/RTU, EtherNet/IP, Profibus, PROFINET, RS232, RS485). O Profibus é aceito no cadastro, mas ainda não conecta: a comunicação depende do SDK e do hardware do fabricante. A conexão MQTT com um broker fora da rede interna usa TLS, com o certificado verificado.
- RF10 `[implementado]`: o sistema deve ingerir amostras elétricas (tensão, corrente, potência, fator de potência) do medidor e agregá-las em leituras por minuto, com médias ponderadas por tempo de vigência de cada amostra.
- RF11 `[implementado]`: o sistema deve expor as leituras e disparos de alerta em tempo real via SSE, por usuário autenticado.
- RF37 `[implementado]`: o sistema deve ingerir e persistir o conjunto ampliado de grandezas elétricas por fase — tensão por fase e fase-neutro média, desequilíbrio, corrente por fase e de neutro, potência ativa total e por fase, reativa, aparente, frequência, fator de potência por fase, e THD de tensão e de corrente por fase.
- RF47 `[implementado; Modbus planejado — Fase 31]`: o simulador IoT deve permitir que o administrador da aplicação gerencie redes e medidores de demonstração, com acesso restrito (não público). Cada rede usa um protocolo: MQTT, Modbus TCP (RF52) ou Modbus RTU (RF53).
- RF50 `[implementado]`: o simulador deve restaurar redes, medidores, parâmetros e programações quando reiniciar.
  - Dado um simulador com configuração salva, quando o contêiner reinicia, então as mesmas redes e medidores voltam, com os mesmos identificadores, e retomam o envio sem ação manual.
  - Dado que não existe configuração salva, quando o simulador sobe com a demonstração habilitada, então ele cria os 11 medidores de demonstração (FNC015).
  - Dado um arquivo de configuração ilegível, quando o simulador sobe, então ele preserva o arquivo com outro nome, registra o erro no log e cria a configuração de demonstração.
  - Dado que o administrador removeu um medidor de demonstração, quando o simulador reinicia, então o medidor continua removido.
- RF51 `[implementado]`: o backend deve repetir a conexão inicial de um medidor até conseguir ou até o medidor ser alterado, removido ou desconectado.
  - Dado um backend que sobe antes do simulador, quando o simulador fica disponível, então os medidores conectam sem reiniciar o backend.
  - Dado um medidor que não conecta, então o intervalo entre as tentativas cresce até o teto de 30 segundos já usado na reconexão.
  - Dado um destino recusado pela proteção contra SSRF (uso do servidor para alcançar endereços internos) ou por RN42, então o backend não repete a tentativa.
- RF52 `[planejado — Fase 31]`: o simulador deve responder a leituras Modbus TCP dos medidores de uma rede desse tipo.
  - Dado um medidor em rede Modbus TCP, quando o adaptador do backend lê seus registradores, então recebe os valores da última amostra gerada.
  - Dado um endereço de unidade sem medidor, ou de medidor fora do ar, quando o backend lê, então a leitura falha e nenhum valor é inventado.
  - Um teste de integração no CI usa o adaptador do backend contra o servidor do simulador.
- RF53 `[planejado — Fase 31]`: o simulador deve responder a leituras Modbus RTU por uma porta serial virtual, sem equipamento físico.
  - Dados três medidores na mesma linha serial, com endereços diferentes, quando o backend lê os três, então cada leitura traz os valores do medidor certo.
  - O mesmo comportamento vale no Docker Compose da VPS e no CI.
- RF54 `[planejado — Fase 31]`: o backend deve ler vários medidores Modbus RTU pela mesma porta serial. Hoje cada medidor abre a porta por conta própria.
  - Dados medidores na mesma porta, então as leituras acontecem uma de cada vez, sem misturar respostas.
  - Dado um medidor que não responde, então os outros da mesma porta continuam sendo lidos.
  - Dados dois medidores na mesma porta com velocidades diferentes, então o cadastro do segundo é recusado com a explicação.
- RF55 `[planejado — Fase 31]`: o sistema deve permitir configurar, para cada grandeza de um medidor Modbus, a escala e o tipo do registrador (16 ou 32 bits, com ou sem sinal). Atende a issue #315 para Modbus.
  - Dado um fator de potência 0,92 gravado como 920, com escala 0,001, quando o backend lê, então a amostra registra 0,92.
  - Dada uma potência acima de 65.535 W em registrador de 32 bits, então o valor chega inteiro.
  - Medidor já cadastrado sem escala continua como hoje: 16 bits, escala 1.
- RF56 `[planejado — Fase 31]`: o backend deve ler por Modbus também as grandezas por fase, a potência reativa e aparente, a frequência e a distorção harmônica, quando o medidor tiver esses registradores configurados.
  - Dado um medidor da Metalúrgica Demo em Modbus, quando o usuário abre a aba "Grandezas Elétricas", então vê as mesmas grandezas que via por MQTT.
  - Grandeza sem registrador configurado aparece como "-" (RN34).

  > O adaptador atual lê só tensão, corrente, potência e fator de potência. Sem o RF56, a Metalúrgica Demo perderia as demais grandezas ao trocar MQTT por Modbus. Decisão de 28/12/2026: manter todas.
- RF57 `[implementado]`: o simulador deve permitir que o administrador programe quando a carga de cada medidor funciona, em um destes modos:

  | Modo | O que o administrador define |
  |---|---|
  | Sempre ligado | Nada mais |
  | Horário fixo | Dias da semana, início e fim |
  | Acionamentos variáveis | Dias da semana, janela, quantidade de acionamentos e duração mínima e máxima |

  - Um medidor aceita até 10 regras de horário fixo ou de acionamentos variáveis, combinadas entre si.
  - Dada uma janela que não comporta a quantidade de acionamentos com a duração máxima, quando o administrador salva, então o sistema recusa e informa o tempo que falta.
  - Dada uma regra sem dia da semana, ou com duração mínima maior que a máxima, então o sistema recusa e aponta o campo.
  - Antes de salvar, o painel mostra um exemplo do dia e o consumo estimado em kWh por mês.

  As regras e as recusas estão em `iot-simulator/server/src/simulation/schedule/scheduleSchema.ts`, e o editor, em `iot-simulator/ui/src/components/dialogs/ScheduleDialog.tsx`.
- RF58 `[implementado]`: o simulador deve permitir que o administrador acione a carga de um medidor fora da programação, por um tempo definido, e a encerre antes do prazo. Na API, o tempo vai de 1 a 240 minutos (`iot-simulator/server/src/api/routes/devices.routes.ts`).

### Consumo, custo e análise

- RF12 `[implementado]`: o sistema deve permitir que um usuário consulte consumo (kWh) agregado por minuto, hora, dia, mês ou ano, em qualquer nível da hierarquia (Propriedade/Área/Aparelho).
- RF13 `[implementado]`: o sistema deve calcular o custo em reais de cada agregação para o Grupo B, devolvendo a decomposição completa (energia, bandeira, tributos, CIP, total) — ver RN10–RN16. O caminho binômio do Grupo A não amplia este requisito: é RF29, porque o cálculo ramifica por grupo em vez de generalizar (RN23).
- RF22 `[implementado]`: o sistema deve permitir simular o custo de um consumo hipotético, informado em kWh direto ou em watts × horas de uso, sem persistir a simulação.
- RF38 `[implementado]`: o sistema deve permitir que um usuário analise as grandezas elétricas de um item selecionado — em tempo real e em série histórica, escolhendo grandeza, janela (hora/dia) e agregação. No design, essa análise vive na aba "Grandezas Elétricas" de Análise; a Fase 24 entregou a aba "Consumo e Custos" (FNC005 itens 1–3), a Fase 25 entregou a aba "Grandezas Elétricas" (FNC005 itens 4–6).
- RF39 `[implementado]`: o sistema deve permitir comparar dois períodos arbitrários (A e B) de um mesmo alvo e grandeza, apresentando o gráfico e as diferenças entre eles. *(Os períodos são dias inteiros, de mesma duração e de até 92 dias cada; a grandeza é uma das 9 elétricas de RF38 — consumo, custo e demanda do protótipo não entram. Backend: `GET /api/meter-readings/compare-periods`, com balde por hora para um período de um dia e por dia acima disso, alinhados por posição.)*

### Tarifação — Grupo A e modalidades horárias

- RF25 `[implementado]`: o sistema deve permitir cadastrar uma Propriedade do Grupo A com subgrupo (A1–A4, AS), modalidade tarifária e demanda contratada em kW, validando a demanda como obrigatória conforme a modalidade.
- RF26 `[implementado]`: o catálogo tarifário deve comportar valores por distribuidora × subgrupo × modalidade × posto, com tarifa de energia (TUSD + TE) e de demanda (TUSD demanda), preservando sem perda os dados de Grupo B existentes.
- RF27 `[implementado]`: o sistema deve classificar o consumo por posto tarifário (ponta, intermediário, fora de ponta) conforme horário e dia, com janela de ponta configurável por distribuidora e calendário de feriados nacionais, incluindo os móveis.
- RF28 `[implementado]`: o sistema deve apurar a demanda medida (kW) por posto a partir das próprias leituras do medidor, sem exigir que o usuário informe qualquer valor.
- RF29 `[implementado]`: o sistema deve calcular a conta binômia da modalidade Horária Verde, devolvendo a decomposição separada de demanda, consumo por posto, bandeira, tributos e CIP.
- RF30 `[implementado]`: o sistema deve suportar a modalidade Horária Azul, com duas demandas contratadas (ponta e fora de ponta) e quatro tarifas distintas.
- RF31 `[implementado]`: o sistema deve calcular a ultrapassagem de demanda e permitir que um usuário do Grupo A configure alerta de ultrapassagem da demanda contratada. *(Substitui o item anteriormente registrado sem número como "RFXX".)*
- RF32 `[implementado]`: o sistema deve calcular a energia reativa excedente quando o fator de potência ficar abaixo do mínimo regulatório.
- RF33 `[implementado]`: o sistema deve distinguir o ambiente de contratação da Propriedade (ACR cativo × ACL livre) e registrar o contrato de energia do ACL — comercializadora, volume contratado, submercado, fonte e vigência.
- RF34 `[implementado]`: o sistema deve permitir registrar e consultar o PLD (Preço de Liquidação das Diferenças) por submercado, usado na análise econômica do mercado livre. *(Catálogo somente leitura nesta fase — populado via seed, sem `POST`/`PUT`/`DELETE`; ver roadmap Fase 21. `GET /api/pld-quotes` cobre "consultar" o catálogo inteiro; nenhuma tela do produto o chama ainda — a comparação ACR × ACL (RF35) já embute o PLD do período em `pldContext`, sem passar por esta rota. Mantida por ser o que a issue #397 pediu e testou, não dívida a remover.)*
- RF35 `[implementado]`: o sistema deve comparar o custo no mercado cativo com o custo no mercado livre a partir do consumo real do próprio usuário, respondendo "vale a pena migrar?". *(Recalcula o mesmo consumo real medido nos dois cenários — TE do catálogo regulado com bandeira vs. TE do `AclContract` vigente sem bandeira — para a propriedade já em ACL com contrato cadastrado; não é uma simulação para quem ainda está em ACR, que precisaria primeiro migrar o cadastro e registrar o contrato cotado para poder comparar.)*
- RF48 `[implementado]`: o sistema deve calcular a conta binômia de uma propriedade do Mercado Livre (ACL), substituindo a TE do catálogo regulado pela TE negociada no contrato de energia vigente, sem incidência de bandeira tarifária.
- RF36 `[implementado]`: o sistema deve suportar a modalidade Tarifa Branca para o Grupo B, incluindo a comparação de custo entre as duas modalidades (RF49) quando a Branca sai mais cara que a Convencional para o perfil de consumo do usuário. *(Comparação sob demanda, não um alerta automático — o usuário escolhe a propriedade e o período e lê o veredito na tela; não há disparo proativo pelo subsistema de alertas (`AlertSection`/`DemandAlertScheduler`). Redação anterior dizia "incluindo o alerta", que descrevia mais do que o código entrega — corrigida ao notar a inconsistência na revisão do PR #422.)*
- RF49 `[implementado]`: o sistema deve comparar o custo na tarifa Convencional com o custo na Tarifa Branca a partir do consumo real do próprio usuário, respondendo "vale a pena aderir?", com destaque visual do veredito quando a Branca sai mais cara. *(Mesmo papel de RF35 para o Mercado Livre: recalcula o mesmo consumo real medido nos dois cenários — decomposição por posto da Branca vs. tarifa plana da Convencional — para a propriedade já na modalidade WHITE; não é uma simulação para quem ainda está na Convencional, que precisaria primeiro migrar o cadastro para poder comparar. O "destaque" é a cor do veredito na tela (`BrancaComparisonPage`), não uma notificação do subsistema de alertas — ver a ressalva em RF36.)*
- RF45 `[planejado — sem fase]`: o sistema deve permitir manter os parâmetros tarifários da distribuidora com vigência (tarifas por posto, tributos, postos horários e regra de feriados), preservando o histórico para recálculo de períodos anteriores.

### Alertas e notificações

- RF14 `[implementado]`: o sistema deve permitir que um usuário crie um alerta por faixa de potência (potência de referência em kW + tolerância em %) associado a um medidor, habilitando/desabilitando-o.
- RF15 `[implementado]`: o sistema deve avaliar cada amostra recebida contra os alertas habilitados do medidor e abrir/fechar episódios de disparo conforme a histerese de RN32.
- RF16 `[implementado]`: o sistema deve persistir cada episódio de disparo encerrado (início, fim, duração, potência mín./máx./média, nº de amostras) e notificar o usuário.
- RF23 `[implementado]`: o sistema deve permitir que um usuário consulte suas notificações e as remova, individualmente ou todas de uma vez.
- RF43 `[implementado]`: o sistema deve permitir configurar alerta de meta, disparado ao atingir um percentual definido da meta, visível junto dos demais alertas. O percentual é da meta e vale para o mês corrente (contra a meta do mês) e para o acumulado do ano (contra a meta anual); cada período avisa no máximo uma vez, pelo sino de notificações, e a página de Alertas mostra o estado de cada meta. Avaliador em `modules/goal/GoalAlertScheduler.ts`, estado em `goal-alert.service.ts`.
- RF59 `[implementado]`: o sistema deve permitir que o usuário escolha se um alerta de potência dispara nos dois lados da faixa ou só acima dela.
  - Alerta já existente continua disparando nos dois lados.
  - Dado um alerta "só acima" num medidor em 0 W, então nenhum episódio é aberto.
  - Os alertas das contas de demonstração usam "só acima".

### Relatórios e metas

- RF40 `[implementado]`: o sistema deve permitir emitir um relatório sob demanda escolhendo escopo (propriedade, área, dispositivo), tipo (mensal, consumo, alertas, qualidade de energia, demanda), período e formato (PDF ou CSV), registrando-o no histórico.
- RF41 `[implementado]`: o sistema deve permitir agendar relatórios automáticos (periodicidade, dia de envio, destinatários), listar os envios agendados e gerenciar as configurações criadas.
- RF42 `[implementado]`: o sistema deve permitir que um usuário cadastre, por propriedade, metas anuais de consumo (kWh) e custo (R$) — e de demanda (kW), no Grupo A — com meta mês a mês, ano de referência e acompanhamento de realizado, desvio e situação. Cadastro, edição e exclusão das metas, em kWh, em R$ e em kW, estão em `modules/goal`; o acompanhamento (realizado, desvio e situação) em `goal-progress.ts` e `goal-progress.service.ts`.

### Dados pessoais e administração

- RF17 `[implementado]`: o sistema deve permitir que um usuário exporte seus próprios dados pessoais em **JSON ou PDF** (portabilidade, Art. 18 LGPD).
- RF18 `[implementado]`: o sistema deve permitir que um usuário com papel `ADMIN` consulte a trilha de auditoria (login, logout, acesso negado, CRUD de dados pessoais), com filtros e paginação.
- RF19 `[implementado]`: o sistema deve registrar em trilha de auditoria: login, logout, acesso negado, CRUD de usuário/propriedade, exportação de dados, habilitação/desabilitação de MFA e reuso de refresh token detectado.

## 2.2 Requisitos Não Funcionais

### Segurança

- RNF01 `[implementado]`: rate limit global de 1000 requisições / 15 min por IP; rate limit estrito de 10 requisições / 15 min por IP em `/login`, `/login/mfa`, `/demo-login`, `/forgot-password`, `/reset-password`, `/confirm-email-change` e no cadastro (`POST /api/users`, escopado só na criação — as rotas autenticadas de `/api/users/:id` seguem no limite global). As rotas autenticadas que conferem a senha (`DELETE /api/users/:id`, `PUT /api/users/:id` quando leva a senha e `POST /api/auth/mfa/disable`) dividem uma cota de 10 requisições / 15 min por usuário.
- RNF02 `[implementado]`: senhas com bcrypt (12 rounds); CPF, CNPJ, endereço, segredo MFA e credencial MQTT do medidor (`Meter.extra.password`) cifrados em repouso com AES-256-GCM — **cinco chaves segregadas por finalidade**, cada uma obrigatória e sem default; refresh token, token de sessão, token de reset de senha e token de troca de e-mail armazenados como hash SHA-256, nunca em texto claro.
- RNF03 `[implementado]`: sessão WEB expira em 1h (`JWT_WEB_EXPIRES_IN`, renovável via refresh token de 7 dias) e termina, mesmo com uso contínuo, 30 dias depois do login (`SESSION_ABSOLUTE_MAX`, ADR-0038); token MOBILE expira em 90 dias (`MOBILE_TOKEN_EXPIRES_IN`), sem rotação. Na WEB, o token CSRF só vale para a sessão que o recebeu e, em produção, os cookies são gravados com os prefixos `__Host-` ou `__Secure-` (ADR-0040).
- RNF04 `[implementado]`: HSTS com 1 ano + subdomínios; CSP deny-all na API (JSON pura) e CSP própria no SPA (`frontend/index.html`, via `<meta>`); redirect HTTP→HTTPS sempre para um **host canônico fixo** (`PUBLIC_API_ORIGIN`), nunca o header `Host` do cliente — requisição com Host fora do canônico recebe 400; `CORS_ORIGIN` não pode ser `*` e `PUBLIC_API_ORIGIN` não pode ficar no default de localhost em produção (ambos guardados por schema, fail-fast no boot).
- RNF05 `[implementado]`: cada controle crítico (A01, A04, A05, A07, A10 do OWASP Top 10:2025) deve ter teste automatizado que falha se o controle for removido.
- RNF13 `[implementado]`: na VPS, o painel e a API do simulador só podem ser acessados pelo endereço local da máquina, por túnel SSH. O broker MQTT e o Modbus não têm porta publicada. O token da API não pode estar no JavaScript do painel nem em URL. (`docker-compose.yml`, `iot-simulator/server/src/api/`: sessão por cookie, checagem de `Host`/`Origin` e bloqueio por tentativas.)

### Retenção e conformidade

- RNF06 `[implementado]`: tokens de autenticação, resets de senha e pedidos de troca de e-mail inativos (expirados/revogados/usados) são expurgados após 30 dias (`DATA_RETENTION_AUTH_TOKEN_DAYS` / `DATA_RETENTION_PASSWORD_RESET_DAYS` / `DATA_RETENTION_EMAIL_CHANGE_DAYS`); refresh tokens inativos após 30 dias (`DATA_RETENTION_REFRESH_TOKEN_DAYS`); logs de auditoria após 730 dias / ~2 anos (`DATA_RETENTION_AUDIT_LOG_DAYS`).

### Qualidade e entrega

- RNF07 `[implementado]`: o pipeline de CI (`.github/workflows/ci.yml`) deve bloquear o merge em caso de falha de lint, build, testes ou `npm audit --audit-level=high` nos **três** pacotes (backend, frontend e `iot-simulator`), mais a suíte E2E Playwright, o `root-format` e o `secret-scan` (gitleaks, com config própria em `.gitleaks.toml`) — 15 jobs no total.
- RNF08 `[implementado]`: instalação de dependências sempre via `npm ci` (build reprodutível a partir do lockfile).
- RNF09 `[implementado]`: TypeScript em modo `strict`, sem uso de `any` (ver `06-code-quality-standards.md`).
- RNF12 `[planejado — Fase 31]`: após o reset da VPS, os 11 medidores de demonstração devem ter leitura nova no LumiTrack em até 3 minutos, contados do início do Docker, sem comando manual. Verificação: reiniciar a VPS e conferir a hora da última leitura de cada medidor. O valor de 3 minutos é uma sugestão e ainda não foi medido na VPS.
- RNF15 `[implementado]`: uma queda durante a gravação não pode corromper a configuração salva. Ao reiniciar, vale a versão anterior ou a nova, completa.

### Apresentação

- RNF10 `[implementado]`: toda grandeza numérica é apresentada em formato pt-BR — vírgula decimal, `R$` para moeda, unidade explícita (kWh, kW, V, A) — inclusive em relatórios exportados.
- RNF11 `[implementado]`: a interface segue WCAG 2.2 AA, com foco de teclado sempre visível e contraste mínimo verificado nos dois temas (claro e escuro) — ver `10-design-system.md`.
- RNF14 `[implementado]`: o painel do simulador deve atender ao RNF11 (WCAG 2.2 AA nos dois temas) e funcionar a partir de 320 px de largura, sem rolagem horizontal da página. O tema segue o sistema operacional até o administrador escolher outro. Estado nunca é indicado só por cor, e animação respeita a preferência por movimento reduzido. O contraste dos tokens e a verificação automática estão em `iot-simulator/ui/src/tests/contrast.test.ts` e `iot-simulator/ui/src/pages/Dashboard.test.tsx`.

## 2.3 Regras de Negócio

Regras que valem independentemente da tela ou do endpoint. Cada uma cita a origem: norma do setor elétrico, ADR do projeto ou o serviço que a implementa.

### Cadastro e hierarquia

- RN01 `[implementado]`: um Medidor pertence a **exatamente um** alvo — Propriedade, Área **ou** Aparelho; nunca a nenhum, nunca a mais de um. Regra cruzada validada no `meter.service.ts` (o schema sozinho não a expressa).
- RN02 `[implementado]`: a posse é resolvida de baixo para cima — Aparelho → Área → Propriedade → Usuário. Nenhum recurso é acessível fora dessa cadeia, mesmo com o identificador correto.
- RN03 `[implementado]`: Área e Aparelho são **recortes internos** da unidade consumidora, não unidades consumidoras próprias — consequência direta em RN13 e RN14.
- RN04 `[implementado]`: a senha de protocolo de um Medidor nunca sai da API. A resposta devolve `extra.passwordSet: boolean`; o valor cifrado só é decifrado internamente, para o worker abrir a conexão.

### Conta, sessão e dados pessoais

- RN05 `[implementado]`: redefinir senha e confirmar troca de e-mail revogam **todas** as sessões do usuário na mesma transação que efetiva a mudança — um sequestro anterior à troca não sobrevive a ela. O login em andamento com a credencial anterior, e o segundo fator pendente emitido com ela, são recusados. Os pedidos pendentes de recuperação de senha e de troca de e-mail deixam de valer na mesma transação, e um pedido feito enquanto a credencial muda não é gravado. (`backend/src/modules/auth/auth.repository.ts`.)
- RN50 `[implementado]`: o logout revoga o refresh token e todo token de acesso da sessão. O reuso de um refresh token já trocado revoga **todas** as sessões do usuário, web e mobile. Só nas contas de demonstração, e enquanto o login de demonstração estiver ligado (RF21), o reuso revoga apenas a sessão afetada, porque visitantes que não se conhecem dividem a conta (ADR-0037). (`backend/src/modules/auth/auth.service.ts`, `auth.repository.ts`.)
- RN51 `[implementado]`: um código do segundo fator vale uma vez, seja o TOTP (o mesmo passo de 30 s não é aceito de novo) ou o código de reserva. No login, 5 erros seguidos deixam a etapa do segundo fator em espera por conta: 15 min, depois 1 h, depois 24 h, repetindo 24 h. Um acerto ou a desativação do MFA zeram os erros e o nível da espera. A redefinição de senha libera a espera e zera os erros, mas mantém o nível (ADR-0039). (`backend/src/modules/auth/auth.service.ts`, `auth.repository.ts`.)
- RN52 `[implementado]`: excluir a conta exige a senha atual e, com MFA ativo, um código do autenticador ou de reserva. Reautenticação recusada responde 403 e mantém a sessão; o mesmo vale para a troca de e-mail e a desativação do MFA. (`backend/src/modules/auth/reauthentication.service.ts`, `backend/src/modules/user/user.service.ts`)
- RN53 `[implementado]`: a senha definida no cadastro ou na redefinição tem ao menos 15 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços, cabe em 72 bytes não consta na lista de senhas vazadas e não é só uma palavra comum, ou o nome do serviço, cercada de números e símbolos, comparando sem diferenciar maiúsculas. A regra não se aplica ao login (ADR-0041). (`backend/src/shared/validation/passwordSchema.ts`)
- RN06 `[implementado]`: o papel (`role`) é sempre relido do banco a cada requisição, nunca aceito como claim do JWT.
- RN07 `[implementado]`: respostas de recuperação de senha são idênticas exista ou não a conta (anti-enumeração).
- RN08 `[implementado]`: desabilitar o MFA exige senha **e** código válido — nunca só um dos dois; reconfigurar exige desabilitar antes (step-up).
- RN09 `[implementado]`: os ambientes publicados não tratam dado de titular real (ADR-0014). O cadastro público nasce fechado (fail-closed) e reabri-lo exige nova auditoria de conformidade.

### Tarifação — Grupo B (monômio)

Fórmulas conferidas contra `backend/src/shared/tariff/tariff.service.ts`, não apenas contra o documento de referência.

- RN10 `[implementado]`: **custo de disponibilidade** — o faturamento tem piso mensal em kWh conforme o sistema elétrico (REN 1.000/2021, art. 291):

  ```text
  piso = 30 kWh (monofásico) | 50 kWh (bifásico) | 100 kWh (trifásico)
  kwhBilled = max(kwhConsumed, piso)
  ```

- RN11 `[implementado]`: **energia e bandeira** compõem a base tributável:

  ```text
  energia  = kwhBilled × (TUSD + TE)
  bandeira = kwhBilled × (valorPor100Kwh / 100)
  ```

- RN12 `[implementado]`: **tributos "por dentro"** — ICMS, PIS e COFINS integram a própria base de cálculo, então a alíquota efetiva é maior que a nominal:

  ```text
  baseSemTributos = energia + bandeira
  totalComTributos = baseSemTributos / (1 − (ICMS + PIS + COFINS))
  tributos = totalComTributos − baseSemTributos
  ```

- RN13 `[implementado]`: **CIP/COSIP fica fora da base de tributos** — é taxa municipal somada depois, e só no alvo Propriedade:

  ```text
  totalPropriedade = totalComTributos + CIP
  ```

- RN14 `[implementado]`: alvo **Área ou Aparelho** não recebe piso de disponibilidade nem CIP — os dois pertencem à unidade consumidora inteira, e rateá-los por submedidor cobraria duas vezes (decorre de RN03):

  ```text
  kwhBilled = kwhConsumed
  totalSubAlvo = totalComTributos
  ```

- RN15 `[implementado]`: o cálculo devolve sempre a **decomposição completa** (energia, bandeira, tributos, CIP, total), nunca só o total — a UI precisa detalhar de onde vem cada real.
- RN16 `[planejado — sem fase]`: a tarifa efetiva ao consumidor, quando exibida em R$/kWh, segue a mesma composição:

  ```text
  tarifaFinal = (TUSD + TE) / (1 − tributos) + bandeira
  ```

### Tarifação — Grupo A (binômio)

Origem: `.agents/docs/O-Sistema-Eletrico-Brasileiro.md`. Oráculos de teste: Exemplo 6 (A4 Verde, R$ 22.464,75) e Exemplo 7 (A4 Azul com ERE, R$ 101.496,36).

- RN17 `[implementado — Verde e Azul, com ultrapassagem e ERE]`: **conta binômia** — demanda e consumo são cobrados separadamente, e os tributos incidem por dentro sobre o conjunto:

  ```text
  parcelaConsumo = Σ_posto (consumoPosto × (TUSDenergiaPosto + TEenergiaPosto))
  baseSemTributos = parcelaDemanda + parcelaConsumo + ERE + bandeira + ultrapassagem
  totalComTributos = baseSemTributos / (1 − (ICMS + PIS + COFINS))
  total = totalComTributos + CIP
  ```

- RN18 `[implementado — Verde e Azul]`: **parcela de demanda** varia com a modalidade:

  ```text
  Verde: parcelaDemanda = demandaContratada × TUSDdemanda
  Azul:  parcelaDemanda = Σ_posto (demandaContratadaPosto × TUSDdemandaPosto)   // ponta e fora de ponta
  ```

- RN19 `[implementado]`: **demanda medida** é a maior potência média em janelas de 15 minutos, apurada por posto — derivada das próprias leituras, não informada pelo usuário:

  ```text
  demandaPosto = max( média(potênciaAtiva) em cada janela de 15 min do posto )
  ```

  Janela incompleta (medidor offline em parte do intervalo) não pode ser tratada como janela cheia: uma janela de 3 minutos virando "demanda" infla a conta.

- RN20 `[implementado]`: **ultrapassagem de demanda** só existe acima da tolerância de 5%, é cobrada ao triplo e entra **antes** dos tributos (validado no `tariff.service.ts` e no `billing/GroupABillCalculator.ts`, que resolve a demanda medida via `MeterDemandRollupRepository`):

  ```text
  se demandaMedida > 1,05 × demandaContratada:
      ultrapassagem = (demandaMedida − demandaContratada) × 3 × TUSDdemanda
  senão:
      ultrapassagem = 0
  ```

- RN21 `[implementado]`: **energia reativa excedente (ERE)** é cobrada quando o fator de potência fica abaixo de 0,92 — indutivo medido entre 6h e 24h, capacitivo entre 0h e 6h, tarifado em R$/kVArh (validado no `tariff.service.ts`; a agregação por janela em `consumption.repository.ts`). Fórmula: excedente (kVArh) = energia reativa medida − energia ativa × tan(acos(0,92)); tarifa usada é a TUSD de energia fora de ponta (o documento de referência não diferencia a tarifa reativa por posto).
- RN22 `[implementado]`: a **bandeira incide sobre o consumo medido, nunca sobre a demanda**.
- RN23 `[implementado]`: **não há piso de disponibilidade no Grupo A** — o papel equivalente é da demanda contratada, que é paga integralmente mesmo se não utilizada. O caminho de cálculo ramifica por grupo em vez de aplicar o piso incondicionalmente.
- RN38 `[implementado]`: no **Mercado Livre (ACL)**, a TE do catálogo regulado é substituída pela TE negociada no contrato de energia vigente no período — única para o contrato, sem diferenciar por posto (o documento de referência não modela preço negociado por posto horário); a TUSD permanece a do catálogo (encargo de fio, devido independente do ambiente de contratação). A **bandeira tarifária não incide** — nem sobre TUSD, nem sobre TE (ADR-0021). Demanda contratada, ultrapassagem (RN20) e energia reativa excedente (RN21) seguem a mesma regra do ACR, sem alteração. Um mês sem contrato vigente (histórico anterior ao `validFrom`, ou buraco entre dois contratos) degrada para o tratamento do catálogo regulado — TE do catálogo, bandeira normal — em vez de falhar; a propriedade continua consultável mês a mês mesmo antes do contrato começar. **Corte de execução, não regra:** `AclContract.contractedVolumeMwh` é cadastrado mas não entra no cálculo — o custo do mês é sempre `consumo medido × TE contratada`, sem modelar o mecanismo de *take-or-pay* real do mercado livre (o volume contratado é devido mesmo quando o consumo fica abaixo dele, com a diferença liquidada ao PLD); o documento de referência não modela esse mecanismo. Validado em `billing/GroupABillCalculator.ts` (`calculateMonthlyCosts`/`buildGroupAMonthResult`/`resolveGroupAMonthEntry`) — `tariff.service.ts` não precisou de nenhuma mudança.
- RN39 `[implementado]`: a comparação ACR × ACL recalcula o mesmo consumo real medido, mês a mês, nos dois cenários (RN38 para o ACL; catálogo + bandeira para o ACR) — nunca estimativa; só considera propriedade já em ACL (RF35). Um mês sem contrato ACL vigente não entra na comparação — nunca é degradado a um valor "ACL" fictício, que mentiria a diferença como zero; sem nenhum mês comparável no período pedido, falha fechado. O **PLD é contexto informativo** do submercado do contrato no período, exibido junto do resultado, **não entra na fórmula de custo** de nenhum dos dois cenários. **Corte de execução, não regra:** o lado ACR do comparativo aplica a bandeira tarifária **vigente hoje** a todos os meses do período, inclusive passados — não há histórico de bandeira por mês reconstituído aqui; a tela avisa isso ao lado do veredito. Validado em `comparison/property-comparison.service.ts` (`compareAclToAcr`).
- RN41 `[implementado]`: a comparação Convencional × Branca recalcula o mesmo consumo real medido, mês a mês, nos dois cenários (decomposição por posto da Branca — RN27/RN40 — vs. tarifa plana da Convencional) — nunca estimativa; só considera propriedade já em WHITE (RF49). Abaixo do piso de disponibilidade, os dois cenários convergem para a mesma conta (RN27 já delega ao formato Convencional nesse caso) — a diferença naquele mês é exatamente zero, não uma aproximação. Validado em `comparison/property-comparison.service.ts` (`compareBrancaToConvencional`).

### Postos tarifários e calendário

- RN24 `[implementado]`: o consumo é classificado em **ponta e fora de ponta** conforme o horário (intermediário é particularidade da Tarifa Branca — RN40). A janela de ponta é configurável **por distribuidora** — tipicamente 18h–21h, mas varia por local e estado; um valor fixo no código estaria errado para parte do catálogo.
- RN25 `[implementado]`: **fim de semana e feriado contam integralmente como fora de ponta.** O calendário inclui os feriados móveis derivados da Páscoa (Carnaval, Sexta-Feira Santa, Corpus Christi) — é cálculo, não lista fixa: uma lista fixa funciona por um ano e silenciosamente cobra ponta num feriado no ano seguinte.
- RN26 `[implementado]`: o Brasil não tem horário de verão desde 2019 — premissa registrada, a revisar se voltar a existir.
- RN27 `[implementado]`: na Tarifa Branca, o **custo de disponibilidade é calculado com a tarifa Convencional**, não com as horárias (REN 1.098/2024) — armadilha que uma implementação ingênua erra. Validado em `TariffService.calculateForGroupBWhite`: abaixo do piso (30/50/100 kWh conforme sistema elétrico), a conta inteira usa a tarifa Convencional da distribuidora, não a decomposição por posto.
- RN28 `[implementado]`: a Tarifa Branca é **vedada** a B4, à baixa renda e a quem recebe outros descontos; é voluntária para B1 e B3. B4 nunca foi modelado como valor de `BillingClass` (vedação satisfeita pela ausência do valor); baixa renda/outro desconto usam o booleano `receivesBillingDiscount`. Validado em `PropertyService.assertWhiteModalityEligible` (backend) e espelhado em `propertyFormSchema` (frontend, `validateWhiteModalityFields`) — a marcação como `[planejado]` tinha ficado desatualizada desde a issue #418, que já implementou a regra; corrigida ao notar a inconsistência nesta issue.
- RN40 `[implementado]`: o posto **Intermediário** (exclusivo da Tarifa Branca, Grupo B) é a 1h imediatamente antes do início da ponta e a 1h imediatamente depois do fim, em dia útil — fim de semana e feriado continuam integralmente fora de ponta, mesmo nessas horas (RN25). Opt-in (`includeIntermediate`, default `false`) em `classifyPost` e nas duas queries de agregação por posto — o Grupo A nunca passa esse parâmetro, então a mesma hora-relógio continua `OFF_PEAK` para Verde/Azul, sem alteração de comportamento.

### Medição e alertas

- RN29 `[implementado]`: uma amostra só entra no pipeline se for válida — tensão, corrente e potência não negativas e fator de potência dentro de [0,1]. Amostra inválida é descartada com log, sem derrubar a conexão.
- RN30 `[implementado]`: o intervalo entre amostras é limitado a 5 segundos no cálculo de energia — um medidor que ficou offline não pode gerar um salto de consumo proporcional ao tempo parado.
- RN31 `[implementado]`: a agregação por minuto usa **média ponderada pelo tempo de vigência** de cada amostra, não média aritmética.
- RN32 `[implementado]`: **histerese assimétrica do alerta** — abre após 3 amostras consecutivas fora da faixa, fecha após 5 consecutivas dentro dela. A assimetria é proposital: é mais barato permanecer "em alerta" um pouco além do que alternar entre disparado e normal a cada amostra.

  ```text
  minW = referênciaKW × 1000 × (1 − tolerância%)
  maxW = referênciaKW × 1000 × (1 + tolerância%)
  fora = potênciaW < minW  ou  potênciaW > maxW     (dois lados, padrão)
  fora = potênciaW > maxW                           (só acima)
  ```

  O alerta pode vigiar os dois lados da faixa, que é o padrão, ou só o excesso (RF59). Trocar o lado com um episódio em curso encerra e grava o episódio. Validado em `alert/alert-evaluator.ts` (`AlertEvaluator`).

- RN33 `[implementado]`: alerta desabilitado ou excluído durante um episódio em curso **encerra e persiste** o episódio no estado em que estava — não o descarta.
- RN34 `[implementado]`: o sistema aceita medidores que não medem todas as grandezas; grandeza ausente é exibida como "-", nunca como zero — zero é uma medição, ausência não é. *(ADR-0022, confirmada contra o datasheet real do medidor-alvo CCK 7200D: quase todas as grandezas de FNC010 são medidas nativamente, sem cálculo no pipeline. Duas exceções: desequilíbrio de tensão é calculado a partir das três tensões de fase medidas — fórmula fechada, não estimativa; corrente de neutro não é medida nem derivável com confiança e fica **sempre** "-" via esta regra, para qualquer medidor da mesma classe.)*
- RN42 `[implementado nos endereços de rede; porta serial virtual planejada — Fase 31]`: só conta de demonstração pode ter medidor ligado ao simulador. A regra é imposta no backend no cadastro, na edição e a cada conexão, e cobre os endereços de rede e a porta serial virtual do simulador. Em desenvolvimento, uma configuração explícita libera a conta comum; sem ela, a regra vale. Os endereços do simulador vêm de `SIMULATOR_HOSTS` e a liberação é `SIMULATOR_ALLOW_REGULAR_ACCOUNTS`, recusada em produção. Validado em `shared/security/simulatorHost.ts` (`pointsToSimulator`), `meter/meter.service.ts` e `iot/iot-worker/IoTConnectionManager.ts`.
- RN43 `[implementado]`: medidor no ar com a carga desligada continua enviando amostras: tensão e frequência normais, corrente e potências em zero e fator de potência nominal. O zero é uma medição, diferente da ausência de RN34. Implementado em `iot-simulator/server/src/simulation/signalGenerator.ts`.
- RN44 `[implementado]`: horários seguem o fuso `America/Sao_Paulo`. A janela que passa da meia-noite pertence ao dia em que começa. Implementado em `iot-simulator/server/src/simulation/schedule/saoPaulo.ts`.
- RN45 `[implementado]`: nos acionamentos variáveis, início e duração são sorteados uma vez por dia para cada medidor, sem sobreposição dentro da mesma regra e sem passar do fim da janela. Reiniciar o simulador não muda o sorteio do dia. Editar a regra refaz só os acionamentos futuros. Implementado em `iot-simulator/server/src/simulation/schedule/dayPlan.ts`.
- RN46 `[planejado — Fase 31]`: o endereço de unidade Modbus vai de 1 a 247 e não se repete na mesma porta TCP nem na mesma linha serial.
- RN47 `[planejado — Fase 31]`: medidores Modbus da demonstração são lidos a cada 2 segundos, no máximo. O padrão atual do backend, 5 segundos, coincide com o teto de RN30, e qualquer atraso descartaria energia.
- RN48 `[planejado — Fase 31]`: mudar o protocolo dos medidores da demonstração na VPS preserva as leituras, os alertas e o histórico. O seed atual apaga e recria as duas contas, então não serve para essa mudança.
- RN49 `[implementado]`: a potência ativa do medidor geral é a soma das potências ativas dos submedidores no mesmo instante mais uma carga de base própria. A reativa é somada do mesmo modo, e a aparente e o fator de potência são calculados a partir das duas. Submedidor fora do ar continua contando: a carga existe mesmo quando o medidor dela falha. Implementado em `iot-simulator/server/src/simulation/signalGenerator.ts`.

  **Precedência entre os controles de um medidor**, da maior para a menor:

  1. **Fora do ar:** o medidor não envia nada e simula uma falha de comunicação.
  2. **Anomalia:** multiplica a potência nominal pelo tempo definido, mesmo com a carga desligada.
  3. **Acionamento manual** (RF58).
  4. **Programação** (RF57).

### Relatórios e metas

- RN35 `[implementado]`: relatório gerado é **imutável** — para obter informação diferente, gera-se outro. Todos seguem template padronizado com a identidade visual do projeto.
- RN36 `[implementado]`: no agendamento, o dia de envio aceita 1 a 31, mas meses mais curtos não têm todos eles — quando o dia escolhido não existe no mês (fevereiro, meses de 30 dias, ano bissexto), o envio ocorre no **último dia do mês**.
- RN37 `[implementado]`: a meta do ano vigente e as de anos futuros podem ser editadas e excluídas. Metas de anos anteriores são imutáveis, não podem ser excluídas e podem ser usadas como base de referência para uma meta nova. O ano conta em horário de São Paulo e a regra é imposta no servidor (`goal.service.ts`); criar meta de ano passado é rejeitado, e a edição não muda o ano nem a propriedade da meta.
- RN54 `[implementado]`: cada seção do relatório de consumo e do mensal resume o que mostra numa frase, e não afirma o que os dados não sustentam (`backend/src/modules/report/summaries.ts`).
  - **Consumo por dia:** dias incompletos (cortados pelo período ou ainda em curso) ficam fora do mínimo e do máximo, e a frase avisa. Com a faixa entre o maior e o menor dia até 20% da média, diz que o consumo variou pouco; acima disso, dá a faixa e o dia do maior. Com menos de dois dias completos, não há frase.
  - **Por ambiente ou dispositivo:** aponta a maior parcela entre os que têm leitura, pelo nome cadastrado, sem artigo; com um só, para na porcentagem; com nenhum, diz que não há divisão. "Demais consumos" é o total menos os medidos e só aparece se positivo.
  - **Meta no ano** (propriedade com meta em kWh): diz se todos os meses ficaram abaixo ou acima; no caso misto, conta e nomeia os que ficaram acima. Igual à meta conta como abaixo. Ficam fora da frase o mês sem leitura e o mês em curso, cujo parcial não se compara com a meta inteira; com lacuna, a frase não cita intervalo de meses.
  - **Ausências:** sem meta, o cartão e o gráfico da meta são omitidos; sem custo apurável, o cartão de custo é omitido; sem mês anterior, ou com o mês em curso, não há comparação com ele; sem leituras, a seção diz que não há leituras e não desenha gráfico.
- RN55 `[implementado]`: os relatórios do Grupo A (mensal e demanda) resumem a conta, a demanda e o mercado sem afirmar o que os dados não sustentam (`backend/src/modules/report/groupASummaries.ts`).
  - **Demanda:** acima da contratada em até 5%, inclusive, diz o excesso e que não há cobrança; acima de 5%, que há. Na Azul vale o posto com o maior excesso. Sem excesso, o relatório de demanda diz que ficou dentro e o mensal não mostra aviso. Sem medição completa, ou com um posto sem medição e o outro dentro, diz que não há como comparar, e os indicadores ficam como "-". Com o mês em curso, a frase avisa que vale até a emissão.
  - **Consumo por dia:** com a média dos domingos mais de 20% abaixo da dos outros dias, destaca os domingos; senão, vale a RN54.
  - **Conta, ponta e áreas:** a conta cita as duas maiores parcelas; a ponta diz quantas vezes o kWh dela custou o de fora de ponta, antes dos tributos, só com consumo nos dois postos; as áreas seguem a RN54.
  - **Mercado livre:** compara de janeiro ao mês do relatório, só nos meses com contrato, dizendo se custou a menos, a mais ou o mesmo que o cativo.
  - **Ausências:** sem contrato ACL, não há cartão de economia nem comparação; sem conta calculável, o relatório diz isso e omite custo, composição e comparação.
- RN56 `[implementado]`: o relatório de qualidade de energia resume a tensão e a distorção harmônica sem afirmar o que os dados não sustentam (`backend/src/modules/report/qualitySummaries.ts`).
  - **Tensão nominal:** o cadastro não a guarda, então é deduzida da maior média entre as fases, para uma fase perdida não rebaixar a faixa das outras: abaixo de 170 V é 127 V, senão 220 V.
  - **Faixa adequada:** de 202 a 231 V para 220 V e de 117 a 133 V para 127 V (PRODIST, Módulo 8, Anexo 8.A, Tabelas 4 e 5, REN ANEEL 956/2021). Com o mínimo e o máximo de todas as fases dentro dela, diz que ficaram dentro; senão, cita as fases que saíram e os valores. A comparação é indicativa: não substitui a apuração oficial do PRODIST, que usa outro método de medição, e o relatório diz isso.
  - **Distorção harmônica:** diz que ficou estável quando o maior e o menor dia diferem em até 20% da média dos dias, em cada grandeza medida; senão, informa de quanto a quanto foi. Com menos de dois dias, não há frase.
  - **Ausências:** grandeza não medida aparece como "-" (RN34), e a seção sem nenhum dado é omitida.

## 2.4 Funcionamento

**FNC001 — Ingestão de leitura IoT até a leitura agregada** `[implementado]`

1. O adaptador do protocolo configurado no Medidor (`IoTConnectionManager`) recebe uma amostra bruta.
2. `IoTDataProcessor` valida a amostra (RN29), normaliza (calcula `deltaSeconds` desde a anterior, com o clamp de RN30) e a repassa ao `MinuteBuffer` do medidor.
3. `MinuteBuffer` acumula a amostra no balde do minuto corrente, ponderando tensão/corrente/potência/fator de potência pelo `deltaSeconds` (RN31).
4. `MinuteRollupScheduler` persiste periodicamente os baldes fechados como `MeterReading`, via upsert idempotente (`secondsCovered` permite merge se o rollup rodar mais de uma vez no mesmo minuto).
5. A amostra bruta é simultaneamente repassada ao `AlertEvaluator` (FNC002) e transmitida via SSE (`UserEventHub`) a quem estiver com a tela aberta.

**FNC002 — Avaliação e ciclo de vida de um alerta** `[implementado]`

1. `AlertEvaluator` mantém em memória um cache `meterId → Alert[]` (só habilitados), carregado no boot e invalidado a cada create/update/delete/toggle de alerta.
2. A cada amostra recebida, compara a potência ativa contra a faixa de RN32.
3. Fora da faixa por 3 amostras consecutivas → abre o episódio (`firing = true`), guardando `startedAt` e acumulando min/máx/soma de potência.
4. Dentro da faixa por 5 amostras consecutivas → fecha o episódio: persiste um `AlertTriggerEvent` (duração, estatísticas) e emite notificação + evento SSE.
5. Se o alerta for desabilitado ou excluído durante um episódio em curso, aplica-se RN33.

**FNC003 — Cálculo de custo de uma agregação de consumo (Grupo B)** `[implementado]`

1. Dado um `kwhConsumed` do período e o alvo, busca os parâmetros tarifários da distribuidora da Propriedade (`tusdPerKwh`, `tePerKwh`, `icmsRate`, `pisRate`, `cofinsRate`) e o valor por 100 kWh da bandeira vigente.
2. Se o alvo for **Propriedade**: aplica o piso de RN10 e soma a CIP conforme RN13; Área e Aparelho seguem RN14.
3. Calcula energia e bandeira (RN11) e aplica os tributos por dentro (RN12).
4. Retorna a decomposição completa (RN15).

> As telas descritas de FNC004 a FNC013 nascem do handoff `2026-09-06-lumitrack-completo` (tela `LumiTrack Home v2`), que **substitui a `Home` anterior como design-alvo do app logado**. A navegação passa a ser Painel · Análise · Histórico · Relatórios · Alertas · Distribuidoras · Sobre, mais Configurações. Cada FNC registra o que já existe hoje, para o planejamento não confundir "redesenhar" com "construir do zero".

**FNC004 — Painel** `[implementado]` *(estrutura de navegação: Fase 23)*

Tela inicial com o panorama geral, filtrada pela propriedade selecionada no seletor da topbar. Seções:

1. Bandeira tarifária vigente (Grupo B).
2. Alertas em disparo no momento.
3. Consumo de hoje em tabela hierarquizada, expansível por nível.
4. Gráfico do peso de cada medidor no total.
5. Gráfico de meta versus realizado (depende de FNC011).
6. Gráfico de demanda contratada versus demanda atual, exclusivo do Grupo A (depende de RF28).

**Hoje:** `/dashboard` (`pages/dashboard/DashboardPage.tsx`) mostra, para a propriedade escolhida no seletor da página: a demanda atual contra a contratada (só no Grupo A; `DemandSection`, com os cards Demanda atual, Máxima do mês, Contratada e Ultrapassagem e o gráfico do dia, e a contratada em degrau por posto na Azul), a tabela "Consumo de hoje" (propriedade, áreas e dispositivos, com kWh e R$ do dia; `TodayConsumptionSection`), a pizza "Peso de cada medidor" (as áreas com medidor no mês, com menu de seleção; `AreaWeightSection`) e o bloco "Meta de consumo" (Mês | Ano e kWh | R$, com acumulado, projeção e situação, e no Grupo A a faixa "Horário de ponta"; `GoalSection` e `PeakHoursBand`). Abaixo ficam os blocos que o Painel já tinha, que o design v2 não desenha e permanecem por decisão: bandeira vigente, KPIs de consumo e custo, potência em tempo real, histórico e comparação entre propriedades. Dado ausente aparece como "-", nunca como 0. A demanda tem backend próprio (`modules/demand`, `GET /api/demand/overview`: máxima do mês e ultrapassagem do rollup, demanda atual e curva do dia das leituras por minuto, pela mesma regra de janela do rollup); a meta usa `/api/goals/progress` e, no Mês, o consumo diário de `/api/consumption`, que devolve o kWh de hora, dia e minuto do Grupo A e da Tarifa Branca sem `costBrl`. O R$ do Mês é só a parte variável do custo diário (sem piso, iluminação pública nem demanda), e por isso o Mês em R$ não mostra a Situação.

**FNC005 — Análise** `[implementado]`

Onde o usuário examina em detalhe consumo, custo e medições de cada item cadastrado.

1. À esquerda, lista hierarquizada (Propriedades → Áreas → Dispositivos) com campo de busca; à direita, a página de detalhes do item selecionado.
2. A página de detalhes tem duas abas: **Consumo e Custos** e **Grandezas Elétricas**.
3. Na aba **Consumo e Custos**: dados do item e do seu medidor, gráfico de consumo em tempo real (minuto a minuto) e comparação em barras do consumo no mês, em kWh ou R$ — entre Áreas quando o alvo é uma Propriedade, entre Dispositivos quando o alvo é uma Área, sempre restrita aos que têm medidor vinculado. O R$ só existe quando o custo é calculável (Grupo B Convencional); em Grupo A e Tarifa Branca a comparação de áreas e dispositivos fica em kWh, com o R$ desabilitado e explicado.
4. Na aba **Grandezas Elétricas**: cards em tempo real (segundo a segundo) de tensão (por fase, fase-neutro média, desequilíbrio), corrente (por fase, neutro e média), potência (ativa total e por fase, reativa, aparente, frequência), fator de potência (média em destaque, por fase) e THD de tensão e corrente por fase. Grandeza não fornecida pelo medidor aparece como "-" (RN34).
5. Abaixo dos cards, a área de análise: o usuário escolhe janela do gráfico, dia, hora, agregação e grandeza, e aciona "Gerar análise" para plotar gráfico e tabela.
6. Com janela **Hora**, gráfico e tabela seguem a agregação escolhida. Com janela **Dia**, os dados são exibidos de hora em hora e os campos Hora e Agregação ficam desabilitados.

**Hoje:** `/propriedades` mostra a árvore de seleção com busca (`components/analysis/AnalysisTree.tsx`, seleção pela URL) à esquerda e o detalhe do item à direita. Os detalhes da **Propriedade** (`pages/property/PropertyDetailsPage.tsx`, `components/property/AreaComparison.tsx`), da **Área** (`pages/area/AreaDetailsPage.tsx`, `components/device/DeviceComparison.tsx`) e do **Dispositivo** (`pages/device/DeviceDetailsPage.tsx`) seguem o design: dados, Medidor e gráfico em tempo real; Propriedade e Área trazem a comparação em barras em kWh ou R$, e Área e Dispositivo os KPIs "Consumo hoje" e "Custo do mês" (`hooks/useTargetConsumptionKpis.ts`), sempre do medidor do próprio item. O consumo vem de `GET /api/consumption/summary` (`consumption.service.ts`), com `costBrl` opcional. Criar e excluir Propriedade, Área e Dispositivo só existem em Configurações → Cadastro; nas páginas de Análise só se edita. A aba **Grandezas Elétricas** (`components/electrical/ElectricalQuantitiesTabPanel.tsx`) e a área de análise configurável (`components/analysis/SeriesAnalysisSection.tsx`, `GET /api/meter-readings/series`) foram entregues na Fase 25.

**FNC006 — Histórico e comparações** `[implementado]`

1. O usuário seleciona o alvo (Propriedade, Área ou Dispositivo) e a grandeza medida — uma das 9 grandezas elétricas de FNC005 (consumo, custo e demanda do protótipo ficam fora).
2. Define dois períodos — A (início e fim) e B (início e fim) —, em dias inteiros, de **mesma duração** e de até 92 dias cada; o formulário explica o motivo e bloqueia o envio quando a regra é violada.
3. O sistema plota o gráfico comparativo — duas linhas sobrepostas (A e B) por posição de balde, hora a hora num período de um dia e dia a dia nos maiores — e uma seção com as diferenças entre os períodos: a variação de B sobre A em destaque (percentual, vermelho se B ficou acima, verde se abaixo, neutro dentro de 1%) e os cards de média, diferença absoluta, pico e dias de cada período. Grandeza ausente aparece como "-" (RN34).

**Hoje:** `/historico` (`pages/history/HistoryPage.tsx`, `components/history/PeriodComparisonForm.tsx`, `PeriodComparisonDifferences.tsx`, `PeriodComparisonChartCard.tsx`), alimentada por `GET /api/meter-readings/compare-periods` (`useMeterReadingComparePeriods`).

**FNC007 — Relatórios** `[implementado]`

Gestão e agendamento de relatórios em PDF e CSV, com template padronizado (referência: tela `LumiTrack Relatório A4` do handoff) e imutabilidade conforme RN35.

1. A tela reúne três blocos: emissão de um relatório, envios automáticos previstos para os próximos 15 dias, e histórico de todos os relatórios gerados.
2. Para emitir, o usuário seleciona **escopo** (propriedades, áreas, dispositivos), **tipo** (mensal, consumo, alertas, qualidade de energia, demanda — este último exclusivo do Grupo A), **período** (depende do tipo) e **formato** (depende do tipo). Ao acionar "Gerar relatório", o histórico é atualizado e o arquivo é oferecido para download.
3. No histórico, cada relatório pode ser baixado ou excluído.
4. O agendamento é configurado em Configurações → Relatórios (FNC008), acrescentando aos campos de emissão: **periodicidade** (diária, semanal, mensal, trimestral, semestral, anual), **dia do envio** (com a regra de RN36) e **destinatários** (e-mails separados por vírgula). A lista de configurações permite editar e excluir.

**Hoje:** `/relatorios` (`pages/report/ReportsPage.tsx`) reúne a emissão (`ReportEmissionForm`), os envios previstos para os próximos 15 dias (`ReportUpcoming`) e o histórico (`ReportHistory`); a gestão do agendamento fica em `/configuracoes/relatorios` (`ReportSchedulesPage`). Backend: `modules/report` (emissão, histórico, download, exclusão, geradores de PDF e CSV) e `modules/report-schedule` (CRUD e `ReportScheduleRunner`, que gera o relatório do período e o envia por e-mail como anexo). Os tipos alertas, qualidade de energia e demanda emitem um relatório de resumo e tabelas (`modules/report/documents/`); a demanda é apurada por mês e exige propriedade do Grupo A, e os cinco tipos podem ser agendados (mensal e demanda só com frequência mensal).

**FNC008 — Configurações** `[implementado (estrutura, Cadastro, Relatórios e Metas)]`

Menu à esquerda com as configurações disponíveis e, à direita, a página da configuração selecionada.

- **Cadastro:** seções de cadastro e a estrutura hierárquica completa, com botões de edição e exclusão em cada componente. As três ações abrem janela modal; a exclusão exige confirmação.
- **Relatórios:** gestão dos relatórios automáticos descritos em FNC007.
- **Metas:** gestão das metas descritas em FNC011.
- **Cálculos e tarifas:** catálogo tarifário editável com vigência, exclusivo do Grupo A `[planejado — sem fase]` (RF45).

> **Conta (dados pessoais, troca de senha, exportação de dados — RF17 —, exclusão da conta e 2FA) não é sub-página de Configurações:** no design vigente Perfil e Segurança são telas próprias, acessadas pelo menu do usuário junto com Configurações. O **Medidor** também não é cadastrado aqui — é cadastrado nas páginas de detalhe da Análise (FNC005).

**FNC009 — Simulador IoT** `[implementado em MQTT; o restante planejado — Fase 31]`

**Ator:** administrador, por túnel SSH.

0. O administrador entra com o token do simulador. A sessão dura 12 horas e pode ser encerrada no rodapé do painel.
1. O cabeçalho traz o logo e o nome do LumiTrack, o estado da conexão e a troca de tema.
2. O painel lista as redes. Cada uma mostra o protocolo, o endereço para conexão e quantos medidores estão no ar. O total com carga aparece no topo do painel, e o estado de cada medidor, na linha dele.
3. O administrador cria uma rede e escolhe o protocolo. Os campos seguintes dependem dele:
   - MQTT: cada medidor tem um tópico.
   - Modbus TCP: cada medidor tem um endereço de unidade.
   - Modbus RTU: a rede tem velocidade da linha, e cada medidor tem um endereço de unidade.
4. O administrador adiciona o medidor com nome, endereço, parâmetros elétricos e programação.
5. O medidor mostra se está no ar, se a carga está ligada, a última amostra e o próximo acionamento.
6. O administrador pode tirar o medidor do ar, acionar a carga, disparar ou encerrar uma anomalia, editar e remover.

**Desvios**

- 3a. A rede já tem medidores: o protocolo não pode ser alterado.
- 4a. O tópico ou endereço já está em uso: o sistema recusa e mostra qual medidor o usa.
- 6a. O administrador remove uma rede ou um medidor: o sistema pede confirmação e informa o que será perdido.
- 6b. O painel perde a conexão com o simulador: avisa, mantém os últimos dados identificados como desatualizados e tenta reconectar.

**Limites**

- As contas de demonstração são somente leitura, e RN42 impede as contas comuns. Por isso, na VPS, um medidor novo criado no painel funciona no simulador, mas só aparece no LumiTrack se entrar também nos dados de demonstração do backend.
- EtherNet/IP, PROFINET, PROFIBUS, RS232 e RS485 em formato próprio continuam sem simulação.
- O simulador não gera leituras retroativas.
- Feriados não são considerados na programação.

**Hoje:** o painel cria redes MQTT, adiciona medidores (nome, tópico e parâmetros), liga e desliga cada um, mostra há quanto tempo ele publica e dispara anomalias. O painel também programa os horários de cada carga e a soma do medidor geral, tem tema claro, escuro e do sistema, e é publicado na VPS com acesso só por túnel SSH.

**FNC010 — Grandezas fornecidas pelo medidor** `[implementado]`

O medidor envia ao sistema: tensão (por fase, fase-neutro média, desequilíbrio); corrente (por fase e de neutro); potência (ativa total, reativa, aparente, ativa por fase, frequência); fator de potência por fase; THD de tensão por fase; THD de corrente por fase.

O sistema opera com qualquer medidor, inclusive os que não medem todas as grandezas — a ausência é exibida conforme RN34. *(ADR-0022, verificada contra o datasheet do CCK 7200D: todas as grandezas são medidas nativamente e persistidas como tal, exceto desequilíbrio de tensão — calculado no pipeline a partir das três tensões de fase medidas — e corrente de neutro, que o medidor-alvo não mede nem permite derivar com confiança e por isso fica sempre "-".)*

**FNC011 — Metas** `[implementado]`

1. O usuário cadastra metas de consumo (kWh) e custo (R$); propriedades do Grupo A têm também meta de demanda.
2. A tela mostra: card "Metas de consumo anual" com a meta vigente e botão de nova meta; seção com gráfico de barras de meta versus realizado, acompanhada dos cards Meta do ano, Realizado até o mês corrente, Desvio acumulado em % e Consumo específico alvo em kWh; e o histórico de metas em tabela (ano, meta, realizado, desvio, base de referência e situação).
3. O histórico oferece as ações: usar como referência, editar e excluir (ano vigente e futuros) — conforme RN37.
4. O formulário de nova meta pede: ano da meta, ano de referência, consumo específico alvo em kWh, meta mês a mês em kWh e o percentual de alerta ao atingir (RF43).

**Hoje:** `/configuracoes/metas` (`pages/settings/GoalsPage.tsx`) mostra, para a propriedade escolhida (a mesma seleção do Painel, ou a propriedade do aviso quando se chega pelo link dele, até o usuário escolher outra), o card da meta do ano corrente, o bloco "{ano} · meta vs. realizado" (gráfico de barras por mês e os cards Meta do ano, Realizado até o mês corrente, Desvio acumulado e a meta do mês) e o histórico (ano, meta, realizado, desvio, base de referência e situação), com criar, editar e excluir; backend em `modules/goal` (`/api/goals`, e `/api/goals/progress` para o acompanhamento). A meta é de uma propriedade, única por ano e unidade; a meta do ano é a soma dos 12 meses em kWh e em R$ e, em kW, a maior meta mensal; e o consumo específico alvo do formulário é só um atalho que repete o valor nos 12 campos, sem ser guardado. O ano da meta não muda na edição. O realizado vem da agregação mensal de leituras do medidor da propriedade; mês sem leitura aparece como "-", nunca como zero, e fica fora do desvio e da meta comparada. O desvio acumulado compara o realizado com a meta dos mesmos meses, com o mês corrente proporcional aos dias decorridos (o design comparava o consumo parcial com a meta cheia do mês). A situação é "Em andamento" no ano corrente e nos futuros; num ano passado, "Cumprida" se o realizado não passa da meta, "Não cumprida" se passa, e "-" se o ano não teve nenhuma leitura. Nas metas de anos passados, a ação "usar como referência" abre o formulário de nova meta já preenchido: o ano seguinte ao corrente (o primeiro ainda sem meta), o ano escolhido como referência e cada mês com o realizado daquele ano, arredondado a kWh inteiro — mês sem leitura fica vazio, nunca zero, e o consumo específico é a média dos meses com leitura. O alerta de meta (RF43) avisa quando o consumo do mês alcança o percentual da meta do mês, ou o acumulado do ano o da meta anual: o avaliador roda a cada 15 minutos, considera só as metas do ano corrente e grava, na própria meta, o último mês e o aviso anual já dados — editar a meta zera essas marcas. O aviso chega ao sino de notificações com link para Configurações → Metas; a página de Alertas ganhou o bloco "Alertas de meta", com o percentual atingido no mês e no ano e a situação de cada período (notificado, atingido ou dentro da meta). Cada meta é de uma **unidade** — consumo em kWh, custo em R$ ou, no Grupo A, demanda em kW —, e uma propriedade pode ter uma de cada no mesmo ano; a página tem o seletor de unidade (kWh | R$, e kW no Grupo A) e card, acompanhamento, histórico, formulário e referência valem para a unidade escolhida (valores em reais aparecem inteiros). O realizado em R$ vem do custo mensal que o cálculo de consumo já faz (grupo tarifário, bandeira, ACL, Tarifa Branca), sem recalcular tarifa; como esse custo já traz desde o dia 1 as cobranças fixas (iluminação pública, piso de disponibilidade, demanda contratada), o mês corrente em R$ conta contra a meta cheia do mês — e não proporcional aos dias, como em kWh —, no desvio e no alerta, e o custo fixo já incorrido conta para atingir o percentual; onde o custo não é calculável (sem medidor, Grupo A em modalidade sem apuração) o mês fica ausente ("-"), como no relatório mensal. O alerta avalia cada meta na sua unidade, com mensagens de consumo ou de custo. A **meta de demanda** (kW) existe só para propriedade do Grupo A — o servidor recusa as demais — e aparece como terceira aba do seletor de unidade. A demanda é um pico, e não um total que se soma: a meta de cada mês é um teto de kW; o realizado do mês é a demanda medida (maior potência média de 15 minutos entre os postos, lida do rollup de demanda), e mês sem janela medida fica ausente ("-"), nunca 0 kW. No ano, a "meta" é a maior meta mensal, o "realizado" é a maior demanda medida e o desvio é o do pior mês (sem proporcional ao mês corrente, já que o pico até agora é um piso do pico do mês); no ano passado, a meta é cumprida se nenhum mês passou do teto. O alerta é só mensal (pico do mês contra o teto do mês): pico não acumula, então não há aviso anual. É independente do alerta de ultrapassagem de demanda contratada (RF28), que segue como está.

**FNC012 — Sessões ativas** `[implementado]`

1. O usuário consulta em quais dispositivos sua conta está autenticada.
2. Pode encerrar qualquer sessão individualmente, ou todas as outras de uma vez.
3. Em modo de demonstração, a listagem é apenas representativa.

**Hoje:** a página Segurança (`/seguranca`, `components/security/SessionsSection.tsx`) lista as sessões da conta — web (refresh token vigente) e mobile (token vigente), uma por `sessionId` —, com o dispositivo reduzido (`Chrome · Windows`), o IP mascarado (`189.45.xx.xx`), o último acesso (a emissão do token vigente: o último refresh na web, o login no mobile) e o selo "Esta sessão"; sessão aberta antes do registro mostra "Origem não registrada". Cada sessão, menos a atual, tem "Encerrar", e "Encerrar todas as outras" fica no cabeçalho quando há outra sessão; as duas ações pedem confirmação e valem na hora: o refresh token e os JWTs de acesso da sessão são revogados (por `sessionId`), e o aparelho encerrado que tentar renovar recebe 401 sem derrubar as outras sessões, nem mesmo dentro da janela de graça do refresh, e a tentativa fica na auditoria (`REVOKED_TOKEN_USE`). A sessão atual não tem botão (como no desenho; o "Sair" do menu a encerra), mas o servidor aceita o id dela e a encerra como um logout, limpando os cookies. Sessão alheia, inexistente ou já encerrada responde 404; a conta de demonstração recebe 403 nas duas ações e, na listagem, uma lista fixa. Cada ação grava `SESSION_REVOKE` no log de auditoria, com o escopo e a contagem, sem token.

**FNC013 — Alertas (ampliação)** `[implementado]`

1. Para verificação de ultrapassagem de demanda contratada, a demanda atual considerada é o agregado de 15 minutos (RN19) — `[implementado]` (`DemandAlertScheduler`, sobre `MeterDemandRollup`).
2. O usuário pode configurar alerta de meta, que aparece na página de alertas junto dos demais — `[implementado]` (bloco "Alertas de meta" em `GoalAlertsSection`).

**FNC014 — Retomada após o reset da VPS** `[implementado; Modbus planejado — Fase 31]`

1. O Docker inicia os contêineres.
2. O simulador lê a configuração salva (RF50) e abre o broker MQTT e as portas Modbus.
3. O simulador recupera o sorteio do dia (RN45) e calcula se cada carga deveria estar ligada agora.
4. O backend conecta os medidores e repete as tentativas que falharem (RF51).
5. As leituras voltam ao LumiTrack.

O consumo do período em que a VPS ficou parada não é inventado (RN30).

**FNC015 — Programação de um medidor** `[implementado]`

Carga é o equipamento medido. Acionamento é cada período contínuo em que ela fica ligada, e janela é o intervalo do dia em que os acionamentos podem ocorrer.

1. O administrador abre a programação do medidor e escolhe o modo.
2. Se o modo tiver horários, adiciona uma ou mais regras.
3. O painel mostra o exemplo do dia e o consumo estimado.
4. O administrador salva.
5. O simulador aplica a programação sem reiniciar. Um acionamento em curso termina no horário previsto.

O medidor geral não tem programação própria. No lugar dela, mostra os submedidores somados e a carga de base.

**Programação inicial da demonstração**

Estes valores são o ponto de partida e podem ser ajustados. A duração é sorteada dentro da faixa indicada.

Casa Demo, em MQTT:

| Medidor | Potência | Dias | Funcionamento |
|---|---|---|---|
| Sala de Estar | 900 W | Segunda a sexta | 1 vez entre 17h30 e 23h, de 180 a 270 min |
| | | Sábado e domingo | 2 vezes entre 10h e 23h, de 120 a 240 min |
| Cozinha | 1.900 W | Todos | 1 vez entre 6h e 8h, de 10 a 20 min |
| | | Todos | 1 vez entre 11h e 13h, de 30 a 60 min |
| | | Todos | 1 vez entre 18h e 20h30, de 20 a 50 min |
| Quarto Casal | 750 W | Todos | 1 vez entre 22h e 4h, de 120 a 240 min |
| Banheiro, chuveiro elétrico | 4.800 W | Todos | 2 vezes entre 6h e 8h, de 5 a 12 min |
| | | Todos | 2 vezes entre 18h e 22h, de 5 a 12 min |
| Área de Serviço | 1.100 W | Terça, quinta e sábado | 1 vez entre 8h e 12h, de 40 a 70 min |
| Medidor geral | Soma mais 150 W | Todos | Carga de base sempre ligada |

Metalúrgica Demo, em Modbus:

| Medidor | Protocolo | Potência | Dias | Funcionamento |
|---|---|---|---|---|
| Administrativo | TCP | 2.200 W | Segunda a sexta | Fixo, das 8h às 18h |
| Torno CNC | RTU | 4.800 W | Segunda a sexta | 3 vezes entre 7h30 e 12h e 3 vezes entre 13h e 17h, de 30 a 70 min |
| Solda MIG/MAG | RTU | 3.600 W | Segunda a sexta | 6 vezes entre 7h30 e 12h e 6 vezes entre 13h e 17h, de 5 a 20 min |
| Compressor | RTU | 7.800 W | Segunda a sexta | 10 vezes entre 7h30 e 12h e 10 vezes entre 13h e 17h, de 8 a 15 min |
| Medidor geral | TCP | Soma mais 600 W | Todos | Carga de base sempre ligada |

Consumo estimado do medidor geral num mês de 30 dias, com 22 dias úteis:

| Conta | Sem programação | Com a programação |
|---|---|---|
| Casa Demo | 2.520 kWh | 480 kWh |
| Metalúrgica Demo | 13.680 kWh | 2.300 kWh |

A estimativa usa a duração média de cada faixa e a potência nominal. As potências nominais são as atuais.
