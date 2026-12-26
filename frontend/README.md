<!-- doc: fontes=frontend/package.json,frontend/vite.config.ts,frontend/playwright.config.ts,frontend/src/routes/AppRouter.tsx verificado=2026-12-26 hash=ddb4984bcc56 -->

# LumiTrack: frontend

Aplicação web do LumiTrack. Mostra consumo, custo, demanda e alertas, atualiza as leituras em tempo real e conversa apenas com o [backend](../backend/README.md).

| Documento | O que tem |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Rotas, estado, chamadas à API, tempo real, autenticação, design system e CSP |

## Stack

React 19 com React Compiler, TypeScript estrito e Vite. React Router para as rotas, TanStack Query para os dados do servidor, React Hook Form com Zod nos formulários, Tailwind CSS e componentes próprios sobre Radix UI, Recharts nos gráficos. Testes com Vitest, Testing Library e Playwright.

## Como rodar

Você precisa de Node.js 24 e do [backend em execução](../backend/README.md#como-rodar) em `http://localhost:3333`.

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

A aplicação abre em `http://localhost:5173`. Em desenvolvimento, as chamadas para `/api` são repassadas ao backend. Para subir os dois de uma vez, use `npm run dev:all`.

Para ver os botões de entrada nas contas de demonstração, use `VITE_DEMO_MODE=true` no `.env` e `DEMO_LOGIN_ENABLED=true` no backend, com o `db:seed:demo` já executado. Leituras ao vivo dependem do [simulador de IoT](../iot-simulator/README.md) ou de um medidor real.

## Configuração

Todas as variáveis são opcionais e entram no momento da compilação.

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `VITE_DEMO_MODE` | desligado | Com `true`, mostra a entrada nas contas de demonstração |
| `VITE_PRIVACY_CONTACT_EMAIL` | vazio | E-mail de contato do titular, na apresentação, na política de privacidade, no perfil e em Sobre o projeto. O valor do exemplo é fictício: troque antes de atender usuários reais |
| `VITE_SSE_URL` | `/api/iot/stream` | Endereço do stream em tempo real, quando a API está em outra origem |
| `VITE_CSP_CONNECT_EXTRA` | vazio | Origem adicional liberada em `connect-src` na política de segurança de conteúdo |

O `.env.example` também traz `VITE_API_BASE_URL`, que o código não lê: a base da API é sempre `/api`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev`, `npm run dev:all` | Servidor de desenvolvimento, sozinho ou com o backend |
| `npm run build`, `npm run preview` | Compila (com verificação de tipos) e serve o resultado |
| `ANALYZE=true npm run build` | Gera `dist/stats.html` com o tamanho de cada parte do pacote |
| `npm run lint`, `npm run lint:fix` | ESLint |
| `npm run depcruise` | Regras de dependência entre diretórios |
| `npm run format`, `npm run format:check` | Prettier |
| `npm test`, `npm run test:watch`, `npm run test:coverage` | Testes de unidade e de componente |
| `npm run test:e2e`, `npm run test:e2e:ui` | Testes de ponta a ponta |

## Testes

```bash
npm test
```

Os testes de unidade e de componente ficam ao lado do código (`*.test.ts` e `*.test.tsx`) e rodam em jsdom, no fuso `America/Sao_Paulo`.

Os testes de ponta a ponta ficam em `tests/e2e/`, rodam em Chromium e Firefox e simulam o backend com `page.route()`. Não precisam da API, mas também não percebem uma mudança de contrato: ao alterar uma rota que uma tela usa, atualize o teste correspondente.

```bash
npx playwright install chromium firefox   # uma vez
npm run test:e2e
```

### Teste intermitente

No CI, cada teste tem até duas novas tentativas, e os que só passaram depois de repetir são listados no resumo da execução. Para reproduzir uma intermitência:

```bash
npx playwright test tests/e2e/<spec>.spec.ts -g "<parte do nome>" \
  --project=chromium --repeat-each=50 --workers=16 \
  --reporter=list --trace=retain-on-failure
npx playwright show-trace test-results/<pasta-da-falha>/trace.zip
```

Ajuste `--workers` ao número de núcleos da máquina. Acima disso, o servidor de desenvolvimento não responde a tempo e os testes falham por esse motivo.

## Estrutura

```text
frontend/
├── public/          fontes e arquivos estáticos
├── tests/e2e/       testes de ponta a ponta
└── src/
    ├── routes/      rotas e proteção por sessão
    ├── pages/       uma pasta por tela
    ├── components/  componentes por domínio; os genéricos em ui/
    ├── contexts/    sessão, tema e tempo real
    ├── hooks/       consultas à API e estado reutilizável
    ├── services/    chamadas à API, um arquivo por domínio
    ├── schemas/     validação dos formulários
    ├── lib/         cache, sessão, CSRF e conexão SSE
    └── styles/      tokens do design system
```
