## 2026-12-31 — Evento `reading` compacto por padrão

- **Tipo:** feature
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O evento `reading` leva só `meterId`, `voltage`, `current`, `powerW` e `receivedAt`. O medidor pedido em `?detail=<meterId>` chega com todas as grandezas, com o desequilíbrio de tensão arredondado em duas casas.
  - A aba Grandezas Elétricas pede o detalhe do medidor exibido e o stream reabre, sem apagar as leituras nem o indicador de conexão.
  - Os testes E2E passam a interceptar o stream também com parâmetro na URL.
- **Medição:** num servidor real, com 11 medidores a 1 Hz e amostras do gerador do simulador, o evento cai de 730 para 163 bytes, ou de 470 para 105 KiB por minuto por aba. Com a aba Grandezas aberta são 137 KiB.
- **Decisão:** sem compressão no SSE, porque o evento compacto já resolve o volume.
- **Pendências:** conferir os bytes por minuto no DevTools. O E2E de leitura obsoleta (`realtime.spec.ts`) é instável, com e sem esta mudança.

## 2026-12-31 — Stream corta na hora ao encerrar a sessão

- **Tipo:** feature
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - Revogar sessão (logout, lista de sessões, reuso de refresh, teto, redefinição de senha, troca de e-mail, exclusão da conta) pede aos streams da conta que confiram o acesso na hora. Só fecham os das sessões revogadas.
  - Criar medidor ou excluir qualquer registro atualiza o conjunto de medidores das conexões abertas.
  - O pedido usa um canal à parte no `UserEventHub` e não chega ao navegador. A conferência periódica continua.
- **Decisão:** o aviso leva só a conta, e cada conexão refaz a própria checagem no banco. O hub é em memória, o que basta com uma instância do backend.
- **Pendências:** nenhuma.

## 2026-12-31 — Store de leituras por medidor medido e descartado

- **Tipo:** docs
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - Nada no código. Com 11 medidores a 1 Hz, cada leitura re-renderiza a tela, mas no pior caso isso custa 10,5 ms por segundo com a CPU 4 vezes mais lenta. Os números estão na #523.
- **Decisão:** não implementar o store externo.
- **Pendências:** nenhuma.

## 2026-12-31 — Espera crescente na reconexão do tempo real

- **Tipo:** fix
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - Sem rede ou com o backend inalcançável, as tentativas passam de uma por segundo, sem fim, para 1, 2, 4, 8, 16 e 30 s, e voltam ao começo depois de uma abertura bem-sucedida. Limite e erro do servidor seguem em 30 s.
- **Decisão:** o acúmulo de listeners de `abort` apontado no laudo já não existe, porque o código que os criava saiu junto com o stream de outra origem.
- **Pendências:** nenhuma.

## 2026-12-31 — Roadmap registra a entrega do épico de tempo real

- **Tipo:** docs
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O roadmap marca a Fase 35 como concluída, aguardando a `main`.
- **Decisão:** nenhuma.
- **Pendências:** nenhuma.

## 2026-12-31 — README do backend conferido

- **Tipo:** docs
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O `backend/README.md` foi conferido com as fontes, o título do passo 1 de "Como rodar" foi corrigido e o carimbo, atualizado.
- **Decisão:** nenhuma.
- **Pendências:** nenhuma.

## 2026-12-31 — Correções da revisão no tempo real

- **Tipo:** fix
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O stream confere o acesso logo depois de assinar o aviso, para não perder revogação ou medidor criado enquanto abria.
  - Depois de um 429, a primeira nova tentativa sai em 1 s, porque a vaga da conexão anterior pode ainda não ter sido liberada. As seguintes continuam em 30 s.
  - Os testes de revogação contam o prazo a partir da ação.
- **Decisão:** nenhuma.
- **Pendências:** nenhuma.

## 2026-12-31 — Aviso de revogação só para as sessões afetadas

- **Tipo:** refactor
- **Branch:** `epic/510-tempo-real-sse`
- **O que mudou:**
  - O aviso leva as sessões revogadas, e só as conexões delas conferem o acesso. Revogação de todas, exclusão e medidor criado continuam valendo para a conta inteira.
  - Encerrar sessão pela lista deixa de avisar duas vezes.
- **Decisão:** nenhuma.
- **Pendências:** nenhuma.
