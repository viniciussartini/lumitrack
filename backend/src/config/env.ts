import { z } from "zod"
import "dotenv/config"
import { isDatabaseTransportSecure } from "@/config/databaseTransport.js"
import { JWT_EXPIRY_PATTERN } from "@/shared/time/parseJwtExpiry.js"

// Um formato não reconhecido daria ao cookie e ao banco uma validade diferente
// da que se quis configurar, então a aplicação não sobe com ele.
const expiry = (fallback: string) =>
    z
        .string()
        .regex(JWT_EXPIRY_PATTERN, "Use um número seguido de s, m, h ou d (ex.: 15m, 7d)")
        .default(fallback)

// Schema de validação das variáveis de ambiente.
// Exportado (além de `env`) para permitir teste unitário do schema em
// isolamento, sem depender do `process.exit` disparado abaixo.
export const envSchema = z
    .object({
        NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
        PORT: z.coerce.number().default(3333),

        DATABASE_URL: z.url({ message: "DATABASE_URL deve ser uma URL válida" }),

        // Bancos usados só pela suíte de testes (shared/test/prisma-test.ts,
        // prisma-http-test.ts) — a suíte APAGA os dados desses bancos a cada
        // execução (ver .env.example). Opcionais aqui porque só fazem
        // sentido em NODE_ENV=test; obrigatórias nesse caso pelo `.refine`
        // abaixo, junto da checagem que impede apontarem para DATABASE_URL
        // (o modo de falha de deixar isso passar batido é apagar o
        // banco de desenvolvimento).
        DATABASE_TEST_URL: z
            .url({ message: "DATABASE_TEST_URL deve ser uma URL válida" })
            .optional(),
        DATABASE_HTTP_TEST_URL: z
            .url({ message: "DATABASE_HTTP_TEST_URL deve ser uma URL válida" })
            .optional(),

        JWT_SECRET: z.string().min(32, { message: "JWT_SECRET deve ter ao menos 32 caracteres" }),
        JWT_WEB_EXPIRES_IN: expiry("1h"),
        // Tokens MOBILE não tinham expiração por tempo (apenas revogação manual
        // via logout) — um token vazado tinha validade indefinida. Agora expiram
        // após um período mais longo que o WEB, adequado a sessões mobile.
        MOBILE_TOKEN_EXPIRES_IN: expiry("90d"),

        SMTP_HOST: z.string(),
        SMTP_PORT: z.coerce.number().default(587),
        // TLS desde a conexão (porta 465); com `false` a conexão usa STARTTLS
        // quando o servidor oferece (porta 587). `z.stringbool()` porque
        // coerce faz `Boolean("false") === true`.
        SMTP_SECURE: z.stringbool().default(false),
        SMTP_USER: z.string(),
        SMTP_PASS: z.string(),
        SMTP_FROM: z.string(),

        CORS_ORIGIN: z.string().default("http://localhost:3000"),

        FRONTEND_URL: z.string().default("http://localhost:3000"),

        // Host canônico do redirect HTTP→HTTPS em produção — NUNCA o `Host`
        // do cliente (ver shared/security/httpsRedirect.ts):
        // um Host forjado usado como destino do redirect é open redirect via
        // Host header. Default de dev inofensivo; `.refine` abaixo barra o
        // default em produção, mesmo padrão já usado para CORS_ORIGIN="*".
        PUBLIC_API_ORIGIN: z
            .url({ message: "PUBLIC_API_ORIGIN deve ser uma URL válida" })
            .default("http://localhost:3333"),

        // Rate limiting — rede de segurança global por IP.
        RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
        RATE_LIMIT_MAX: z.coerce.number().default(1000),

        // Rate limiting estrito para endpoints públicos de autenticação (brute force).
        AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
        AUTH_RATE_LIMIT_MAX: z.coerce.number().default(10),
        AUTH_IP_RATE_LIMIT_MAX: z.coerce.number().default(30),

        // Cookies de sessão (canal WEB).
        AUTH_COOKIE_NAME: z.string().default("lumitrack_session"),
        CSRF_COOKIE_NAME: z.string().default("lumitrack_csrf"),
        CSRF_HEADER_NAME: z.string().default("x-csrf-token"),

        // Criptografia de CPF/CNPJ em repouso.
        // Duas chaves separadas — nunca reutilizar a mesma chave para cifra e MAC.
        // Formato: 64 caracteres hex (32 bytes / 256 bits). Gerar com:
        //   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
        CPF_CNPJ_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, {
            message: "CPF_CNPJ_ENCRYPTION_KEY deve ter 64 caracteres hexadecimais (32 bytes)",
        }),
        CPF_CNPJ_BLIND_INDEX_KEY: z.string().regex(/^[0-9a-f]{64}$/i, {
            message: "CPF_CNPJ_BLIND_INDEX_KEY deve ter 64 caracteres hexadecimais (32 bytes)",
        }),

        // Logger estruturado (A09).
        LOG_LEVEL: z
            .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
            .default("info"),

        // Retenção e expurgo de dados (Art. 15/16).
        // Tokens/resets já inativos (expirados/revogados/usados) e audit logs
        // antigos são removidos pelo RetentionPurgeScheduler após esses prazos.
        // AuditLog usa um prazo mais longo de propósito — equilíbrio entre o
        // Art. 48 (capacidade de reconstruir incidentes) e o Art. 15/16
        // (minimização: não guardar dados além do necessário).
        // `.int().positive()` em todas — sem isso, `z.coerce.number()` aceita
        // string vazia/zero/negativo (`Number("") === 0`) e o expurgo vira
        // `deleteMany({ where: { data: { lt: now } } })`: a tabela inteira.
        // Falha fechado no boot em vez de apagar dado em produção por uma
        // variável mal configurada.
        DATA_RETENTION_AUTH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
        DATA_RETENTION_PASSWORD_RESET_DAYS: z.coerce.number().int().positive().default(30),
        DATA_RETENTION_EMAIL_CHANGE_DAYS: z.coerce.number().int().positive().default(30),
        DATA_RETENTION_AUDIT_LOG_DAYS: z.coerce.number().int().positive().default(730), // ~2 anos

        // Extensão que deixou de ser Art. 15/16 (sem titular real, sem prazo
        // LGPD a cumprir) e passou a ser armazenamento/performance: as 4
        // tabelas abaixo cresciam sem nenhum expurgo.
        //
        // MeterReading: 365 dias, com o crescimento real medido para os 11
        // medidores da demo (~3,1 GiB/ano com as grandezas por fase, ~2 GiB/ano
        // antes delas; teto conhecido e estável pela ADR-0014). Ver RIPD.md §3.3.
        DATA_RETENTION_METER_READING_DAYS: z.coerce.number().int().positive().default(365),
        // AlertTriggerEvent: mesmo prazo de MeterReading — histórico de
        // episódios de alerta, volume ínfimo perto de MeterReading (só cresce
        // quando um alerta dispara e termina), sem motivo para ser mais curto.
        DATA_RETENTION_ALERT_TRIGGER_EVENT_DAYS: z.coerce.number().int().positive().default(365),
        // MfaBackupCode: mesma família de AUTH_TOKEN/PASSWORD_RESET (30 dias)
        // — é um credencial, não um histórico. Conta a partir de `usedAt`,
        // NUNCA de `createdAt`: um código ainda não usado continua válido
        // para recuperação de conta indefinidamente, até o usuário regerar o
        // conjunto (ver RetentionService — só expurga usedAt != null).
        DATA_RETENTION_MFA_BACKUP_CODE_DAYS: z.coerce.number().int().positive().default(30),
        // TariffFlagHistory: mesmo prazo de AUDIT_LOG (730 dias) — é a mesma
        // categoria de coisa (log histórico imutável de um evento do
        // sistema), não um credencial nem dado de alto volume.
        DATA_RETENTION_TARIFF_FLAG_HISTORY_DAYS: z.coerce.number().int().positive().default(730),
        // Report: mesmo prazo de MeterReading (365 dias). O relatório é um
        // derivado agregado das leituras, com endereço de destinatário no
        // agendamento — não deve sobreviver à fonte, e cada arquivo mora no
        // banco (ADR-0023), então o prazo também limita o crescimento da tabela.
        DATA_RETENTION_REPORT_DAYS: z.coerce.number().int().positive().default(365),

        // MFA opcional via TOTP (A06/A07).
        // Chave própria (separada de CPF_CNPJ_ENCRYPTION_KEY) para cifrar o
        // segredo TOTP em repouso — compartimentaliza o risco: o
        // comprometimento de uma chave não expõe a outra categoria de dado.
        // Mesmo formato (64 caracteres hex / 32 bytes). Gerar com:
        //   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
        MFA_SECRET_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, {
            message: "MFA_SECRET_ENCRYPTION_KEY deve ter 64 caracteres hexadecimais (32 bytes)",
        }),

        // Criptografia do endereço da propriedade em repouso (A04/Art. 46).
        // Chave própria (separada de
        // CPF_CNPJ_ENCRYPTION_KEY e MFA_SECRET_ENCRYPTION_KEY) — endereço
        // geográfico é categoria de dado pessoal distinta dos outros campos
        // sensíveis; o comprometimento de uma chave não deve expor as demais.
        // Não há blind index: ao contrário de CPF/CNPJ, endereço não tem
        // constraint @unique e nunca é usado como filtro de query.
        // Mesmo formato (64 caracteres hex / 32 bytes). Gerar com:
        //   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
        ADDRESS_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, {
            message: "ADDRESS_ENCRYPTION_KEY deve ter 64 caracteres hexadecimais (32 bytes)",
        }),

        // Criptografia da credencial de protocolo do medidor em repouso
        // (Meter.extra.password, ex.: senha MQTT). Chave própria (separada
        // das 3 acima) — mesma compartimentalização de risco.
        // Mesmo formato (64 caracteres hex / 32 bytes). Gerar com:
        //   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
        METER_CREDENTIAL_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, {
            message:
                "METER_CREDENTIAL_ENCRYPTION_KEY deve ter 64 caracteres hexadecimais (32 bytes)",
        }),

        // Refresh token da sessão WEB (A06).
        // Canal MOBILE não usa refresh (token de 90 dias já cobre a UX).
        JWT_REFRESH_EXPIRES_IN: expiry("7d"),
        // Duração máxima de uma sessão WEB, contada do login, por mais que ela
        // seja usada: sem teto, renovar o refresh token a mantém para sempre.
        SESSION_ABSOLUTE_MAX: expiry("30d"),
        // Janela de graça após rotação — tolera corrida entre abas do mesmo browser.
        REFRESH_TOKEN_GRACE_PERIOD_MS: z.coerce.number().default(5000),
        REFRESH_COOKIE_NAME: z.string().default("lumitrack_refresh"),
        REFRESH_CSRF_COOKIE_NAME: z.string().default("lumitrack_refresh_csrf"),
        REFRESH_CSRF_HEADER_NAME: z.string().default("x-refresh-csrf-token"),
        DATA_RETENTION_REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),

        // Cadastro público (A06/ADR-0008). Desligar em ambiente de demo
        // pública: `POST /api/users` passa a recusar contas novas — é a
        // premissa da ADR-0008 (hospedagem) e da ADR-0014 (ambientes
        // permanentemente demonstração), que só garantem ausência de
        // transferência internacional/dado real enquanto o cadastro público
        // não trata titular real. Default `false` (fail-closed, ADR-0014):
        // um ambiente novo que suba sem configurar a variável nasce fechado,
        // não aberto — ligar exige opt-in explícito, nunca o contrário.
        // `z.stringbool()` (não `z.coerce.boolean()`) de propósito — coerce
        // faz `Boolean("false") === true`, o que tornaria impossível
        // desligar a flag via env; stringbool interpreta a string "false".
        REGISTRATION_ENABLED: z.stringbool().default(false),

        // Login de demonstração sem senha no cliente — o frontend não
        // embarca e-mail/senha das contas demo no bundle.
        // `POST /api/auth/demo-login` só funciona com esta flag
        // ligada — independente de REGISTRATION_ENABLED: o deploy público
        // liga as duas (cadastro fechado + login demo aberto), mas
        // dev/CI podem querer testar o botão de demo sem fechar o
        // cadastro. Default `false`: o endpoint não existe funcionalmente
        // em nenhum ambiente sem opt-in explícito.
        DEMO_LOGIN_ENABLED: z.stringbool().default(false),

        // Proteção SSRF nas conexões de saída do medidor (A01). Loopback,
        // link-local, RFC1918/ULA e multicast são
        // negados por padrão (ver shared/security/outboundHost.ts) — esta lista
        // é o único jeito de liberar o caso legítimo de medidor em rede local.
        // Formato: hosts e/ou CIDRs separados por vírgula
        // (ex.: "broker.local,192.168.0.0/16,10.0.5.20/32"). Vazio = nenhuma
        // exceção liberada, só destino público de fato alcançável na internet.
        IOT_ALLOWED_HOSTS: z.string().optional(),

        // Nomes e IPs do simulador, separados por vírgula. Só conta de
        // demonstração liga medidor a eles. O padrão cobre desenvolvimento e
        // Docker Compose, e vale também com a variável em branco, para a regra
        // não sumir por falta de configuração.
        SIMULATOR_HOSTS: z
            .string()
            .default("")
            .transform((hosts) => hosts.trim() || "localhost,simulator"),
        // Libera a conta comum, para desenvolver sem as contas de demonstração.
        SIMULATOR_ALLOW_REGULAR_ACCOUNTS: z.stringbool().default(false),

        // Instrumentação de desempenho — conta quantas queries Prisma cada
        // requisição de /api/alerts e /api/consumption dispara, via
        // prisma.$on('query') + AsyncLocalStorage (ver
        // shared/database/queryCounter.ts). Nunca pode ir para produção
        // ligada: o log de query em caminho quente vira o próprio gargalo que
        // deveria medir. Default `false` (fail-closed, mesmo padrão de
        // REGISTRATION_ENABLED) — o `.refine` abaixo barra `true` em produção
        // mesmo que alguém configure a variável por engano.
        DEBUG_QUERY_LOGGING_ENABLED: z.stringbool().default(false),

        // Pool de conexões `pg` — antes implícito no default do driver, agora
        // explícito e mensurável. Mesma regra fail-closed de `.int().positive()`
        // das DATA_RETENTION_*: sem ela, `z.coerce.number()` aceita "" ou
        // negativo, e um pool com `max <= 0` derruba toda conexão ao banco no boot.
        //
        // DB_POOL_MAX: default 10 documenta o comportamento real observado —
        // medição local (backend + iot-simulator com 11 medidores demo
        // rodando simultâneos) mostrou o pool se estabilizando neste teto
        // (o default implícito do driver `pg`) sem nunca saturar sob essa carga.
        DB_POOL_MAX: z.coerce.number().int().positive().default(10),
        // INGESTION_STALE_AFTER_SECONDS: silêncio a partir do qual
        // /health/ingestion responde 503. O mínimo cobre o intervalo entre duas
        // gravações por minuto; abaixo disso o alerta dispararia sozinho.
        INGESTION_STALE_AFTER_SECONDS: z.coerce.number().int().min(120).default(300),
        // DB_POOL_CONNECTION_TIMEOUT_MS: o default do `pg` é 0 (espera
        // indefinidamente por uma conexão livre) — sob saturação real isso
        // trava a requisição em vez de falhar visivelmente, incoerente com o
        // padrão fail-closed do resto deste arquivo.
        DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
        // DB_POOL_IDLE_TIMEOUT_MS: o default do `pg` é 10000ms — curto demais
        // frente ao ciclo de 60s do MinuteRollupScheduler/RetentionPurgeScheduler,
        // que reconectaria a cada execução em vez de reaproveitar a conexão.
        DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
        // DB_POOL_STATEMENT_TIMEOUT_MS: enforçado pelo próprio Postgres
        // (`SET statement_timeout`, via config nativo do driver `pg` —
        // sobrevive mesmo se o processo Node travar em outra coisa antes de
        // cancelar a query). Sem timeout, uma query presa (lock, plano ruim,
        // bug) segura a conexão indefinidamente — com `DB_POOL_MAX` finito,
        // é o jeito mais barato de esgotar o pool inteiro e derrubar a API
        // (DoS). Este é o teto do POOL — vale por padrão para toda conexão,
        // inclusive as que servem rota HTTP. Default de 15s: generoso para
        // qualquer query legítima de rota (a mais pesada medida nos
        // baselines de desempenho da Fase 15 ficou na casa de centenas de
        // ms), mas curto o bastante para não deixar `DB_POOL_MAX` conexões
        // presas segurando a API por minutos. O `RetentionPurgeScheduler`
        // usa um teto PRÓPRIO, maior — ver `RETENTION_PURGE_STATEMENT_TIMEOUT_MS`
        // logo abaixo — porque o pior caso legítimo dele (expurgo represado)
        // é sabidamente mais lento que qualquer rota HTTP.
        DB_POOL_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
        // RETENTION_PURGE_STATEMENT_TIMEOUT_MS: teto PRÓPRIO do expurgo de
        // retenção (`shared/database/withPurgeTimeout.ts`), aplicado via
        // `SET LOCAL statement_timeout` só dentro da transação de cada
        // delete de expurgo — não afeta nenhuma outra conexão do pool.
        // Existe separado do `DB_POOL_STATEMENT_TIMEOUT_MS` porque o pior
        // caso legítimo dos dois é de naturezas diferentes: uma rota HTTP
        // nunca deveria demorar minutos, mas um `DELETE` represado sobre
        // `meter_readings` em escala de produção, sim (medido em ~48s contra
        // uma massa sintética de 5,7M linhas com a linha de 9 colunas, e em
        // 97-104s com as 22 grandezas por fase — ver
        // `.agents/docs/2026-10-13-baseline-desempenho-meter-readings.md`).
        // Com a linha larga, o default de 120s deixa só ~1,15-1,24× de folga
        // sobre o pior caso (tabela inteira); o expurgo em lotes é o que
        // devolve a margem (ADR-0027).
        RETENTION_PURGE_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
    })
    .refine((data) => !(data.NODE_ENV === "production" && data.CORS_ORIGIN === "*"), {
        message:
            "CORS_ORIGIN não pode ser '*' em produção (combinado com credentials: true, isso expõe a API a qualquer origem)",
        path: ["CORS_ORIGIN"],
    })
    .refine(
        (data) =>
            !(data.NODE_ENV === "production" && data.PUBLIC_API_ORIGIN === "http://localhost:3333"),
        {
            message:
                "PUBLIC_API_ORIGIN precisa ser configurado com o domínio real em produção — o default de localhost faria o redirect HTTPS e a checagem de Host apontarem para o lugar errado",
            path: ["PUBLIC_API_ORIGIN"],
        },
    )
    .refine(
        (data) => data.NODE_ENV !== "production" || isDatabaseTransportSecure(data.DATABASE_URL),
        {
            message:
                "DATABASE_URL de um banco fora desta máquina precisa de sslmode=require ou sslmode=verify-full em produção",
            path: ["DATABASE_URL"],
        },
    )
    .refine((data) => data.NODE_ENV !== "test" || data.DATABASE_TEST_URL !== undefined, {
        message: "DATABASE_TEST_URL é obrigatória quando NODE_ENV=test",
        path: ["DATABASE_TEST_URL"],
    })
    .refine((data) => data.NODE_ENV !== "test" || data.DATABASE_HTTP_TEST_URL !== undefined, {
        message: "DATABASE_HTTP_TEST_URL é obrigatória quando NODE_ENV=test",
        path: ["DATABASE_HTTP_TEST_URL"],
    })
    .refine((data) => !data.DATABASE_TEST_URL || data.DATABASE_TEST_URL !== data.DATABASE_URL, {
        message:
            "DATABASE_TEST_URL não pode ser igual a DATABASE_URL — a suíte de testes apaga os dados desse banco",
        path: ["DATABASE_TEST_URL"],
    })
    .refine(
        (data) => !data.DATABASE_HTTP_TEST_URL || data.DATABASE_HTTP_TEST_URL !== data.DATABASE_URL,
        {
            message:
                "DATABASE_HTTP_TEST_URL não pode ser igual a DATABASE_URL — a suíte de testes apaga os dados desse banco",
            path: ["DATABASE_HTTP_TEST_URL"],
        },
    )
    .refine((data) => !(data.NODE_ENV === "production" && data.SIMULATOR_ALLOW_REGULAR_ACCOUNTS), {
        message:
            "SIMULATOR_ALLOW_REGULAR_ACCOUNTS não pode ser true em produção: o simulador é exclusivo das contas de demonstração",
        path: ["SIMULATOR_ALLOW_REGULAR_ACCOUNTS"],
    })
    .refine((data) => !(data.NODE_ENV === "production" && data.DEBUG_QUERY_LOGGING_ENABLED), {
        message:
            "DEBUG_QUERY_LOGGING_ENABLED não pode ser true em produção — contar/logar toda query Prisma em caminho quente é o próprio gargalo que a instrumentação deveria medir",
        path: ["DEBUG_QUERY_LOGGING_ENABLED"],
    })

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
    console.error("Variáveis de ambiente inválidas:")
    const flattened = z.flattenError(parsed.error)
    console.error(flattened.fieldErrors)
    process.exit(1)
}

export const env = parsed.data
