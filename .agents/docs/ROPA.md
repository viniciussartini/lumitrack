# ROPA: Registro das Operações de Tratamento de Dados Pessoais

> Produzido como remediação da issue #156 (épico #154, Fase 11 do
> `.agents/docs/roadmap.md`), a partir do achado ALTO do
> `.agents/docs/2026-08-05-conformidade-audit.md` (LGPD Art. 37). Forma
> simplificada: o regime de agente de pequeno porte (Res. CD/ANPD 2/2022)
> dispensa o encarregado, mas não o registro.
>
> Este registro não é parecer jurídico. A coluna "Base legal" reflete o que
> `frontend/src/legal/privacy-policy.md` já declara hoje; a atribuição
> granular de base legal por operação, com revisão jurídica formal, é
> trabalho **deferido pela [ADR-0014](adr/0014-ambientes-permanentemente-demonstracao.md)**
> e só se justifica havendo titular real. Este documento registra o estado
> real do código na data abaixo: se o schema mudar, este arquivo
> precisa ser atualizado no mesmo PR (ver "Manutenção", ao final).
>
> **Data de referência:** 2026-12-27, conferida com o código na branch `epic/665-pendencias-avulsas`. Redação original em 2026-08-06 (issue #156), revista em 2026-08-23 pela ADR-0014.

## Este repositório é permanentemente um ambiente de demonstração

Ver **[ADR-0014](adr/0014-ambientes-permanentemente-demonstracao.md)**: os
dois ambientes publicados do LumiTrack (produção VPS + staging Render/Neon)
nunca vão tratar dado real de titular, por decisão permanente. Como em
`.agents/docs/PROCEDIMENTO_DIREITOS_TITULAR.md`: não há operação real, e os
dados de demonstração (`backend/prisma/seed-demo/`) são 100% sintéticos:
CPF/CNPJ gerados matematicamente válidos mas nunca emitidos de verdade
(ver `backend/prisma/seed-demo/identities.ts`), e-mails em domínio `.dev`
inexistente.

Há três operadores (VPS, Render e Neon, na tabela abaixo). Nenhum tem DPA
assinado, e o staging tem transferência internacional sem SCC. A ADR-0014
assume esse risco de forma permanente. Quem fizer fork deste repositório
para operar com titular real herda a obrigação de resolvê-lo.

## Operações de tratamento

Uma linha por operação identificável no schema (`backend/prisma/schema.prisma`).

### 1. Cadastro, autenticação e sessão

| Campo | Conteúdo |
|---|---|
| Tabelas | `users`, `auth_tokens`, `refresh_tokens` |
| Finalidade | Criar e gerenciar a conta; autenticar (login/logout) e manter sessão segura, com revogação a qualquer momento. |
| Titulares | Usuários da plataforma (pessoa física e jurídica). |
| Categorias de dados | Identificação (nome/sobrenome ou razão social/nome fantasia, e-mail); documento (CPF/CNPJ, cifrado AES-256-GCM com IV aleatório, `shared/crypto/encryption.ts`; blind index HMAC-SHA256 determinístico para busca/unicidade sem descriptografar, `shared/crypto/blindIndex.ts`); senha (hash bcrypt, nunca retornada pela API); papel (`role`, USER/ADMIN); consentimento (`consentedAt`/`consentVersion`); tokens de sessão (`auth_tokens` valor opaco, `refresh_tokens` hash SHA-256, nunca o valor puro); dispositivo e origem da sessão (ADR-0025): em `refresh_tokens` (web) e `auth_tokens` (mobile), um rótulo reduzido de navegador e sistema (`Chrome · Windows`) e o IP mascarado (`189.45.xx.xx`, IPv6 só pelo prefixo), mais o `sessionId` que liga os tokens da mesma sessão. O user-agent e o IP brutos não são gravados por esta funcionalidade (continuam, completos, só no `audit_logs` do item 5). |
| Base legal (Art. 7º) | Consentimento (I, aceite de Política/Termos) + execução de contrato (V, prestação do serviço). Dispositivo e origem da sessão: legítimo interesse (IX) na segurança da conta, para permitir que o titular reconheça e encerre sessões que não são dele (Art. 6º, VII); formalização jurídica deferida pela ADR-0014. |
| Retenção | Conta ativa: indefinida, enquanto o titular não a excluir. `auth_tokens`/`refresh_tokens` expirados ou revogados: purgados após `DATA_RETENTION_AUTH_TOKEN_DAYS`/`DATA_RETENTION_REFRESH_TOKEN_DAYS` (default 30 dias, `RetentionService`); o dispositivo e a origem seguem o mesmo ciclo do token, sem retenção própria, e o token substituído na rotação do refresh os perde na hora (só o vigente os guarda). Entram na exportação do titular (`GET /api/users/me/data-export`, seção "Sessões"). Exclusão da conta: `User` removido com `onDelete: Cascade` nas tabelas ligadas ao usuário, entre elas propriedades, sessões, pedidos de redefinição de senha e de troca de e-mail, alertas, metas, contratos e relatórios. A trilha de auditoria fica, sem o vínculo (item 5), e as cópias de segurança guardam o dado até expirarem (item 10). |
| Operadores | **Produção (VPS):** nenhum, com autenticação 100% interna, banco na mesma máquina do controlador (ADR-0008). **Staging (Render/Neon, EUA):** os dois. A tabela `users` vive fisicamente no Neon enquanto o staging existir (ver Tabela de operadores). Sem titular real hoje (cadastro fechado, contas sintéticas), mas a infraestrutura já é operador, independentemente do conteúdo atual. |
| Transferência internacional | **Produção:** nenhuma (ADR-0008/0012). **Staging:** o dado desta operação reside em infraestrutura americana enquanto o staging existir, sem titular real por trás hoje; risco aceito permanentemente pela ADR-0014 caso isso mude (não planejado). |
| Medidas de segurança | bcrypt (senha); AES-256-GCM + blind index (CPF/CNPJ); hash SHA-256 (refresh token); revogação em cascata de sessões no reset de senha (#152); rate limiting em login; MFA opcional (item 7). |

### 2. Gestão de propriedades e endereço

| Campo | Conteúdo |
|---|---|
| Tabelas | `properties` (`areas`/`devices` não têm campo de PII estruturado, só nome/descrição livres definidos pelo usuário). |
| Finalidade | Vincular o consumo de energia ao imóvel monitorado; base para cálculo de tarifa (classe de faturamento Grupo B, ou grupo/subgrupo/modalidade/demanda contratada do Grupo A; distribuidora). |
| Titulares | Usuários donos da propriedade. |
| Categorias de dados | Endereço, cidade, estado, CEP (campos opcionais, cifrados em repouso, ver "Medidas de segurança"); grupo/subgrupo/modalidade tarifária e demanda contratada (kW), classe de faturamento e modalidade do Grupo B (Convencional/Branca) e o booleano de desconto de faturamento (`receivesBillingDiscount`: recebe baixa renda ou outro desconto, sem taxonomia de subclasse). São enquadramento comercial e socioeconômico da unidade consumidora, não dado sensível do Art. 5º II, mas ainda dado pessoal comum por estar vinculado ao titular via a mesma linha. |
| Base legal (Art. 7º) | Execução de contrato (V). |
| Retenção | Enquanto a conta e a propriedade existirem. A exclusão remove em cascata (`onDelete: Cascade`). Não há expurgo por prazo para propriedade, área e dispositivo. |
| Operadores | **Produção:** nenhum. **Staging:** Render + Neon (ver item 1 e Tabela de operadores), pela mesma lógica de infraestrutura, não de conteúdo (sem titular real hoje). |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1; risco aceito permanentemente pela ADR-0014. |
| Medidas de segurança | Controle de acesso por posse (ownership) em toda rota. `address`/`city`/`state`/`zipCode` cifrados em repouso com AES-256-GCM e chave própria (`ADDRESS_ENCRYPTION_KEY`, `shared/crypto/addressEncryption.ts`), segregada da chave de CPF/CNPJ, mesmo padrão de compartimentalização de risco. Sem blind index (endereço não tem constraint de unicidade nem é usado como filtro de busca; adicionar um seria complexidade sem benefício). |

### 3. Medição e consumo

| Campo | Conteúdo |
|---|---|
| Tabelas | `meters`, `meter_readings`, `meter_demand_rollups` |
| Finalidade | Monitorar consumo de energia em tempo real e histórico; base de relatórios, simulações, alertas e, para o Grupo A, do cálculo de demanda medida usado na tarifação binômia. |
| Titulares | Usuários (via cadeia `meter` → alvo → `property` → `user`). |
| Categorias de dados | Leituras por minuto (kWh, tensão, corrente, potência e fator de potência, com grandezas por fase quando o medidor as informa); configuração de conexão do medidor (protocolo, host, porta, tópico, endereço e, no MQTT, usuário e senha em `Meter.extra`); para propriedade do Grupo A, `meter_demand_rollups` guarda a maior potência média em janela de 15 minutos por mês e posto tarifário. Esse pico mensal revela mais da rotina que o kWh somado. |
| Base legal (Art. 7º) | Execução de contrato (V), que é o núcleo do serviço. |
| Retenção | `meter_readings`: apagadas 365 dias depois do minuto medido (`DATA_RETENTION_METER_READING_DAYS`, `RetentionService`). `meter_demand_rollups`: sem prazo próprio, com uma linha por medidor, mês e posto. Medidor e agregados de demanda saem na exclusão do alvo ou da conta. |
| Operadores | **Produção:** nenhum externo direto: o dado fica no próprio banco na VPS; a rede IoT do titular não é operador de dados pessoais do LumiTrack. **Staging:** Render + Neon (ver item 1). |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1; risco aceito permanentemente pela ADR-0014. |
| Medidas de segurança | Acesso por posse. A senha MQTT é cifrada antes de gravar (AES-256-GCM, chave própria `METER_CREDENTIAL_ENCRYPTION_KEY`) e a API devolve só `passwordSet`; o nome de usuário MQTT fica sem cifra. O risco central é a cadeia `MeterReading → Meter → alvo → Property → User`, que liga uma leitura por minuto a um CPF e a um endereço e permite inferir presença e rotina (avaliado no `RIPD.md`). |

### 4. Alertas de potência e de demanda

| Campo | Conteúdo |
|---|---|
| Tabelas | `alerts`, `alert_trigger_events`, `demand_alerts` |
| Finalidade | Avisar o usuário quando o consumo sai da faixa configurada ou quando a demanda medida se aproxima da contratada (Grupo A). |
| Titulares | Usuários. |
| Categorias de dados | Configuração do alerta (nome, faixa de potência ou percentual da demanda contratada, medidor); histórico de disparo do alerta de faixa, com estatísticas de potência do episódio; no alerta de demanda, o último ciclo avisado. O vínculo com a pessoa é o `userId`. |
| Base legal (Art. 7º) | Execução de contrato (V). |
| Retenção | `alert_trigger_events`: apagados 365 dias depois de gravados (`DATA_RETENTION_ALERT_TRIGGER_EVENT_DAYS`, `RetentionService`). As configurações (`alerts`, `demand_alerts`) ficam até o titular excluí-las, ou o medidor ou a conta. |
| Operadores | **Produção:** nenhum. **Staging:** Render + Neon (ver item 1). |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1; risco aceito permanentemente pela ADR-0014. |
| Medidas de segurança | Acesso por posse; eventos entregues via SSE só ao dono do recurso. |

### 5. Trilha de auditoria

| Campo | Conteúdo |
|---|---|
| Tabela | `audit_logs` |
| Finalidade | Registrar eventos de segurança (login, logout, acesso negado, CRUD de dados pessoais, habilitar/desabilitar MFA, export) para investigação de incidente (Art. 48) e responsabilização (Art. 6º, X). A renovação de sessão não é registrada (ADR-0031); o reuso de refresh token e o uso de token revogado são. |
| Titulares | Usuários; tentativas de login não autenticadas (correlacionadas por blind index do e-mail tentado, issue #149, nunca o e-mail em claro). |
| Categorias de dados | Ação, resultado, tipo/id do recurso afetado, IP, user-agent, `metadata` (só nomes de campo alterados, nunca os valores; issue #149). `userId` nullable com `onDelete: SetNull`: o registro sobrevive à exclusão da conta, de propósito. |
| Base legal (Art. 7º) | Cumprimento de obrigação legal e legítimo interesse em segurança (II e IX). |
| Retenção | 730 dias (`DATA_RETENTION_AUDIT_LOG_DAYS`, `RetentionService`). O `audit_logs` não é a guarda de registros de acesso do Marco Civil (Lei 12.965/2014, Art. 15): a [ADR-0018](adr/0018-guarda-registro-acesso-marco-civil-nao-implementada.md) decidiu não implementá-la enquanto a ADR-0014 vigorar. |
| Operadores | **Produção (VPS):** nenhum. O log de auditoria fica no próprio PostgreSQL, na mesma máquina. **Staging (Render/Neon, EUA):** os dois, e o caso é concreto. `POST /api/auth/demo-login` bem-sucedido grava `audit_logs` com `ipAddress`/`userAgent` reais do visitante (`shared/audit/requestContext.ts` → `req.ip`, com `trust proxy` ativo), persistido no Neon por 730 dias. Este é o ponto verificado onde dado pessoal de pessoa real (não sintético) atravessa a fronteira, achado do laudo de conformidade de 2026-08-22. Se um agregador de log ou APM externo for adotado (Sentry, Datadog etc., ver `07-decisoes-em-aberto.md`), ele se torna operador novo e deve ser adicionado à tabela de operadores abaixo antes do go-live. |
| Transferência internacional | **Produção:** nenhuma. **Staging:** sim, e com dado pessoal real, não sintético. O IP de qualquer visitante que usa o login de demonstração é gravado no Neon (EUA) por 730 dias, sem SCC. Risco assumido permanentemente pela ADR-0014 (nos itens 1 a 4 e 6 a 7 a exposição depende de haver titular cadastrado; aqui ela já existe, com o visitante). |
| Medidas de segurança | Redação de PII no log estruturado de aplicação (`pino` `redact`, issue #149). O log de auditoria em si vive só na tabela `audit_logs`, nunca espelhado por inteiro no log de aplicação. No log de requisição, o IP sai mascarado, sem os cabeçalhos que o repetem, e a URL sai sem a query string. |

### 6. Recuperação de senha e troca de e-mail

| Campo | Conteúdo |
|---|---|
| Tabelas | `password_resets`, `email_changes` e o operador SMTP |
| Finalidade | Permitir que o titular redefina a senha esquecida e troque o e-mail da conta. |
| Titulares | Usuários. |
| Categorias de dados | E-mail atual e, na troca, o e-mail novo, ambos enviados ao operador SMTP (a confirmação vai para o novo e o aviso, para o antigo); `email_changes` guarda o e-mail novo em texto. Os tokens ficam em hash SHA-256; o valor puro só trafega no corpo do e-mail. |
| Base legal (Art. 7º) | Execução de contrato (V). |
| Retenção | Pedido usado ou expirado: apagado 30 dias depois (`DATA_RETENTION_PASSWORD_RESET_DAYS` e `DATA_RETENTION_EMAIL_CHANGE_DAYS`, `RetentionService`). A mensagem enviada segue a retenção do provedor SMTP (ver a tabela de operadores). |
| Operadores | SMTP (ver tabela de operadores abaixo). Único operador já codificado no projeto (`backend/src/shared/email/`), mas sem provedor de produção selecionado (`backend/.env.example` usa `smtp.example.com`/`changeme` como placeholder). |
| Transferência internacional | Nenhuma. Nenhum provedor SMTP está contratado (ADR-0008): com o cadastro público fechado e as contas de demonstração em domínio inexistente, nenhum e-mail é entregue a pessoa real. Contratar um provedor reabriria esta linha (DPA + SCC se fora do Brasil/UE), o que não está planejado (ADR-0014). |
| Medidas de segurança | Token em hash; as sessões são revogadas na redefinição de senha e na confirmação da troca de e-mail. O envio exige TLS (`backend/src/shared/email/transport.ts`): sem STARTTLS, ou conexão TLS direta, a mensagem não sai. |

### 7. MFA (autenticação multifator)

| Campo | Conteúdo |
|---|---|
| Tabelas | `mfa_backup_codes`, `users.mfaSecret` |
| Finalidade | Segundo fator de autenticação, opcional (opt-in do titular). |
| Titulares | Usuários que habilitam o MFA. |
| Categorias de dados | Segredo TOTP (cifrado AES-256-GCM, chave própria em `shared/crypto/mfaEncryption.ts`, nunca em texto claro); códigos de backup (hash bcrypt, uso único). |
| Base legal (Art. 7º) | Consentimento (I), por ser uma funcionalidade opt-in. |
| Retenção | Apagado ao desabilitar o MFA ou excluir a conta. Código de backup já usado é apagado 30 dias depois do uso (`DATA_RETENTION_MFA_BACKUP_CODE_DAYS`). O código não usado fica enquanto o fator estiver ativo. |
| Operadores | **Produção:** nenhum. **Staging:** Render + Neon (ver item 1). |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1; risco aceito permanentemente pela ADR-0014. |
| Medidas de segurança | Step-up (senha + código do fator vigente) exigido tanto para desabilitar quanto para reinscrever o MFA (issue #153); purga do lote de backup codes anterior a cada nova inscrição (issue #153); segredo nunca retornado pela API após o setup inicial. |

### 8. Relatórios emitidos

| Campo | Conteúdo |
|---|---|
| Tabelas | `reports`, `report_schedules` |
| Finalidade | Entregar ao usuário um arquivo (PDF ou CSV) com o consumo de um alvo seu, num período, e mantê-lo disponível para novo download; e, nas configurações de envio automático (`report_schedules`), preparar o envio periódico desse relatório por e-mail. |
| Titulares | Usuários; **destinatários indicados pelo usuário** (terceiros, e-mails em `report_schedules.recipients`), que nunca contrataram o serviço. |
| Categorias de dados | Metadados (alvo, tipo, formato, período, origem manual ou agendada, nome do arquivo, tamanho, data de emissão) e o conteúdo do arquivo em si, guardado como bytes no banco (ADR-0023): nome da propriedade/área/dispositivo, distribuidora, enquadramento tarifário, consumo diário e por ambiente/dispositivo e, no mensal, custo e variação. Os relatórios de alertas (episódios de disparo com nome e faixa do alerta e potências), de qualidade de energia (tensão, corrente, fator de potência e THD por fase, desequilíbrio e frequência, agregados) e de demanda (contratada e medida por posto) trazem o mesmo nível de detalhe das leituras de origem, agregado. O endereço da propriedade não entra no arquivo (minimização). O conteúdo é derivado de `meter_readings` (item 3), com a mesma sensibilidade de rotina de uso, agregada por dia. `report_schedules` guarda a configuração (alvo, tipo, formato, frequência, dia) e a lista de e-mails de destinatários, que podem ser de terceiros: dado pessoal de quem nunca contratou o serviço, informado pelo titular, em texto simples como `User.email` (até 10 por configuração, 20 configurações por usuário). |
| Base legal (Art. 7º) | **Usuários:** execução de contrato (V). **Destinatários de terceiros:** legítimo interesse (IX) do titular que programa o envio e do controlador em entregar a funcionalidade. Balanceamento: *finalidade*, enviar ao síndico, contador ou gestor, a pedido do titular, um relatório que ele mesmo gerou; *necessidade*, só o e-mail é guardado, o relatório não tem o endereço da propriedade, e o endereço não é usado para nenhuma outra finalidade nem repassado; *expectativa*, o destinatário foi indicado por quem o conhece e o conteúdo é do relacionamento entre os dois; *salvaguardas*, cópia oculta, teto de 10 destinatários por configuração, posse conferida a cada execução, endereço fora de log. Lacuna assumida: o destinatário ainda não tem como pedir para sair da lista (Art. 18 §2º); está registrada em `07-decisoes-em-aberto.md` como pré-requisito para contratar SMTP ou abrir cadastro real. Esta é a escolha de base legal do projeto, a confirmar na auditoria de conformidade que a ADR-0014 exige antes de titular real. |
| Retenção | `DATA_RETENTION_REPORT_DAYS` (default 365 dias, `RetentionService`), o mesmo prazo de `meter_readings`, porque o relatório é derivado das leituras e não deve sobreviver à fonte. O usuário pode excluir um relatório a qualquer momento (remove também o arquivo). Exclusão da conta: `onDelete: Cascade` nas duas tabelas. `report_schedules` vive enquanto a conta existir; o titular edita e exclui cada configuração (e os destinatários com ela) a qualquer momento. |
| Operadores | **Produção:** nenhum. **Staging:** Render + Neon (ver item 1). O envio automático já está codificado (`ReportScheduleRunner`, ADR-0024): o relatório sai como anexo por SMTP para os destinatários indicados pelo usuário, em cópia oculta (um não vê o endereço do outro). Isso faz do provedor SMTP um operador (ver a tabela de operadores) e dos destinatários terceiros que recebem dado pessoal do titular. O ato de indicá-los é do titular, fora do nosso controle de exclusão depois da entrega. Nenhum provedor SMTP está contratado e contas de demonstração não criam configurações (só leitura), então nenhum e-mail real é entregue nos ambientes publicados (ADR-0014); abrir cadastro real ou contratar SMTP exige a auditoria de conformidade completa e a atualização desta linha e do aviso de privacidade. |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1; risco aceito permanentemente pela ADR-0014. |
| Medidas de segurança | Emissão, download e exclusão restritos ao dono (relatório alheio é indistinguível de inexistente); emissão auditada (`REPORT_GENERATE`, também a agendada, com origem e nº de destinatários) sem o conteúdo; o envio agendado confere a posse do alvo a cada execução e pausa a configuração se o alvo sumiu; endereços de destinatários nunca vão para log (só ids e contagens); teto de 5 MB por anexo, 10 destinatários por configuração, 20 configurações por usuário (checado sob trava, sem corrida), 100 relatórios manuais guardados (na conta de demonstração, só os 10 mais recentes, e ela não exclui) por usuário e 4 tentativas por execução; nome do arquivo gerado no servidor; CSV com neutralização de injeção de fórmula. O export do titular (Art. 18) lista os metadados dos relatórios, sem os arquivos, e as configurações de envio com os destinatários. |

### 9. Metas de consumo e contratos do mercado livre

| Campo | Conteúdo |
|---|---|
| Tabelas | `goals`, `acl_contracts` |
| Finalidade | Acompanhar a meta anual de consumo de uma propriedade e calcular o custo de quem contrata energia no mercado livre. |
| Titulares | Usuários donos da propriedade. |
| Categorias de dados | Meta (ano, unidade, valores por mês, percentual de aviso); contrato (nome da comercializadora, submercado, fonte, preço por MWh, volume e vigência). São dados comerciais ligados ao titular pelo `userId` e pela propriedade. |
| Base legal (Art. 7º) | Execução de contrato (V). |
| Retenção | Até o titular excluir o registro, a propriedade ou a conta. Sem expurgo por prazo. |
| Operadores | **Produção:** nenhum. **Staging:** Render + Neon (ver item 1). |
| Transferência internacional | **Produção:** nenhuma. **Staging:** ver item 1. |
| Medidas de segurança | Acesso por posse. Entram na exportação do titular. |

### 10. Cópias de segurança do banco

| Campo | Conteúdo |
|---|---|
| Origem | Dump diário do banco de produção (`deploy/backup-postgres.sh`, agendado por `deploy/lumitrack-backup.timer`). |
| Finalidade | Restaurar o serviço depois de perda ou corrupção dos dados. |
| Titulares | Todos os das operações acima. |
| Categorias de dados | O banco inteiro. |
| Base legal (Art. 7º) | A mesma da operação de origem. O dever de proteger o dado contra perda é o do Art. 46. |
| Retenção | Cópias com mais de 14 dias são apagadas na execução seguinte. Dado excluído do banco continua nas cópias até lá. |
| Operadores | **Produção:** o provedor de infraestrutura, que hospeda as cópias na mesma máquina. |
| Transferência internacional | Nenhuma. |
| Medidas de segurança | Cifra assimétrica com `age` (a chave privada não fica no servidor); arquivos e pasta legíveis só pelo usuário de serviço. |

O script cobre a produção. A retenção de cópias do banco de staging segue o plano do provedor e não foi conferida neste registro.

### Tabelas sem dado pessoal (fora do escopo deste ROPA)

Verificadas e conscientemente excluídas: não guardam dado pessoal nem
vinculação a um titular específico: `energy_distributors` (catálogo público,
somente leitura), `pld_quotes` e `group_b_energy_rates` (catálogos de preço, sem
`userId`), `tariff_flag_config`/`tariff_flag_history` (configuração
tarifária global; `changedByUserId` em `tariff_flag_history` identifica um
administrador agindo, não um titular sendo tratado. É a mesma natureza de um
log de admin, não repetido aqui para não duplicar o item 5), `tariff_energy_rates`/
`tariff_demand_rates` (catálogo tarifário binômio do Grupo A, por
distribuidora × subgrupo × modalidade × posto, da mesma natureza de
`energy_distributors`: público, somente leitura, sem `userId` nem qualquer
vínculo a um titular). O histórico de bandeira, com o id do administrador, é
apagado depois de 730 dias (`DATA_RETENTION_TARIFF_FLAG_HISTORY_DAYS`).

## Tabela de operadores (Art. 39)

> Desde a Fase 13.7 (ADR-0012) o LumiTrack roda em dois ambientes, e a
> tabela cobre os dois. Eles diferem em quantos operadores há, onde
> processam e a que têm acesso:
>
> - **Produção** (VPS no Brasil): um único operador, o provedor de
>   infraestrutura, que processa integralmente no Brasil. Aplicação, banco
>   e simulador rodam na mesma máquina alugada, sob controle direto do
>   controlador; o provedor não tem acesso ao conteúdo da aplicação no curso
>   normal da operação, mas armazenar dado por conta do controlador é
>   tratamento (Art. 5º, X) e quem o faz é operador (Art. 5º, VII). O
>   papel existe independentemente do nível de acesso. É o mesmo agente
>   externo que a ADR-0012 reconhece na sua análise de conformidade.
> - **Staging/validação** (Render + Neon, EUA): dois operadores, ambos fora
>   do país, com a exposição residual registrada na ADR-0010.
>
> Pela ADR-0014 (2026-08-23), nenhum dos três operadores abaixo terá DPA
> assinado, e o staging não terá SCC celebrada, enquanto os dois ambientes
> permanecerem demonstração. Migrar de hospedagem não esvazia a tabela (na
> Fase 13.7 a produção ganhou um operador nacional), e não há regularização
> contratual prevista.

| Operador | Serviço | Ambiente | Dado tratado | País de processamento | DPA assinado | SCC (se fora BR/UE) | Data |
|---|---|---|---|---|---|---|---|
| Provedor de infraestrutura (VPS) | Servidor dedicado que hospeda toda a produção (aplicação, banco e simulador na mesma máquina) | **Produção** | Todo o dado da aplicação, em repouso no disco da máquina alugada, sem acesso lógico do provedor no curso normal da operação | **Brasil** | Não | n/a (processamento nacional) | 2026-08-23 |
| Render | Hospedagem da aplicação (API + interface estática) | Staging/validação | Registros de acesso (IP, data/hora, rota) | Estados Unidos | Não | **Não** | 2026-08-09 |
| Neon | PostgreSQL gerenciado | Staging/validação | Dados sintéticos das contas de demonstração **+ registro de acesso real de visitante**: `audit_logs.ipAddress`/`userAgent` de todo `POST /api/auth/demo-login` (ver item 5), reais e não sintéticos, retidos 730 dias | Estados Unidos | Não | **Não** | 2026-08-09 |

A tabela deixou de estar vazia em 2026-08-09 (ADR-0010), quando o
ambiente publicado passou a rodar em free tier fora do Brasil. A produção
(Fase 13.7, 2026-08-23) restaurou a conclusão de conformidade da ADR-0008 no
que ela tem de decisivo (nenhum dado sai do país), mas não a versão
absoluta de "zero operador": trocar um provedor estrangeiro por um nacional
elimina a transferência internacional, não o papel de operador. A diferença
importa numa fiscalização, e é a razão desta linha existir.

**Sobre o DPA da produção:** não celebrado, e não será celebrado enquanto a
ADR-0014 vigorar. Diferente do caso Render/Neon, aqui não há transferência
internacional a cobrir por SCC; a lacuna é apenas a formalização do Art. 39
com o provedor, cujo contrato padrão de hospedagem já rege a relação. Risco
assumido de forma permanente pela ADR-0014, listado no `09-conformidade-legal.md`.

**O que isso significa sobre o staging:**

- Não há DPA nem SCC celebrados com Render e Neon. Isso é uma lacuna
  real, registrada como tal.
- A conta de usuário não contém dado pessoal de titular real: o cadastro
  público está fechado (`REGISTRATION_ENABLED=false`) em ambos os
  ambientes, e as duas contas existentes são sintéticas
  (`backend/prisma/seed-demo/`; CPF/CNPJ nunca emitidos, e-mails em domínio
  inexistente). Sem titular cadastrado, não há dado pessoal de conta.
- O Neon, porém, trata mais do que dado fictício. `audit_logs`, que reside
  fisicamente no Neon, grava `ipAddress`/`userAgent` reais de qualquer
  visitante que usa `POST /api/auth/demo-login` (item 5), retidos por 730
  dias. É dado pessoal de visitante guardado nos EUA sem SCC, além dos
  registros de acesso que o Render processa. O risco foi assumido pela
  ADR-0010, mantido pela ADR-0012 e tornado permanente pela ADR-0014, como
  condição para o staging existir.

**Única forma de esvaziar esta tabela por completo:** descontinuar o
staging (Render+Neon) e passar a validar mudanças por outro meio, sem
infraestrutura estrangeira, o que não está planejado. Enquanto o staging existir
com esse papel, esta tabela continua tendo as duas linhas de staging
(Render + Neon), mesmo que a linha de produção (VPS) já esteja limpa de
transferência internacional. Essa é uma escolha de infraestrutura,
independente da ADR-0014.

**Gate obrigatório ao adotar qualquer operador novo** (SMTP, APM, agregador
de log, banco gerenciado, CDN): DPA assinado antes do primeiro byte de
dado pessoal e, se o processamento ocorrer fora do Brasil ou da UE, SCCs
da ANPD incorporadas ao contrato. Os requisitos técnicos mínimos a exigir
contratualmente já estão detalhados em
`.agents/docs/AUDITORIA_SEGURANCA.md` § 7.1 (TLS obrigatório, retenção
mínima de logs, localização de processamento, notificação de incidente em
até 72h, cláusula de revogação, documentação de subcontratados,
certificação de segurança). Usar aquela seção como anexo técnico do
contrato. Após a assinatura, arquivar a cópia fora do repositório git e
acrescentar a linha nesta tabela.

**Se um provedor SMTP vier a ser contratado** (não planejado, ver ADR-0014):
DPA assinado e, se o processamento ocorrer fora do Brasil ou da UE, SCCs da
ANPD incorporadas ao contrato, antes do primeiro byte de dado pessoal
trafegar. Os requisitos
técnicos mínimos a exigir contratualmente do operador SMTP já estão
detalhados em `.agents/docs/AUDITORIA_SEGURANCA.md` § 7.1 (TLS obrigatório,
retenção mínima de logs, localização de processamento, notificação de
incidente em até 72h, cláusula de revogação, documentação de
subcontratados, certificação de segurança). Usar aquela seção como anexo
técnico do contrato quando um provedor for escolhido. Após a assinatura,
arquivar a cópia fora do repositório git e atualizar a linha correspondente
nesta tabela (nunca deixar o "S/N" desatualizado).

## Decisões já tomadas que constam neste registro

- **Dados de demonstração são sintéticos.** `backend/prisma/seed-demo/`
  gera CPF/CNPJ matematicamente válidos mas nunca emitidos
  (`identities.ts`) e e-mails em domínio `.dev` inexistente. Não há
  titular real por trás de nenhum registro de demonstração.
- **`attemptedEmail` em log de falha de login vira blind index** (issue
  #149): o e-mail tentado (que pode não pertencer a um titular cadastrado)
  nunca é logado em claro, só o HMAC determinístico, que permite
  correlacionar tentativas repetidas sem reter o dado em si.

## Transferência internacional e hospedagem: estado atual

Revisada em 2026-08-23 (ADR-0012, e novamente pela ADR-0014): dois
ambientes com conclusões diferentes, e a segunda agora é permanente.

A decisão original (ADR-0008, issue #158) hospedava tudo no Brasil e
podia afirmar que não havia transferência internacional por inexistência do
fato gerador. A demo pública foi para free tier fora do Brasil em
2026-08-09 (ADR-0010, Render + Neon), e a afirmação deixou de ser
verdadeira para o ambiente publicado então. A Fase 13.7 (ADR-0012,
2026-08-23) separou os dois papéis: a produção (VPS no Brasil,
`lumitrack.app.br`) retoma a conclusão da ADR-0008 na íntegra; o
staging/validação (Render + Neon, mesma infraestrutura de antes)
mantém a exposição da ADR-0010, agora de forma permanente.

### Produção (VPS no Brasil)

Não há transferência internacional. Aplicação, banco de dados e simulador
rodam na mesma máquina, sob controle direto do controlador, no Brasil.
As SCCs da ANPD (Res. CD/ANPD 19/2024) não se aplicam por inexistência do
fato gerador: nenhum dado sai do país.

Há um operador (Art. 39): o provedor de infraestrutura que aluga a
máquina, listado na tabela acima. Ele processa integralmente em território
nacional e não acessa o conteúdo da aplicação no curso normal da operação,
mas armazenamento é tratamento (Art. 5º, X) e o papel de operador existe
independentemente do nível de acesso. DPA não celebrado: risco assumido
permanentemente pela ADR-0014, sem exposição internacional associada.

### Staging/validação (Render + Neon)

O que efetivamente atravessa a fronteira:

- Registros de acesso de visitantes (IP, data/hora, rota): dado
  pessoal de pessoa real, tratado pelo Render nos Estados Unidos. Sem
  SCC celebrada. É a exposição real, e é o risco assumido pela ADR-0010,
  mantido conscientemente pela ADR-0012 e declarado permanente pela
  ADR-0014.
- Dados das contas de demonstração: sintéticos, sem titular. Não são
  dado pessoal e, portanto, sua ida ao exterior não configura transferência
  internacional de dado pessoal.

Não há provedor SMTP contratado em nenhum dos dois ambientes, então nenhum
e-mail é entregue a pessoa real.

Nos dois ambientes, este quadro depende de uma condição: o cadastro
público está fechado por padrão (`REGISTRATION_ENABLED=false`, inclusive
como default do código desde a ADR-0014), controle implementado desde a
Fase 13 do roadmap, confirmado em produção e staging. Pela ADR-0014, essa
condição é permanente: os dois ambientes nunca vão
tratar dado real de titular. Se o próprio projeto decidir um dia abrir
cadastro real em qualquer um dos dois (cenário não planejado), isso exige
uma nova `auditoria-conformidade` completa e a resolução de todos os
achados antes de `REGISTRATION_ENABLED=true`, não a retomada informal
do que ficou registrado aqui (ADR-0014, ponto 5). Quem fizer fork deste
repositório para operar com titular real herda essa análise integralmente a
partir do momento do fork.

Qualquer provedor estrangeiro adotado depois (APM, agregador de log, SMTP,
CDN, banco gerenciado) reabre esta seção para o ambiente em que for
adotado, e exige DPA + SCC antes do primeiro byte de dado pessoal. Essa
regra vale independentemente da ADR-0014, que trata dos 3 operadores já
existentes, não de operadores futuros.

## Manutenção deste documento

Este ROPA precisa refletir o schema real, não uma intenção. Regra
acrescentada à skill `nova-feature`
(`.claude/skills/nova-feature/SKILL.md`, Definition of Done): toda feature
que introduz uma tabela nova com dado pessoal, ou muda finalidade/retenção/
operador de uma operação já registrada aqui, atualiza este arquivo no mesmo
PR. Um ROPA desatualizado é pior do que a ausência dele, porque cria falsa
confiança numa eventual fiscalização.
