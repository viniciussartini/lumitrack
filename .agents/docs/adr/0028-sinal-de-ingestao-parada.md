# ADR-0028 — Sinal de ingestão parada em rota própria e pública

- **Data:** 2026-12-27
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/665-pendencias-avulsas`, issue #445

## Contexto

O `/health` diz só que o processo responde. A produção já ficou 2,8 dias sem gravar leitura com o backend no ar, o broker conectado e o `/health` em 200, sem que nada avisasse.

## Decisão

Uma rota própria, `GET /health/ingestion`, responde 503 quando há medidor conectado ou tentando conectar e nenhuma leitura é gravada há mais que `INGESTION_STALE_AFTER_SECONDS` (padrão 300). O Caddy a expõe na internet, nas mesmas condições do `/health` (ADR-0015): sem autenticação, sem dado pessoal e sem log de acesso.

O alerta cobre só a parada total. A rota mede em memória a última gravação em `meter_readings`, sem consultar o banco.

## Alternativas consideradas

- **Degradar o `/health`** — descartada: os healthchecks de contêiner dependem dele, e uma ingestão parada não se resolve reiniciando o backend.
- **Alertar por qualquer medidor mudo** — descartada: um único medidor com destino errado deixaria o alerta ligado para sempre.
- **Consultar a leitura mais recente no banco** — descartada: a rota é pública e fica fora do limite de requisições.
- **Só a rede interna** — descartada: o Uptime Kuma ainda não notifica, e quem avisa é o monitor externo.

## Consequências

- Positivas: um monitor HTTP comum alerta pelo código de resposta.
- Negativas/custos: um medidor mudo entre vários passa despercebido. A rota revela a qualquer um se a ingestão está ativa e há quanto tempo foi a última gravação.
