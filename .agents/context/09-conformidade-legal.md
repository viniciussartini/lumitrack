# 09 — Conformidade Legal Brasileira (LGPD + ECA Digital + correlatas)

> Fonte única de conformidade legal, referenciada pelas skills. Lei nº 13.709/2018 (LGPD) + regulamentação da **ANPD** (Agência Nacional de Proteção de Dados — agência reguladora desde a Lei 15.352/2026, que também fiscaliza o ECA Digital) + Lei 15.211/2025 (ECA Digital) + legislação correlata.
>
> **Checklist de engenharia informado pela lei — não é parecer jurídico.** Tratamento de alto risco, produto acessado por menores e conteúdo gerado por usuário pedem apoio de encarregado/advogado. A interseção *segurança × proteção de dados* (PII em log, criptografia) vive em `05-security-standards.md`.
>
> **Verificado em 2026-11.** A regulação está em movimento (ver "Radar regulatório" no fim) — ao revisar o kit, confira as datas e os itens pendentes.
>
> **Ver [ADR-0014](../docs/adr/0014-ambientes-permanentemente-demonstracao.md):** os dois ambientes publicados do LumiTrack (produção VPS + staging Render/Neon) são **permanentemente ambientes de demonstração**, sem titular real. Os itens abaixo marcados **"Deferido — ver ADR-0014"** continuam como checklist de referência (útil para quem fizer fork e operar com dado real), mas não são trabalho ativo enquanto essa ADR vigorar.

## Inventário de operadores (derivado do `04`)

- [ ] **Toda ferramenta do `04` que recebe dado pessoal é operador** — hospedagem, banco gerenciado, rastreamento de erro, analytics/session replay, e-mail transacional, pagamentos, filas gerenciadas, provedor de LLM. Liste-as com: o que recebem, onde ficam hospedadas (país/região) e o contrato que as cobre.
- [ ] O inventário alimenta as seções **Operadores/DPA** e **Transferência internacional** abaixo — e é revisado sempre que o `04` mudar.

## Regime aplicável — Agente de Pequeno Porte (Res. CD/ANPD 2/2022)

- Solo dev / MVP / startup geralmente **se enquadra** (microempresa, EPP, startup, pessoa natural) — **exceto** quando faz tratamento de alto risco.
- Benefícios: **encarregado (DPO) dispensado** — porém **obrigatório manter canal de comunicação** com o titular; registro de operações simplificado; **prazos em dobro** (resposta a titulares e comunicação de incidentes).
- **Não dispensa:** bases legais, princípios, direitos do titular, transparência e segurança — nem as obrigações do ECA Digital.
- Fora do pequeno porte: encarregado obrigatório, conforme o regulamento do encarregado (Res. CD/ANPD 18/2024).

## Bases legais (Art. 7 / Art. 11)

> **Atribuição formal com revisão jurídica: deferido — ver ADR-0014.** O `ROPA.md` já registra uma base legal por operação (o que o código implementa); a atribuição formal, com revisão de advogado/encarregado, só se justifica havendo titular real.

- [ ] Cada operação de tratamento tem **base legal definida e documentada** (consentimento, execução de contrato, legítimo interesse, obrigação legal, etc.).
- [ ] Dados sensíveis (Art. 5º, II) usam as bases restritas do Art. 11.

## Direitos do titular (Art. 18 + Art. 20)

- [ ] Estrutura para atender: confirmação, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, informação sobre compartilhamento, **revogação de consentimento** e **revisão de decisões automatizadas** (Art. 20).
- [ ] **Canal de comunicação** para exercício dos direitos (obrigatório mesmo no pequeno porte).
- [ ] Resposta **material**, não só formal: confirmar o recebimento sem entregar o dado pedido não cumpre o direito.

## Consentimento e transparência (Art. 8, 9)

> **Reaceite via `consentVersion` e granularidade Termos/Política separados: deferido — ver ADR-0014.** O campo já existe no schema; comparar/forçar reaceite só se justifica havendo titular real aceitando algo de fato.

- [ ] Quando a base for consentimento: livre, informado, específico, **granular** e revogável tão facilmente quanto concedido.
- [ ] **Aviso de Privacidade** claro: finalidade, retenção, compartilhamento (operadores do inventário), contato do responsável.

## Dados sensíveis (Art. 5º II, 11)

- [ ] Dados sensíveis: tratamento restrito + segurança reforçada.
- [ ] Biometria (reconhecimento facial, digital) é dado sensível — inclusive quando usada só para verificar identidade ou idade.

## Crianças e adolescentes — LGPD (Art. 14)

- [ ] Tratamento sempre no **melhor interesse**; dado de criança com consentimento **específico e destacado** de um dos pais/responsável.
- [ ] Quando o produto for direcionado a menores ou de acesso provável por eles, a seção **ECA Digital** abaixo se soma a esta.

## ECA Digital — produtos e serviços digitais (Lei 15.211/2025)

> **Em vigor desde 17/03/2026**, com decretos de regulamentação e fiscalização da ANPD. Sanções chegam a **R$ 50 milhões por infração**. Cria obrigações operacionais para aplicativos, jogos, redes sociais, plataformas de conteúdo, lojas de aplicativos e qualquer serviço digital **direcionado a crianças e adolescentes ou de acesso provável por eles**.
>
> **Teste de aplicabilidade — respondido na entrevista do `scaffold-projeto` e registrado em ADR:** a pergunta não é "o produto é para menores?", e sim "**é provável que menores o usem?**" (rede social, comunidade, jogo, conteúdo de entretenimento ou educação, e-commerce de itens populares entre jovens tendem a ser). Se sim, a seção vale integralmente; se não, o ADR registra a justificativa e o que mudaria a resposta. Os itens aplicáveis viram RNF/RN no `02`.
>
> O alcance exato de cada obrigação depende dos decretos e da regulação da ANPD — trate a lista como checklist de engenharia e confirme com apoio jurídico.

- [ ] **Verificação de idade confiável** para acesso a conteúdo, produto ou serviço impróprio à faixa etária — **autodeclaração não vale**. Prefira o sinal de idade fornecido por loja de aplicativos/sistema operacional quando disponível, ou um provedor de verificação; não construa verificação própria que colete mais do que o necessário.
- [ ] **Minimização na verificação:** o dado coletado para aferir idade não é reaproveitado para cadastro, perfilamento ou publicidade, e tem retenção mínima. Se envolver biometria, é dado sensível (acima).
- [ ] **Proteção por padrão** em conta de menor: as configurações mais protetivas vêm ligadas (privacidade do perfil, contato com desconhecidos, geolocalização, compartilhamento).
- [ ] **Ferramentas de supervisão parental/familiar** acessíveis e compreensíveis.
- [ ] **Sem design manipulativo** voltado a menores: nada de mecanismo que incentive uso compulsivo (exemplos típicos: recompensa por tempo de uso, notificação para reengajar, rolagem/reprodução sem fim por padrão) nem que dificulte encerrar a conta.
- [ ] **Publicidade:** é **proibido usar perfilamento para direcionar publicidade comercial** a crianças e adolescentes. Na prática: conta identificada como de menor não alimenta segmentação de anúncios nem é enviada a plataforma de ads.
- [ ] **Jogos (art. 20):** caixas de recompensa (*loot boxes*) são **vedadas** em jogos direcionados a menores ou de acesso provável por eles, conforme a classificação indicativa; interação entre usuários (chat, áudio, vídeo) tem restrições próprias, e o jogo precisa de classificação indicativa, controle parental e canal de denúncia.
- [ ] **Canal de denúncia e remoção ágil** de conteúdo que viole direitos de crianças e adolescentes, inclusive após notificação de entidades representativas — sem esperar ordem judicial.
- [ ] **Avaliação de risco desde a concepção** (cruza com RIPD, abaixo) e registro das medidas adotadas.

## Minimização, retenção e eliminação (Art. 6, 15, 16)

> **Retenção por titular (`MeterReading`/`AlertTriggerEvent`/etc.) e DSAR completo: deferido — ver ADR-0014.** Sem titular real, não há prazo de retenção a cumprir nem urgência de export. O crescimento de `meter_readings` é tratado como armazenamento/performance, não conformidade.

> **Janela do export × retenção do `audit_logs`:** a exportação do titular traz os últimos 12 meses do log de auditoria (até 5.000 registros) e as sessões a partir dos 2.000 tokens mais recentes por canal, com nota no documento, enquanto o `audit_logs` é retido por 730 dias. Aceito sob a ADR-0014. **Revisitar antes de abrir cadastro real:** a janela deve alcançar a retenção ou a diferença precisa de base legal escrita.

- [ ] Coletar só o necessário; documentar quais dados e por quê.
- [ ] **Prazo de retenção definido**; eliminação após cumprida a finalidade.

## Registro de operações e RIPD (Art. 37, 38)

- [x] **ROPA** (registro das atividades de tratamento) — `.agents/docs/ROPA.md`, mantido vivo a cada mudança de schema.
- [x] **RIPD/DPIA** quando o tratamento for de alto risco, quando envolver dado sensível em escala ou quando o produto cair no ECA Digital — `.agents/docs/RIPD.md` (medição contínua). Riscos residuais reavaliados pela ADR-0014 (ver documento).

## Operadores / DPA (Art. 39)

> **DPA e SCC dos 3 operadores atuais: deferido, permanentemente — ver ADR-0014.** Não é lacuna a fechar; é risco assumido de forma consciente enquanto os ambientes forem só demonstração.

- [ ] **Contrato de tratamento (DPA)** com **cada operador do inventário** (seção do topo), incluindo provedor de LLM quando houver IA no produto. **Estado atual (ADR-0010 + ADR-0012; ADR-0014, 2026-08-23): dois ambientes, três operadores, nenhum DPA assinado — e nenhum será, enquanto a ADR-0014 vigorar.** A **produção** (VPS, São Paulo) tem **um** operador, o provedor de infraestrutura que aluga a máquina (armazenar por conta do controlador é tratamento, Art. 5º, X e VII), que **processa integralmente no Brasil**: sem transferência internacional, sem SCC a celebrar. O **staging** (Render + Neon, EUA) tem dois operadores, sem DPA e com transferência internacional descoberta. Risco assumido: nenhum ambiente tem ou terá titular real (cadastro fechado por padrão, contas sintéticas), e a exposição se limita a registro de acesso de visitante. Inventário vivo na tabela de operadores de `.agents/docs/ROPA.md`. Nenhum provedor SMTP contratado.
- [ ] **Ao adotar qualquer operador novo** (SMTP, APM, agregador de log, banco gerenciado, CDN): assinar DPA **antes** do primeiro byte de dado pessoal, acrescentar a linha no ROPA e reavaliar a transferência internacional. Requisitos técnicos mínimos a exigir em contrato: `.agents/docs/AUDITORIA_SEGURANCA.md` § 7.1. **Continua valendo** sob a ADR-0014: ela deferiu só a regularização dos 3 operadores já existentes.

## Notificação de incidente (Art. 48 + Res. 15/2024)

- [ ] Comunicar **ANPD e titulares afetados em até 3 dias úteis** do conhecimento de que o incidente afetou dados pessoais (**em dobro** no pequeno porte) — quando houver risco/dano relevante.
- [ ] Manter **registro de incidentes por 5 anos** (mesmo os não comunicados, com a justificativa de não comunicar).
- [ ] **Plano de resposta a incidentes** pronto — conecta com A09 (logging/alerting) e A10 (error handling) em `05`.

## Transferência internacional (Art. 33-36 + Res. 19/2024) — crítico quando há operador fora do Brasil

> **SCC do staging: deferido, permanentemente — ver ADR-0014.** A exposição é risco aceito de forma consciente e definitiva enquanto o staging existir com esse papel.

- [ ] **Estado atual (ADR-0010 + ADR-0012; ADR-0014): aplica-se só ao staging, de forma limitada e sem SCC — a produção não tem transferência internacional.** A **produção** (VPS, São Paulo) roda inteira no Brasil. No **staging** (Render + Neon, EUA), o único dado pessoal que sai do país são os **registros de acesso de visitantes** (IP, data/hora, rota). **Se o projeto abrir cadastro real** um dia (não planejado), isso exige uma nova `auditoria-conformidade` completa antes de `REGISTRATION_ENABLED=true` em qualquer ambiente (ADR-0014).
- [ ] Operador do inventário hospedado fora do Brasil = transferência internacional de dados. Na maioria das stacks de referência isso significa **EUA**.
- [ ] **União Europeia: adequada** (Res. CD/ANPD 32/2026, em vigor desde jan/2026, com decisão recíproca da Comissão Europeia) — transferência para a UE dispensa cláusulas adicionais.
- [ ] **EUA e demais países sem decisão de adequação:** incorporar as **Cláusulas-Padrão Contratuais (SCCs) da ANPD** nos contratos com cada operador (período de graça encerrado em ago/2025).
- [ ] Preferir, quando possível, **região de hospedagem no Brasil ou na UE** para reduzir exposição.

## Marco Civil da Internet (Lei 12.965/2014)

- [ ] Guarda de **registros de acesso a aplicações por 6 meses** (Art. 15) — equilibrar com a minimização da LGPD (não logar PII desnecessária). **Não implementada, por decisão registrada na [ADR-0018](../docs/adr/0018-guarda-registro-acesso-marco-civil-nao-implementada.md)**, que vale enquanto a ADR-0014 vigorar. `audit_logs` (730 dias) cobre eventos de autenticação/CRUD, **não** o conjunto de registros de acesso à aplicação.

### Conteúdo gerado por terceiros — art. 19 conforme o STF (2025)

> Só se aplica se o produto **hospeda conteúdo publicado por usuários** (posts, comentários, avaliações, anúncios, mensagens públicas). O STF declarou o art. 19 parcialmente inconstitucional (jun/2025); com o julgamento dos embargos (jun/2026), o prazo de adequação de 60 dias já correu — as regras estão valendo.

- [ ] **Sistema de notificação** extrajudicial acessível, com **devido processo** (o autor é avisado e pode contestar).
- [ ] **Remoção após notificação** nas hipóteses em que a ordem judicial deixou de ser exigida, e remoção de **réplicas** de conteúdo já reconhecido como ilícito por decisão judicial.
- [ ] **Dever de cuidado** contra circulação massiva de conteúdo ilícito grave — o provedor se exime se comprovar que agiu com diligência e em tempo razoável. Guarde a trilha das ações de moderação.
- [ ] **Relatório anual de transparência** sobre notificações extrajudiciais, anúncios e impulsionamentos.

## Cookies / Analytics

- [ ] Banner/consentimento para cookies não essenciais; ferramenta de analytics/session replay do inventário com base legal ou consentimento conforme o caso.

## Radar regulatório (ainda não é obrigação — verificado em 2026-11)

> Registro do que está a caminho, para não ser surpreendido. **Nada aqui é requisito até ser publicado.** Revise a cada atualização do kit.

- **ANPD — regulamentos em elaboração** (agenda regulatória 2025–2026): direitos dos titulares (arts. 9, 18, 19 e 20); medidas de segurança técnicas e administrativas com padrões mínimos (art. 46); tratamento de alto risco; inteligência artificial; RIPD; revisão da dosimetria e da fiscalização. Quando publicados, os itens correspondentes deste arquivo e do `11` precisam ser revistos.
- **PL 2338/2023 — marco legal da IA:** aprovado no Senado (dez/2024), em comissão especial na Câmara, sem votação até nov/2026. Afetará produtos que usam IA (classificação de risco, transparência, decisão automatizada).
- **PL 4.752/2025 — marco legal da cibersegurança:** em comissão no Senado; prevê autoridade nacional e obrigações de resiliência e resposta a incidentes.
- **Cyber Resilience Act (UE) — só se houver produto no mercado europeu:** a obrigação de reportar vulnerabilidade explorada e incidente grave vale desde 11/09/2026 para fabricantes de *produtos com elementos digitais*. SaaS puro em geral fica fora; app instalável ou componente necessário a um produto distribuído na UE pode entrar.

## Definition of Done — Conformidade

- **Inventário de operadores** derivado do `04` e atualizado.
- Toda operação de tratamento tem **base legal documentada** (no ROPA — a atribuição formal/jurídica é deferida pela ADR-0014).
- **Canal de direitos do titular** disponível; aviso de privacidade publicado.
- **DPAs** assinados com os operadores; **transferência internacional** coberta por adequação (UE) ou SCCs (demais) — deferido pela ADR-0014 enquanto os ambientes forem de demonstração.
- **Plano de resposta a incidentes** com prazo de 3 dias úteis e registro de 5 anos.
- **Teste de aplicabilidade do ECA Digital** registrado em ADR; se aplicável, checklist da seção atendido e refletido no `02`.
- Se o produto hospeda conteúdo de usuário: notificação, devido processo e relatório de transparência implementados.
