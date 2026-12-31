## 2026-12-31 — Evento `reading` compacto por padrão

- **Tipo:** feature
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O evento `reading` leva só `meterId`, `voltage`, `current`, `powerW` e `receivedAt`. O medidor pedido em `?detail=<meterId>` chega com todas as grandezas, com o desequilíbrio de tensão arredondado em duas casas.
  - A aba Grandezas Elétricas pede o detalhe do medidor exibido e o stream reabre, sem apagar as leituras nem o indicador de conexão.
  - Os testes E2E passam a interceptar o stream também com parâmetro na URL.
- **Medição:** com 11 medidores a 1 Hz, sobre amostras do gerador do simulador, o evento cai de 703 para 159 bytes, ou de cerca de 453 para 102 KiB por minuto por aba.
- **Decisão:** sem compressão no SSE, porque o evento compacto já resolve o volume.
- **Pendências:** conferir os bytes por minuto no DevTools. O E2E de leitura obsoleta (`realtime.spec.ts`) é instável, com e sem esta mudança.
