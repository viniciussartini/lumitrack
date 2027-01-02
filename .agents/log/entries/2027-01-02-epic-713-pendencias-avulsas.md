# epic/713-pendencias-avulsas

## [2027-01-02] fix: E2E de leitura ao vivo não depende do tempo de carga da tela

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** fix
- **O quê:** os E2E de leitura ao vivo do medidor e do painel falhavam quando a tela levava mais de 10 s para carregar: o relógio instalado na página continua correndo, e a leitura com `receivedAt` fixo chegava obsoleta. O stream agora é entregue depois que a tela monta, com a hora que o relógio da página marca na entrega.
- **Arquivos principais:** `frontend/tests/e2e/support/sse.ts`, `frontend/tests/e2e/realtime.spec.ts`, `frontend/tests/e2e/dashboard.spec.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** o mesmo defeito, ainda não manifestado, foi corrigido no teste "Potência agora" do painel. Sugerida: a tela compara a hora do servidor com a do navegador para marcar leitura obsoleta (`frontend/src/hooks/useLiveMeterReading.ts`).
- **Notas:** a contagem de requisições do stream, hipótese da issue, não era a causa. O teste do medidor adianta o relógio 11 s antes de abrir a página, o que reproduz a falha sem depender de carga da máquina.

## [2027-01-02] fix: suíte do backend não consulta o DNS da rede

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** fix
- **O quê:** o preparo dos testes de posse passava de 10 s porque o cadastro de medidor consultava `simulador.test` no resolvedor da máquina, que às vezes só respondia depois de 5 a 20 s e prendia as demais consultas. Na suíte, o DNS assíncrono passa a resolver só `localhost` e IP literal.
- **Arquivos principais:** `backend/src/shared/test/offline-dns.ts`, `backend/src/shared/test/offline-dns.test.ts`, `backend/vitest.config.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** sugerida: nos testes de rota, o cadastro de medidor aciona o `IoTConnectionManager` real, que fica tentando conectar a um broker que não existe depois que o banco é limpo.
- **Notas:** o arquivo `app.ownership-404.test.ts` caiu de cerca de 67 s para 46 s, sem mudar limite de tempo.
