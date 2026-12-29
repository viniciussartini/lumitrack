<!-- doc: fontes=iot-simulator/server/src/**/*.ts,iot-simulator/ui/src/**/*.ts,iot-simulator/ui/src/**/*.tsx verificado=2026-12-26 hash=a3b212abbf79 -->

# Arquitetura do simulador

## Como se liga ao LumiTrack

```mermaid
flowchart LR
    subgraph SIM["iot-simulator"]
        UI["ui<br/>painel :5180"]
        API["API de controle :4100"]
        MOTOR["motor de simulação"]
        BROKER["broker MQTT :1883"]
        UI -- "REST com token" --> API
        API -- "SSE de status" --> UI
        API --> MOTOR
        MOTOR -- "publica cerca de 1 por segundo" --> BROKER
    end
    BACK["Backend do LumiTrack"] -- "assina o tópico" --> BROKER
```

O simulador não chama o backend. Os dois se encontram no broker: um publica, o outro assina o mesmo tópico com as mesmas credenciais. Para o backend, é um medidor MQTT como qualquer outro.

Cada mensagem leva `voltage`, `current`, `powerW`, `powerFactor` e o horário do simulador. O backend usa o próprio relógio e ignora esse horário.

## API de controle

| Método e rota | Token | Descrição |
| --- | --- | --- |
| `GET /health` | não | Verificação de funcionamento. `persistence` diz se a configuração está sendo gravada (`ok`, `failing` ou `disabled`) |
| `GET /api/broker/info` | sim | Host e porta do broker |
| `POST /api/status/ticket` | sim | Emite um ticket de uso único, válido por 30 segundos |
| `GET /api/status/stream?ticket=` | ticket | SSE com o estado completo a cada mudança e um evento `ping` a cada 5 segundos |
| `GET`, `POST /api/networks` | sim | Lista e cria redes (`{ name }`) |
| `PATCH /api/networks/:id` | sim | `{ name }` renomeia a rede |
| `DELETE /api/networks/:id` | sim | Remove a rede e para seus dispositivos |
| `GET`, `POST /api/networks/:id/devices` | sim | Lista e cria dispositivos (`{ name, topic, params? }`) |
| `PATCH`, `DELETE /api/devices/:id` | sim | Altera ou remove |
| `POST /api/devices/:id/power` | sim | `{ on }` põe o medidor no ar ou tira |
| `PUT /api/devices/:id/schedule` | sim | `{ mode: "always" }` ou `{ mode: "scheduled", rules }` |
| `POST /api/devices/:id/load` | sim | `{ durationMinutes }`, de 1 a 240: liga a carga fora da programação |
| `DELETE /api/devices/:id/load` | sim | Encerra o acionamento manual |
| `PUT /api/devices/:id/aggregate` | sim | `{ baseLoadW, sourceIds }`: o medidor passa a somar outros |
| `DELETE /api/devices/:id/aggregate` | sim | O medidor volta a ter carga própria |
| `POST /api/devices/:id/anomaly` | sim | `{ multiplier?, durationSeconds? }`, padrão 3 e 30 s |
| `DELETE /api/devices/:id/anomaly` | sim | Encerra a anomalia antes do prazo |

O token vai em `Authorization: Bearer`, e só `/health` o dispensa. O stream de status usa um ticket na URL porque o `EventSource` do navegador não envia cabeçalhos, e um token na URL ficaria registrado nos logs. Cada ticket abre uma conexão: quando ela cai, o painel pede outro e reconecta.

Cada regra de `rules` (no máximo 10) tem `type`, `days` (0 é domingo), `start` e `end` em `HH:MM`. Com `type: "random"`, tem também `count`, `minMinutes` e `maxMinutes`. Um fim menor que o início cai no dia seguinte.

Erros saem como `{ status: "error", message, issues?, details? }`, com `401`, `404`, `422` ou `500`. Na falha de validação, `details` traz o caminho do campo recusado, como `rules.0.days`.

## Proteções

- O broker exige usuário e senha de todo cliente, inclusive do próprio simulador. Não há permissão por tópico.
- Token e senha são comparados em tempo constante.
- A API tem `helmet`, CORS restrito ao painel e limite de 300 requisições a cada 15 minutos.

## Modelo de simulação

Cada dispositivo tem tensão nominal (padrão 220 V), potência (1000 W), fator de potência (0,95), ruído (1%) e um perfil. O perfil é só um rótulo: não muda a forma do sinal.

Estar no ar e ter a carga ligada são coisas diferentes. Fora do ar, o medidor não envia nada. No ar, a carga segue, nesta ordem: a anomalia, o acionamento manual e a programação. Com a carga desligada, ele envia tensão e frequência normais, corrente e potências em zero e o fator de potência nominal.

Os horários da programação são os de `America/Sao_Paulo`, e uma janela que passa da meia-noite pertence ao dia em que começa. Os acionamentos variáveis são sorteados uma vez por dia e gravados com a configuração. Trocar a programação refaz só o que ainda não começou.

Um medidor que soma outros não tem carga própria: a potência ativa e a reativa são as dos submedidores no mesmo segundo mais uma carga de base, mesmo que um deles esteja fora do ar.

A cada segundo, o sinal de um medidor com a carga ligada é calculado assim:

1. Uma onda lenta, de cerca de 5 minutos e 5% da potência.
2. Ruído gaussiano proporcional à potência.
3. Durante uma anomalia, a potência é multiplicada e a tensão cai 3%.
4. A corrente é derivada de potência, tensão e fator de potência, para as três grandezas serem coerentes.

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Anomalia: POST /anomaly
    Anomalia --> Normal: DELETE /anomaly
    Anomalia --> Normal: prazo esgotado
```

## Painel

O que o painel mostra vem todo do SSE de status; o que ele altera vai por REST. Não há consulta periódica nem cópia local do estado. Depois de 12 segundos sem estado nem `ping`, o painel dá a conexão por perdida, mantém os últimos dados marcados como desatualizados, bloqueia as ações e tenta reconectar. O `ping` é necessário porque um proxy no meio pode manter o stream aberto com o simulador já fora do ar.

O visual é o da cópia de design do painel em `.agents/design/`, com a folha de estilo em `src/index.css`, e não compartilha código com o frontend principal. O tema segue o sistema até o administrador escolher outro, e a escolha fica no navegador. Os horários aparecem no fuso de São Paulo. O exemplo do dia no editor de programação é ilustrativo: o sorteio que vale é o do servidor.

## Organização do servidor

| Diretório | Conteúdo |
| --- | --- |
| `api/` | Rotas, middlewares e validação |
| `broker/` | Broker MQTT e autenticação |
| `mqtt/` | Cliente que publica as amostras |
| `simulation/` | Estado, gravação da configuração, motor, programação (`schedule/`), gerador de sinal e medidores de demonstração |
| `config/` | Variáveis de ambiente |
| `shared/` | Log, limite de requisições, gravação atômica e erros |

A ordem de subida é leitura da configuração, broker, cliente publicador, motor e API.

## Configuração gravada

Com `SIMULATOR_STATE_FILE`, cada mudança em rede ou dispositivo grava o arquivo inteiro ([ADR-0034](../../.agents/docs/adr/0034-simulador-grava-configuracao-em-arquivo.md)). As amostras não gravam nada. A gravação usa um arquivo temporário e troca de nome, então uma queda no meio deixa a versão anterior ou a nova, completa.

O formato está na versão 2. Um arquivo da versão 1 é convertido na leitura: os medidores nos tópicos de demonstração recebem a programação inicial, e os demais ficam sempre ligados.

Na subida, um arquivo válido é restaurado com os mesmos identificadores, e voltam a publicar os dispositivos que estavam no ar. Um arquivo inválido é renomeado para `state.invalid-<data>.json`, e o simulador segue como se não houvesse arquivo. Falha de gravação é registrada no log, informada no `/health` e tentada de novo a cada 30 segundos.
