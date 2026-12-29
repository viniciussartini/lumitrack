# RIPD: Relatório de Impacto à Proteção de Dados Pessoais

## Medição contínua de energia elétrica

> Produzido como remediação da issue #157 (épico #154, Fase 11 do
> `.agents/docs/roadmap.md`), a partir do achado ALTO do
> `.agents/docs/2026-08-05-conformidade-audit.md` (LGPD Art. 38, Art. 10
> §3º). Depende de `.agents/docs/ROPA.md` (issue #156): as operações
> avaliadas aqui são as registradas lá nos itens 3 e 4.
>
> Este é um checklist de engenharia informado pela lei e não é parecer
> jurídico. A conclusão sobre necessidade e proporcionalidade (§3) orientou
> o prazo de retenção de `MeterReading`, tratado como decisão de
> armazenamento e desempenho desde a ADR-0014 (ver §6.1).
>
> **Data de referência:** 2026-12-27, conferido com o código na branch
> `epic/665-pendencias-avulsas`. Redação original em 2026-08-06.
>
> ⚠️ **Projeto de portfólio, permanentemente** ([ADR-0014](adr/0014-ambientes-permanentemente-demonstracao.md)),
> com a mesma ressalva de `PROCEDIMENTO_DIREITOS_TITULAR.md` e `ROPA.md`:
> não há nem haverá titulares reais nos ambientes publicados deste projeto.
> Este RIPD avalia o tratamento como o código o implementa, para que a
> avaliação esteja pronta no dia em que um fork operar com dados reais.

## 1. Por que este tratamento exige RIPD

Pelo Art. 38 da LGPD, a ANPD pode exigir relatório de impacto quando o
tratamento se fundamentar no legítimo interesse ou envolver alto risco aos
titulares, inclusive por monitoramento em larga escala de comportamento. O
regime de agente de pequeno porte (Res. CD/ANPD 2/2022) simplifica o
registro (ROPA), mas não dispensa a avaliação de impacto quando o risco
existe.

Aqui o risco vem da cadeia de chaves estrangeiras do schema
(`backend/prisma/schema.prisma`), que liga uma leitura elétrica por minuto
a uma pessoa identificada:

```
MeterReading → Meter → (Property | Area | Device) → Property → User
```

`User` guarda CPF/CNPJ e `Property` guarda o endereço do imóvel. O sistema
consegue, portanto, produzir para qualquer titular uma série de consumo
elétrico minuto a minuto associada ao nome, ao CPF e ao endereço
residencial. Isso é monitoramento sistemático de comportamento em escala,
porque vale para todo usuário cadastrado.

## 2. Descrição do tratamento avaliado

O detalhamento está em `ROPA.md`, operações 3 (medição e consumo) e 4
(alertas). Da ingestão à leitura:

1. O medidor IoT do titular emite amostras elétricas (tensão, corrente,
   potência ativa, fator de potência) em alta frequência. O intervalo
   depende do protocolo e do dispositivo, em geral da ordem de segundos.
2. `MinuteBuffer` (`backend/src/modules/iot/iot-worker/MinuteBuffer.ts`)
   acumula as amostras do minuto corrente e pondera cada uma pelo tempo de
   vigência (`deltaSeconds`).
3. `MinuteRollupScheduler`
   (`backend/src/modules/iot/iot-worker/MinuteRollupScheduler.ts`) grava os
   minutos fechados em `MeterReading`, com upsert idempotente
   (`secondsCovered` permite juntar dados se o rollup rodar mais de uma vez
   sobre o mesmo minuto).
4. Ao mesmo tempo, as amostras são transmitidas por SSE (RF11) para o
   painel do usuário autenticado.
5. Quando a potência sai da faixa configurada num `Alert` do titular, o
   episódio (início, fim, duração, estatísticas) é gravado como
   `AlertTriggerEvent` ao terminar.
6. `MeterReading` é apagada 365 dias depois do minuto medido e
   `AlertTriggerEvent`, 365 dias depois de gravado (ver §3.3).

## 3. Necessidade e proporcionalidade da granularidade por minuto

A pergunta é por que reter por minuto, e não a cada 15 minutos ou mais
grosso. A coleta e a retenção usam a mesma tabela e têm justificativas
diferentes.

### 3.1 A coleta por minuto se justifica pela ingestão

O RF10 (`.agents/context/02-requisitos.md`) exige que o sistema agregue
amostras elétricas em leituras por minuto, com médias ponderadas pelo tempo
de vigência de cada amostra. Sem um intervalo de agregação, a média simples
de amostras que chegam em intervalos irregulares distorceria o resultado, e
a ponderação por `deltaSeconds` é o que produz uma leitura estável. O painel
em tempo real (RF11) também depende de um ciclo curto de atualização. A
granularidade de coleta por minuto é necessária e proporcional a esses dois
requisitos.

### 3.2 A retenção por minuto não tem o mesmo fundamento

O RF12 permite consultar o consumo (kWh) agregado por hora, dia, mês ou ano.
Na redação original deste relatório, o contrato da API
(`granularitySchema`, em
`backend/src/modules/consumption/consumption.schema.ts`) não expunha
granularidade mais fina que hora, e o painel em tempo real (RF11) consumia o
stream SSE sem ler `MeterReading`. Nenhum requisito voltava a precisar da
linha de minuto depois de somada.

> **Atualização: a premissa mudou.** A issue #226 (épico #225) adicionou
> `"minute"` ao `granularitySchema`, e a interface passou a consultar o
> histórico por minuto na janela da hora corrente (aba "Hora" do painel de
> consumo). O dado de minuto é consultado numa janela curta, o que reforça
> a recomendação de um prazo de retenção limitado (§3.3).
>
> **Reavaliação (2026-08-23, ADR-0014):** sem titular real nos ambientes
> publicados, o prazo deixou de ser questão de conformidade. A recomendação
> passou a ser de armazenamento e desempenho (`meter_readings` é a maior
> tabela do sistema), e a issue #236, que levantou a pergunta, foi
> reclassificada nesse sentido.
>
> **Decisão final (2026-08-24):** o prazo é de 365 dias, acima dos 60 a 90
> sugeridos antes. A medição apontou cerca de 2 GiB por ano para os 11
> medidores da demo, um teto conhecido e estável, porque a ADR-0014 fixou os
> ambientes como sintéticos e o número não cresce com usuários. Nesse
> patamar, o custo de armazenamento pesa pouco, e um ano inteiro de detalhe
> fino é uma escolha com folga sobre os 60 a 90 dias que bastariam para
> contestar fatura ou investigar suporte.
>
> **Revisão do número (2026-10-13):** os 2 GiB por ano foram medidos com a
> linha de 12 colunas. Com as 22 grandezas por fase (ADR-0022), a linha tem
> 570 B com índices (eram cerca de 401 B) e a retenção de 365 dias chega a
> cerca de 3,1 GiB para os 11 medidores da demo. A decisão dos 365 dias se
> mantém. O custo de armazenamento é baixo no servidor próprio e pesa nos
> planos gratuitos de banco. Medição em
> `.agents/docs/2026-10-13-baseline-desempenho-meter-readings.md`.
>
> **Correção de escopo:** uma versão anterior desta nota dizia que os 365
> dias manteriam a opção de comparar minuto a minuto ano contra ano. A
> janela é rolante (o expurgo diário mantém os últimos 365 dias), então dois
> pontos separados por um ano só coexistem por poucos dias na borda da
> janela. Essa comparação exigiria outro desenho, como retenção por
> calendário ou um agregado separado, que não foi decidido.

### 3.3 Decisão

A granularidade de minuto não se justifica pelo RF12, que consulta hora,
dia, mês e ano, nem pela aba "Hora", que olha só a hora corrente qualquer
que seja o prazo de retenção. Sem titular real (ADR-0014), o prazo é uma
decisão de armazenamento, tomada com número medido:

- `MeterReading` é retida em granularidade de minuto por 365 dias
  (`DATA_RETENTION_METER_READING_DAYS`). O prazo cobre com folga a
  contestação de fatura e a investigação de suporte e mantém um ano de
  detalhe fino por cerca de 3,1 GiB com as grandezas por fase (ver
  `.agents/docs/2026-10-13-baseline-desempenho-meter-readings.md` §1).
- O expurgo é definitivo (`DELETE`), sem compactação. Não há agregado por
  hora ou dia gravado: o painel calcula o agregado a cada requisição, a
  partir das linhas de minuto. Passados os 365 dias, nenhuma forma agregada
  delas sobrevive. Um agregado persistido seria um componente novo, que
  exige ADR (`03-arquitetura.md`) e reavaliação desta seção antes de ir ao
  ar.

O ganho de reter menos está no custo de consulta: o laudo de desempenho de
2026-08-22 (achado A-01) mostrou `findAggregated` fazendo
`Parallel Seq Scan` proporcional ao tamanho da tabela. Os 365 dias limitam a
tabela a um teto conhecido sem eliminar o achado.

## 4. Riscos aos titulares

| Risco | Mecanismo |
|---|---|
| Inferência de presença ou ausência | Quedas e retomadas de consumo em `MeterReading` e `AlertTriggerEvent` revelam quando a residência está ocupada. |
| Inferência de rotina (sono, trabalho, hábitos) | O padrão diário de consumo por minuto ou hora é uma assinatura de comportamento razoavelmente estável. |
| Inferência do número de ocupantes | Picos de consumo simultâneo de vários aparelhos se relacionam com quantas pessoas estão em casa. |
| Uso por terceiros com interesse contrário ao do titular | Seguradoras (perfil de risco residencial), credores (indício de dificuldade financeira) ou qualquer interessado na rotina de alguém. Nenhum é finalidade do LumiTrack, mas um vazamento ou um acesso indevido permitiria esse uso. |
| Exposição em vazamento | Como o dado liga consumo a CPF e endereço, vazar `meter_readings`, `users` e `properties` equivale a vazar quando a casa de uma pessoa identificada está ocupada. Não é dado sensível pelo Art. 5º, II, mas pesa na segurança física do titular. |

## 5. Salvaguardas existentes

- Cifra em repouso com chaves separadas por categoria: CPF/CNPJ
  (AES-256-GCM, `shared/crypto/encryption.ts`) e endereço, cidade, estado e
  CEP (AES-256-GCM, chave própria `ADDRESS_ENCRYPTION_KEY`,
  `shared/crypto/addressEncryption.ts`). Comprometer uma chave não expõe a
  outra categoria.
- Blind index (`cpfBlindIndex`, `cnpjBlindIndex`, HMAC-SHA256
  determinístico) garante unicidade e busca por igualdade sem indexar o
  valor em claro.
- Autorização por posse em `meter.service.ts`, `alert.service.ts` e
  `property.service.ts`: o recurso de outra conta responde como inexistente
  ([ADR-0030](adr/0030-recurso-de-outra-conta-responde-404.md)).
- MFA opcional (TOTP e códigos de backup), que protege o dado de um atacante
  que só tenha a senha.
- Trilha de auditoria: login, logout, acesso negado e exportação ficam em
  `audit_logs`, com `metadata` restrito a nomes de campo (issue #149), o que
  permite reconstruir quem acessou o quê numa investigação.
- Expurgo agendado: o `RetentionService` cobre `meter_readings` e
  `alert_trigger_events` (365 dias), além de tokens, pedidos de redefinição
  de senha e de troca de e-mail, códigos de backup usados, auditoria,
  histórico de bandeira e relatórios. Os prazos estão em `ROPA.md`.

## 6. Riscos residuais e plano de tratamento

| # | Risco residual | Tratamento |
|---|---|---|
| 6.1 | `meter_readings` e `alert_trigger_events` cresciam sem prazo de retenção. Sem titular real (ADR-0014), a questão é de armazenamento e desempenho. | **Fechado (2026-08-24).** O `RetentionService` apaga `MeterReading` por `minuteStart` e `AlertTriggerEvent` por `createdAt`, ambos após 365 dias, sem compactação (§3.3). |
| 6.2 | `Meter.extra` (configuração de conexão) podia conter a senha do medidor em texto claro no JSON. | **Fechado** pela issue #182: `shared/crypto/meterCredentialEncryption.ts` cifra `extra.password` (AES-256-GCM, chave própria `METER_CREDENTIAL_ENCRYPTION_KEY`), e a resposta da API expõe só `passwordSet`. Coberto por `meterCredentialEncryption.test.ts` e `meter.repository.test.ts`. |
| 6.3 | Transferência internacional do ambiente de demonstração no Render e no Neon (registros de acesso de visitante, sem SCC). | **Encerramento decidido em 2026-12-29, exclusão dos dados pendente**, pela [ADR-0036](adr/0036-encerramento-do-ambiente-hospedado.md), que encerra o ambiente no Render e no Neon; até a exclusão, o que está guardado lá continua fora do país. Antes era risco aceito pela [ADR-0014](adr/0014-ambientes-permanentemente-demonstracao.md). A produção não tem transferência internacional (ADR-0008 e ADR-0012). |
| 6.4 | A base legal desta operação (execução de contrato, no ROPA) não passou por revisão jurídica formal. | **Deferido** pela ADR-0014: a revisão só se justifica havendo titular real. |
| 6.5 | A exportação do titular (`GET /api/users/me/data-export`) não inclui leituras (`MeterReading`) nem disparos (`AlertTriggerEvent`). | **Deferido** pela ADR-0014: sem titular real, não há obrigação do Art. 18 a cumprir. |

A issue #157, origem deste RIPD, entregou a avaliação. 6.1 e 6.2 foram
corrigidos por issues próprias; 6.3, 6.4 e 6.5 seguem deferidos pela
ADR-0014.

## 7. Reavaliação

Revise este RIPD quando houver mudança relevante no modelo de dados ou no
tratamento avaliado: granularidade de coleta ou retenção de `MeterReading`,
campo pessoal novo na cadeia `MeterReading → ... → User`, finalidade do
tratamento de alertas ou topologia de hospedagem (ADR-0008). Um agregado
por hora ou dia persistido mudaria o risco descrito em 6.1 e na §3.3. Abrir
cadastro real (não planejado, ADR-0014) exige reavaliar o relatório inteiro
na auditoria de conformidade que precede essa abertura.
