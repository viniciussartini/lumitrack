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

## [2027-01-02] chore: rotas de medidor recebem o gerenciador de conexões

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** chore
- **O quê:** o controlador de medidores buscava o `IoTConnectionManager` sozinho, e nos testes de rota cada cadastro abria uma conexão que continuava tentando depois do caso. O gerenciador agora é entregue pelo `server.ts` em `createApp({ meterConnections })`; sem ele, nenhuma conexão é aberta.
- **Arquivos principais:** `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/modules/meter/meter.controller.ts`, `backend/src/modules/meter/meter.routes.ts`, `backend/src/modules/meter/meter.connections.routes.test.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** sugerida: uma falha ao buscar a configuração de conexão, depois da resposta, não é capturada e derruba o processo.
- **Notas:** as montagens de medidor e do stream viraram `mountIotRoutes`, e a exceção de complexidade de `app.ts` no ESLint deixou de ser necessária. `removeDeletedMeters.test.ts` passou a entregar o gerenciador real.

## [2027-01-02] feature: senha de 15 caracteres e recusa de senhas vazadas

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** feature
- **O quê:** no cadastro e na redefinição, a senha passa a exigir 15 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços, e é recusada se constar na lista de senhas vazadas, sem diferenciar maiúsculas. O login não muda.
- **Arquivos principais:** `backend/src/shared/validation/passwordSchema.ts`, `backend/src/shared/validation/breached-passwords.json`, `frontend/src/schemas/password.schema.ts`, `frontend/src/components/ui/PasswordRequirements.tsx`, `backend/prisma/seed-demo/constants.ts`.
- **Decisões/ADRs:** ADR-0041.
- **Pendências:** nenhuma.
- **Notas:** as senhas usadas nos testes foram trocadas por versões que passam na regra.

## [2027-01-02] fix: falha ao conectar medidor não derruba o backend

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** fix
- **O quê:** depois de criar ou editar um medidor, uma falha ao buscar a configuração ou ao iniciar a conexão ficava sem tratamento e encerrava o processo. Agora ela é registrada no log com o identificador do medidor.
- **Arquivos principais:** `backend/src/modules/meter/meter.controller.ts`, `backend/src/modules/meter/meter.connections.routes.test.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] docs: READMEs e referência da API conferidos

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** docs
- **O quê:** a referência da API passa a descrever a regra de senha. O README do backend registra que os testes não consultam o DNS, e os dois READMEs, que o `lint` confere também as exceções do ESLint.
- **Arquivos principais:** `backend/docs/api.md`, `backend/README.md`, `frontend/README.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] fix: ajustes da revisão do PR #721

- **Branch:** `epic/713-pendencias-avulsas`
- **Tipo:** fix
- **O quê:** o seed de demonstração confere `DEMO_SEED_PASSWORD` antes de apagar as contas, e o `.env.example` deixa de prometer a impressão da senha (#722). A senha que é só uma palavra comum com números e símbolos passa a ser recusada. A lista de vazadas guarda o SHA-256 de cada entrada e perdeu as que tinham entidades HTML. A falha ao buscar a configuração de um medidor criado ou editado é tentada de novo, com intervalo crescente. Nos testes, o DNS por callback também fica sem rede. Retirar uma dependência de tempo real ou de conexão em `server.ts` passa a quebrar a compilação.
- **Arquivos principais:** `backend/src/shared/validation/passwordSchema.ts`, `backend/prisma/seed-demo/constants.ts`, `backend/src/modules/meter/meter.controller.ts`, `backend/src/shared/test/offline-dns.ts`, `backend/src/server.ts`.
- **Decisões/ADRs:** ADR-0041 atualizada.
- **Pendências:** antes da promoção, conferir o valor de `DEMO_SEED_PASSWORD` nos ambientes que o definem.
