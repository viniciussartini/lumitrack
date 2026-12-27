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
