<!-- doc: fontes=backend/src/config/env.ts,backend/src/app.ts,backend/src/server.ts,backend/package.json verificado=2027-01-02 hash=4580ac6a36dc -->

# LumiTrack: backend

API HTTP e processamento de leituras dos medidores. Guarda a hierarquia do consumidor, calcula consumo e custo, avalia alertas e envia dados em tempo real por SSE (eventos do servidor para o navegador).

| Documento | O que tem |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Camadas, módulos, tarefas em segundo plano, modelo de dados e fluxos |
| [API](docs/api.md) | Autenticação, erros e todas as rotas |
| [Configuração](docs/configuracao.md) | Todas as variáveis de ambiente |

## Stack

Node.js 24, TypeScript estrito, Express, Prisma e PostgreSQL. Validação com Zod na entrada de cada rota, logs estruturados com pino, testes com Vitest e Supertest.

## Como rodar

Você precisa de Node.js 24 e de um PostgreSQL em execução.

1. Instale as dependências e crie o arquivo de configuração:

   ```bash
   cd backend
   npm ci
   cp .env.example .env
   ```

2. Crie os bancos. Os dois de teste só são necessários para rodar a suíte, que **apaga os dados deles** a cada execução:

   ```bash
   createdb lumitrack_dev
   createdb lumitrack_test
   createdb lumitrack_test_http
   ```

3. Edite o `.env`:

   - `DATABASE_URL`, `DATABASE_TEST_URL` e `DATABASE_HTTP_TEST_URL` com o seu usuário e senha do PostgreSQL.
   - `JWT_SECRET` com ao menos 32 caracteres.
   - As cinco chaves de criptografia, cada uma com um valor próprio de 64 caracteres hexadecimais, gerado com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `DEMO_LOGIN_ENABLED=true` para entrar pelas contas de demonstração.
   - `IOT_ALLOWED_HOSTS=localhost`, para a API poder conectar no simulador local.
   - `SIMULATOR_ALLOW_REGULAR_ACCOUNTS=true`, se você for ligar ao simulador um medidor de conta comum. Sem ela, só as contas de demonstração podem.
   - Se você trocou as credenciais do broker no simulador, repita-as em `SIMULATOR_BROKER_USERNAME` e `SIMULATOR_BROKER_PASSWORD`. Em branco, valem as do arquivo de exemplo do simulador.

4. Crie o cliente do banco e as tabelas, carregue os dados e suba o servidor:

   ```bash
   npx prisma generate
   npm run db:migrate:deploy
   npm run db:seed          # distribuidoras, tarifas e bandeira
   npm run db:seed:demo     # contas e medidores de demonstração
   npm run dev
   ```

   A API responde em `http://localhost:3333`. Para conferir, abra `http://localhost:3333/health`.

As contas de demonstração são criadas com uma senha aleatória, não exibida. Para entrar com e-mail e senha, defina `DEMO_SEED_PASSWORD` antes do seed. Pelo botão de demonstração a senha não é necessária.

## Configuração

As obrigatórias, sem valor padrão:

| Variável | Para que serve |
| --- | --- |
| `DATABASE_URL` | Banco da aplicação |
| `JWT_SECRET` | Assina os tokens de sessão e o token contra CSRF (requisição forjada por outro site) |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Envio de e-mail. Os valores do exemplo bastam para subir, mas nenhum e-mail é entregue |
| `CPF_CNPJ_ENCRYPTION_KEY`, `CPF_CNPJ_BLIND_INDEX_KEY` | Criptografam CPF e CNPJ e permitem buscá-los sem decifrar |
| `MFA_SECRET_ENCRYPTION_KEY` | Criptografa o segredo da verificação em duas etapas |
| `ADDRESS_ENCRYPTION_KEY` | Criptografa o endereço da propriedade |
| `METER_CREDENTIAL_ENCRYPTION_KEY` | Criptografa a senha do medidor |

A lista completa está em [Configuração](docs/configuracao.md). Se uma variável faltar ou for inválida, o servidor mostra qual é e não sobe.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o servidor e reinicia a cada alteração |
| `npm run build` e `npm start` | Compila e roda a versão compilada |
| `npm test`, `npm run test:coverage` | Testes, com ou sem cobertura |
| `npm run lint` | ESLint e conferência das exceções dele |
| `npm run depcruise` | Regras de dependência entre módulos |
| `npm run format:check` | Prettier |
| `npm run db:migrate` | Cria e aplica uma migração em desenvolvimento |
| `npm run db:migrate:deploy` | Aplica as migrações pendentes |
| `npm run db:studio` | Interface para ver o banco |
| `npm run db:reset` | **Apaga o banco** e recria as tabelas |
| `npm run promote-admin` | Dá o papel de administrador a um usuário |

## Testes

```bash
npm test
```

Os testes que usam banco escolhem qual pelo auxiliar que importam de `src/shared/test/`:

| Auxiliar | Banco | Onde aparece |
| --- | --- | --- |
| `prisma-test` | `DATABASE_TEST_URL` | A maior parte das regras de negócio e do acesso a dados |
| `prisma-http-test` | `DATABASE_HTTP_TEST_URL` | Rotas completas via HTTP (`*.routes.test.ts` e os testes da aplicação montada) |

Os testes não consultam o DNS da rede: o `dns.lookup`, que é o que as conexões de rede usam, resolve só `localhost` e endereço IP, e qualquer outro nome falha na hora.

Os testes de ponta a ponta, com navegador, ficam no [frontend](../frontend/README.md#testes). Os mesmos comandos rodam no [CI](../.github/workflows/ci.yml).

## Estrutura

```text
backend/
├── prisma/          schema, migrações e cargas iniciais
├── scripts/         manutenção (backfill, promoção de administrador)
└── src/
    ├── app.ts       monta a aplicação e injeta as dependências
    ├── server.ts    sobe o servidor e as tarefas em segundo plano
    ├── config/      validação das variáveis de ambiente
    ├── modules/     um diretório por domínio
    └── shared/      o que não pertence a um módulo só
```

## Deploy

O procedimento de produção está no [guia de deploy](../.agents/docs/DEPLOY.md). As decisões de hospedagem estão nos [registros de decisão](../.agents/docs/README.md).
