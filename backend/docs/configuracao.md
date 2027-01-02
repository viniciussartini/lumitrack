<!-- doc: fontes=backend/src/config/env.ts verificado=2026-12-29 hash=d1efe4d9d9c1 -->

# Configuração do backend

Variáveis lidas na subida do servidor. A validação está em [env.ts](../src/config/env.ts), e o [.env.example](../.env.example) traz o arquivo comentado, pronto para copiar. Se algo faltar ou for inválido, o processo mostra o erro e encerra.

## Obrigatórias

| Variável | Formato |
| --- | --- |
| `DATABASE_URL` | URL do PostgreSQL. Em produção, um banco fora da máquina (host diferente de `postgres` e de `localhost`) exige `sslmode=require` ou `verify-full` |
| `JWT_SECRET` | Texto com 32 caracteres ou mais |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Texto |
| `CPF_CNPJ_ENCRYPTION_KEY` | 64 hexadecimais (32 bytes) |
| `CPF_CNPJ_BLIND_INDEX_KEY` | 64 hexadecimais, diferente da anterior |
| `MFA_SECRET_ENCRYPTION_KEY` | 64 hexadecimais |
| `ADDRESS_ENCRYPTION_KEY` | 64 hexadecimais |
| `METER_CREDENTIAL_ENCRYPTION_KEY` | 64 hexadecimais |

Cada categoria de dado tem sua chave, para o vazamento de uma não expor as outras.

## Servidor e rede

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `production` ou `test` |
| `PORT` | `3333` | Porta HTTP |
| `CORS_ORIGIN` | `http://localhost:3000` | Origem autorizada do frontend. `*` é recusado em produção |
| `FRONTEND_URL` | `http://localhost:3000` | Base dos links enviados por e-mail |
| `PUBLIC_API_ORIGIN` | `http://localhost:3333` | Endereço canônico do redirecionamento para HTTPS. O padrão é recusado em produção |
| `LOG_LEVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |
| `SMTP_PORT` | `587` | Porta do servidor de e-mail |
| `SMTP_SECURE` | `false` | `true` abre a conexão já em TLS (porta 465). Com `false`, usa STARTTLS se o servidor oferecer (porta 587) |
| `IOT_ALLOWED_HOSTS` | vazio | Hosts ou faixas, separados por vírgula, que os medidores podem usar na rede local. Sem isso, só endereços públicos são aceitos. Um nome listado aqui é confiado; os demais são resolvidos e conferidos a cada conexão |
| `SIMULATOR_HOSTS` | `localhost,simulator` | Nomes e IPs do simulador de IoT, separados por vírgula. Só conta de demonstração liga medidor a eles, ou a outro nome que aponte para os mesmos endereços. Em branco, vale o padrão |
| `INGESTION_STALE_AFTER_SECONDS` | `300` | Tempo sem gravar leitura, em segundos, a partir do qual `/health/ingestion` responde 503, se houver medidor monitorado. Mínimo de `120` |

O exemplo (`.env.example`) usa `http://localhost:5173` em `CORS_ORIGIN` e `FRONTEND_URL`, a porta do frontend em desenvolvimento.

## Sessão

Os três prazos aceitam um número inteiro seguido de `s`, `m`, `h` ou `d` (`30m`, `7d`). Outro formato, como `1w` ou `3600`, impede a API de subir.

| Variável | Padrão |
| --- | --- |
| `JWT_WEB_EXPIRES_IN` | `1h` |
| `MOBILE_TOKEN_EXPIRES_IN` | `90d` |
| `JWT_REFRESH_EXPIRES_IN` | `7d` |
| `SESSION_ABSOLUTE_MAX` | `30d`, duração máxima da sessão web, contada do login |
| `REFRESH_TOKEN_GRACE_PERIOD_MS` | `5000`, tolerância para duas abas renovando ao mesmo tempo |
| `AUTH_COOKIE_NAME`, `CSRF_COOKIE_NAME`, `CSRF_HEADER_NAME` | `lumitrack_session`, `lumitrack_csrf`, `x-csrf-token` |
| `REFRESH_COOKIE_NAME`, `REFRESH_CSRF_COOKIE_NAME`, `REFRESH_CSRF_HEADER_NAME` | `lumitrack_refresh`, `lumitrack_refresh_csrf`, `x-refresh-csrf-token` |

Em produção a API acrescenta `__Host-` aos três cookies de path `/` e `__Secure-` ao do refresh token, sobre os nomes configurados. Não inclua o prefixo na variável.

## Cadastro, demonstração e limites

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `REGISTRATION_ENABLED` | `false` | `true` abre o cadastro de usuários |
| `DEMO_LOGIN_ENABLED` | `false` | `true` habilita a entrada pelas contas de demonstração |
| `SIMULATOR_ALLOW_REGULAR_ACCOUNTS` | `false` | `true` deixa uma conta comum ligar medidor ao simulador, para desenvolver. Recusado em produção |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | `900000`, `1000` | Limite geral por IP |
| `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX` | `900000`, `10` | Limite por IP e e-mail nas rotas de autenticação e no cadastro |
| `AUTH_IP_RATE_LIMIT_MAX` | `30` | Teto por IP nas mesmas rotas, na mesma janela, somando todos os e-mails |

## Retenção

Dias até o expurgo automático. Todos exigem um inteiro positivo.

| Variável | Padrão |
| --- | --- |
| `DATA_RETENTION_AUTH_TOKEN_DAYS` | `30` |
| `DATA_RETENTION_PASSWORD_RESET_DAYS` | `30` |
| `DATA_RETENTION_EMAIL_CHANGE_DAYS` | `30` |
| `DATA_RETENTION_REFRESH_TOKEN_DAYS` | `30` |
| `DATA_RETENTION_MFA_BACKUP_CODE_DAYS` | `30`, contados do uso do código |
| `DATA_RETENTION_AUDIT_LOG_DAYS` | `730` |
| `DATA_RETENTION_TARIFF_FLAG_HISTORY_DAYS` | `730` |
| `DATA_RETENTION_METER_READING_DAYS` | `365` |
| `DATA_RETENTION_ALERT_TRIGGER_EVENT_DAYS` | `365` |
| `DATA_RETENTION_REPORT_DAYS` | `365` |

## Banco de dados

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `DB_POOL_MAX` | `10` | Conexões simultâneas |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | `5000` | Espera por uma conexão livre |
| `DB_POOL_IDLE_TIMEOUT_MS` | `30000` | Vida de uma conexão parada |
| `DB_POOL_STATEMENT_TIMEOUT_MS` | `15000` | Tempo máximo de uma consulta |
| `RETENTION_PURGE_STATEMENT_TIMEOUT_MS` | `120000` | Tempo máximo de uma exclusão do expurgo |
| `DEBUG_QUERY_LOGGING_ENABLED` | `false` | Conta as consultas por requisição. Recusado em produção |

## Só para testes

| Variável | Para que serve |
| --- | --- |
| `DATABASE_TEST_URL` | Banco da suíte de unidade. É apagado a cada execução |
| `DATABASE_HTTP_TEST_URL` | Banco da suíte de rotas. É apagado a cada execução |
| `PERFORMANCE_BASELINE_DATABASE_URL` | Banco descartável do script que gera massa de dados para medir desempenho |

Com `NODE_ENV=test`, as duas são obrigatórias e precisam ser diferentes de `DATABASE_URL`.

## Lidas só pela carga de demonstração

| Variável | Para que serve |
| --- | --- |
| `DEMO_METER_HOST` | Endereço do broker gravado nos medidores. Padrão: `localhost` |
| `SIMULATOR_BROKER_USERNAME`, `SIMULATOR_BROKER_PASSWORD` | Credenciais do broker do simulador. Padrão: as do arquivo de exemplo dele |
| `DEMO_SEED_PASSWORD` | Senha das contas de demonstração. Precisa atender à regra de senha do cadastro, senão o seed para antes de apagar as contas. Vazia, é gerada ao acaso e não é exibida |

Uma variável em branco vale o mesmo que uma ausente.
