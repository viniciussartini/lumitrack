# epic/713-pendencias-avulsas

## [2027-01-02] fix: E2E de leitura ao vivo não depende do tempo de carga da tela

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** fix
- **O quê:** os E2E de leitura ao vivo do medidor e do painel falhavam quando a tela levava mais de 10 s para carregar: o relógio instalado na página continua correndo, e a leitura com `receivedAt` fixo chegava obsoleta. O stream agora é entregue depois que a tela monta, com a hora que o relógio da página marca na entrega.
- **Arquivos principais:** `frontend/tests/e2e/support/sse.ts`, `frontend/tests/e2e/realtime.spec.ts`, `frontend/tests/e2e/dashboard.spec.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** o mesmo defeito, ainda não manifestado, foi corrigido no teste "Potência agora" do painel. Sugerida: a tela compara a hora do servidor com a do navegador para marcar leitura obsoleta (`frontend/src/hooks/useLiveMeterReading.ts`).
- **Notas:** a contagem de requisições do stream, hipótese da issue, não era a causa. O teste do medidor adianta o relógio 11 s antes de abrir a página, o que reproduz a falha sem depender de carga da máquina.
