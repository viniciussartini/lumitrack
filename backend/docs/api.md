<!-- doc: fontes=backend/src/app.ts,backend/src/modules/**/*.routes.ts,backend/src/modules/**/*.schema.ts,backend/src/shared/pagination.ts verificado=2026-12-26 hash=d2d036ceeb54 -->

# API do backend

## Convenções

- Todas as rotas começam com `/api`, menos as duas de saúde. `GET /health` diz que a API está no ar. `GET /health/ingestion` responde 503 quando há medidor monitorado e a gravação de leituras parou (ver `INGESTION_STALE_AFTER_SECONDS` em [Configuração](configuracao.md)).
- Sucesso: `{ "status": "success", "data": ... }`. Erro: `{ "status": "error", "message": "...", "issues": ... }`.
- Listas paginadas aceitam `page` (a partir de 1) e `pageSize` (1 a 31, padrão 10) e devolvem `{ items, total, page, pageSize }`.
- Datas em ISO 8601.
- Os campos aceitos por cada rota estão no arquivo `*.schema.ts` do módulo, em [src/modules](../src/modules). Campo inválido devolve `422` com o motivo em `issues`.

## Autenticação

| Canal | Como autentica |
| --- | --- |
| Web | Cookies `HttpOnly` de sessão e de renovação. Requisições que alteram dados enviam o cabeçalho `x-csrf-token`, e a renovação envia `x-refresh-csrf-token` |
| Mobile | `Authorization: Bearer <token>`, sem renovação |

O canal é escolhido no login, pelo campo `channel` (`WEB` ou `MOBILE`).

Cada cabeçalho CSRF repete o valor do cookie correspondente, e o valor só serve para a sessão que o recebeu. Em produção os nomes dos cookies ganham o prefixo `__Host-` ou `__Secure-`.

Nas tabelas abaixo, toda rota exige sessão, salvo as marcadas como públicas. Cada usuário só alcança os próprios recursos, e pedir o de outra conta responde `404`, como se ele não existisse. As contas de demonstração recebem `403` ao alterar cadastro, medidores, alertas, contratos, metas, agendamentos, sessões e dados da conta, e ao excluir relatório; emitir relatório e simular são permitidos.

## Códigos de resposta

| Código | Quando |
| --- | --- |
| `200`, `201`, `204` | Sucesso, criado, sem conteúdo |
| `400` | Requisição malformada ou host não reconhecido |
| `401` | Sem sessão, sessão expirada ou revogada, ou CSRF de renovação inválido |
| `403` | Sem permissão, conta de demonstração ou CSRF inválido |
| `404` | Recurso não encontrado ou de outra conta |
| `409` | Duplicidade, como e-mail ou CPF já cadastrado |
| `422` | Dados inválidos |
| `429` | Limite de requisições |
| `500` | Erro interno. A mensagem é genérica; o detalhe fica no log |

A exclusão da conta, a troca de e-mail e a desativação do MFA pedem a senha de novo. Senha ou código errado responde `403`, e a sessão continua valendo. As três rotas dividem uma cota de 10 requisições por 15 minutos para cada usuário; acima disso, `429`.

O limite estrito vale para login (inclusive segundo fator e demonstração), recuperação e redefinição de senha, confirmação de e-mail e cadastro. Nessas rotas há um limite por IP e e-mail e outro só por IP. O restante usa o limite geral. A API recebe apenas JSON.

A senha definida no cadastro e na redefinição tem ao menos 15 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços, e no máximo 72 bytes. São recusadas, sem diferenciar maiúsculas, a senha que consta na lista de vazadas e a que é só uma palavra comum, ou o nome do serviço, cercada de números e símbolos. O login não aplica essas regras. A decisão está na [ADR-0041](../../.agents/docs/adr/0041-politica-de-senha.md).

## Autenticação: `/api/auth`

| Método e rota | Descrição |
| --- | --- |
| `POST /login` | Pública. `{ email, password, channel }`. Com verificação em duas etapas, devolve `{ mfaRequired: true, mfaToken }` |
| `POST /login/mfa` | `{ mfaToken, code }`, com código do autenticador ou de reserva. Cada código vale uma vez; 5 erros seguidos respondem 429 até o fim da espera (15 min, 1 h, 24 h) |
| `POST /demo-login` | Pública, se `DEMO_LOGIN_ENABLED`. `{ profile: "residential" \| "commercial", channel }` |
| `POST /refresh` | Renova a sessão web, pelo cookie de renovação. Reuso de token já trocado encerra todas as sessões; na conta demo, só a do token |
| `POST /forgot-password` | Pública. Responde igual exista ou não a conta |
| `POST /reset-password` | Pública. `{ token, newPassword }`. Encerra todas as sessões |
| `POST /confirm-email-change` | Pública. `{ token }`. Encerra todas as sessões |
| `GET /me` | Usuário atual |
| `POST /logout` | Encerra a sessão atual |
| `POST /mfa/setup` | Gera o segredo e o QR code |
| `POST /mfa/verify-setup` | `{ secret, code }`. Ativa a verificação em duas etapas |
| `POST /mfa/disable` | `{ password, code }` |

## Usuários e sessões

| Método e rota | Descrição |
| --- | --- |
| `POST /api/users` | Pública, se `REGISTRATION_ENABLED`. Pessoa física (`INDIVIDUAL`) ou jurídica (`COMPANY`), com aceite dos termos |
| `GET`, `PUT`, `DELETE /api/users/:id` | Só a própria conta. Excluir leva `{ password, code }` no corpo (`code` só com MFA ativo). Trocar o e-mail exige a senha atual e confirmação por link |
| `GET /api/users/me/data-export?format=json\|pdf` | Exporta os dados pessoais |
| `GET /api/sessions` | Sessões ativas, com navegador, sistema e IP mascarado |
| `DELETE /api/sessions/:id` | Encerra uma sessão |
| `POST /api/sessions/revoke-others` | Encerra todas menos a atual |

## Cadastro do consumidor

| Método e rota | Descrição |
| --- | --- |
| `POST`, `GET /api/properties` | Cria e lista propriedades |
| `GET /api/properties/tree` | Propriedade, área e aparelho numa resposta só |
| `GET`, `PUT`, `DELETE /api/properties/:id` | Uma propriedade |
| `POST`, `GET /api/properties/:propertyId/areas` | Áreas |
| `GET`, `PUT`, `DELETE /api/properties/:propertyId/areas/:areaId` | Uma área |
| `POST`, `GET /api/properties/:propertyId/areas/:areaId/devices` | Aparelhos |
| `GET`, `PUT`, `DELETE /api/properties/:propertyId/areas/:areaId/devices/:id` | Um aparelho |
| `GET /api/distributors`, `GET /api/distributors/:id` | Catálogo de distribuidoras, só leitura |

## Medidores e leituras

Um medidor pertence a uma propriedade, área ou aparelho (`targetType` e o identificador). Protocolos: `MQTT`, `MODBUS_TCP`, `MODBUS_RTU`, `ETHERNET_IP`, `PROFIBUS`, `PROFINET`, `RS232` e `RS485`. O `PROFIBUS` é aceito no cadastro, mas não conecta.

| Método e rota | Descrição |
| --- | --- |
| `POST`, `GET /api/meters` | Cria e lista. Criar já abre a conexão |
| `GET /api/meters/by-target?targetType=&targetId=` | Medidor de um alvo |
| `GET`, `PUT`, `DELETE /api/meters/:id` | Um medidor. A senha nunca volta, só `passwordSet` |
| `GET /api/meter-readings?targetType=&targetId=&granularity=&from=&to=` | Série recente, por `minute` ou `hour` |
| `GET /api/meter-readings/series` | Mínimo, média e máximo de uma grandeza, por `window=hora` ou `dia` |
| `GET /api/meter-readings/compare-periods` | Compara os períodos A (`fromA`, `toA`) e B (`fromB`, `toB`), de até 92 dias |

Grandezas aceitas em `metric`: `tensao`, `corrente`, `pativa`, `preativa`, `paparente`, `fp`, `thdv`, `thdi` e `freq`.

## Consumo e custo

| Método e rota | Descrição |
| --- | --- |
| `GET /api/consumption` | `targetType`, `targetId` e `granularity` (`minute`, `hour`, `day`, `month`, `year`); `from`, `to` e `order` opcionais |
| `GET /api/consumption/summary?targetType=&ids=&granularity=` | Último intervalo de até 50 alvos |
| `GET /api/consumption/acl-comparison?propertyId=&from=&to=` | Mercado livre contra cativo, até 24 meses |
| `GET /api/consumption/branca-comparison?propertyId=&from=&to=` | Tarifa Branca contra convencional, até 24 meses |
| `GET /api/demand/overview?propertyId=` | Demanda medida contra a contratada (Grupo A) |
| `POST /api/properties/:propertyId/simulation` | Simula o custo, sem gravar |

Em `/api/consumption`, `granularity` é o tamanho do intervalo, e `from` e `to` recortam o período. O campo `costBrl` só aparece quando o custo pode ser calculado: no Grupo A e na Tarifa Branca, apenas por mês ou ano, no nível da propriedade. Campo ausente quer dizer "não calculável", nunca zero.

## Mercado Livre e bandeira

| Método e rota | Descrição |
| --- | --- |
| `POST`, `GET /api/acl-contracts` | Contratos de energia |
| `GET`, `PUT`, `DELETE /api/acl-contracts/:id` | Um contrato |
| `GET /api/pld-quotes?submarket=&from=&to=` | Preço de liquidação por submercado, só leitura |
| `GET /api/tariff-flag` | Pública. Bandeira vigente |
| `PUT /api/tariff-flag` | Administrador. Correção manual |

## Alertas, metas e notificações

| Método e rota | Descrição |
| --- | --- |
| `POST`, `GET /api/alerts` | Alerta de potência: `{ name, meterId, referencePowerKw, tolerancePercent, enabled? }` |
| `GET /api/alerts/firing`, `GET /api/alerts/stats` | Disparados agora e contagem de ativos |
| `GET`, `PUT`, `DELETE /api/alerts/:id` | Um alerta |
| `PATCH /api/alerts/:id/enabled` | Liga ou desliga |
| `GET /api/alert-events` | Histórico de disparos encerrados |
| `POST`, `GET /api/demand-alerts` | Alerta de ultrapassagem: `{ name, meterId, thresholdPercent?, enabled? }`, padrão 105% |
| `GET`, `PUT`, `DELETE /api/demand-alerts/:id` e `PATCH .../:id/enabled` | Um alerta de ultrapassagem |
| `GET /api/goals?propertyId=`, `POST /api/goals` | Meta anual, com os 12 meses, em `KWH`, `BRL` ou `KW` |
| `PUT`, `DELETE /api/goals/:id` | Uma meta |
| `GET /api/goals/progress?propertyId=` | Realizado e desvio |
| `GET /api/goals/alerts` | Estado do alerta das metas do ano |
| `GET`, `DELETE /api/notifications`, `DELETE /api/notifications/:id` | Ficam em memória: reiniciar o servidor as apaga |

## Relatórios

| Método e rota | Descrição |
| --- | --- |
| `POST /api/reports` | Emite em `PDF` ou `CSV`. Tipos `CONSUMPTION`, `ALERTS` e `POWER_QUALITY` usam `from` e `to` (até 92 dias); `MONTHLY` e `DEMAND` usam `month` (`AAAA-MM`) |
| `GET /api/reports` | Histórico |
| `GET /api/reports/:id/download`, `DELETE /api/reports/:id` | Baixa ou exclui |
| `POST`, `GET /api/report-schedules` | Envio automático por e-mail, diário a anual, até 10 destinatários e 20 agendamentos |
| `PUT`, `DELETE /api/report-schedules/:id` | Um agendamento |

Cada usuário guarda até 100 relatórios emitidos por `POST /api/reports`; no teto, a emissão responde `422`. A conta de demonstração guarda os 10 mais recentes, e a emissão seguinte apaga o mais antigo.

## Administração

| Método e rota | Descrição |
| --- | --- |
| `GET /api/admin/audit-logs` | Administrador. Trilha de auditoria com filtros; `pageSize` até 200 |

## Tempo real: `/api/iot`

| Método e rota | Descrição |
| --- | --- |
| `GET /stream` | Abre o SSE, por cookie ou Bearer. `?detail=<meterId>` pede todas as grandezas de um medidor |

| Evento | Conteúdo |
| --- | --- |
| `connected` | `{ meterCount }` |
| `reading` | `{ meterId, voltage, current, powerW, receivedAt }`; o medidor de `detail` leva também `powerFactor` e as grandezas por fase |
| `alert-firing` | `{ type: "start" \| "end", alertId, alertName, meterId, startedAt, endedAt? }` |
| `notification` | A notificação completa |

Uma revogação de sessão fecha na hora os streams das sessões encerradas, e criar ou excluir medidor, imóvel, área ou dispositivo atualiza o que o stream transmite. A cada 60 s o servidor ainda confere a sessão e os medidores, para o que não passa pela API, como a expiração, e envia um sinal de vida a cada 30 s.

Cada conta mantém até 5 streams abertos ao mesmo tempo, e o sexto recebe `429`. Nas contas de demonstração, que são compartilhadas, o limite vale por sessão.
