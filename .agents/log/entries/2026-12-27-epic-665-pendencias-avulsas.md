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
