## 2026-12-27 — Alerta de ingestão parada

- **Tipo:** feature
- **Branch:** epic/665-pendencias-avulsas
- **Issue:** #445
- **O que mudou:** `GET /health/ingestion` responde 503 quando há medidor do qual esperar leitura e nada é gravado há mais que `INGESTION_STALE_AFTER_SECONDS` (padrão 300). A rota é exposta pelo Caddy, e o `/health` continua como estava.
- **Decisão:** ADR-0028.
- **Para o deploy:** reiniciar o Caddy e criar o monitor no Kuma e no serviço externo (`DEPLOY.md`).
- **Pendências:** nenhuma.
