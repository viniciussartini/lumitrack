import express, { type RequestHandler, type Express } from "express"
import { serializeRequest } from "@/shared/logger/requestSerializer.js"
import cors from "cors"
import helmet from "helmet"
import compression from "compression"
import cookieParser from "cookie-parser"
import { pinoHttp } from "pino-http"
import type { Logger } from "pino"
import { env } from "@/config/env.js"
import { logger } from "@/shared/logger/logger.js"
import { createErrorHandler } from "@/shared/middlewares/errorHandler.js"
import { createAuthenticateMiddleware } from "@/shared/middlewares/authenticate.js"
import {
    createGlobalRateLimiter,
    createAuthRateLimiters,
    createPasswordCheckRateLimiter,
} from "@/shared/middlewares/rateLimiter.js"
import { decideHttpsRedirect, isHealthCheck } from "@/shared/security/httpsRedirect.js"
import { AuditRepository } from "@/shared/audit/audit.repository.js"
import { AuditService } from "@/shared/audit/audit.service.js"
import { createQueryCountMiddleware } from "@/shared/database/queryCounter.js"
import { shouldCompress } from "@/shared/middlewares/compressionFilter.js"
import { PrismaClient } from "@/generated/prisma/client.js"
import { prisma } from "@/shared/database/prisma.js"
import type { SendPasswordResetEmailFn } from "@/modules/auth/auth.service.js"
import type {
    SendEmailChangeConfirmationFn,
    SendEmailChangedNoticeFn,
} from "@/modules/auth/email-change.service.js"
import { sendPasswordResetEmail as realSendPasswordResetEmail } from "@/shared/email/passwordResetEmail.js"
import {
    sendEmailChangeConfirmation as realSendEmailChangeConfirmation,
    sendEmailChangedNotice as realSendEmailChangedNotice,
} from "@/shared/email/emailChangeEmails.js"
import { userRoutes } from "@/modules/user/user.routes.js"
import { exportRoutes } from "@/modules/export/export.routes.js"
import { reportRoutes } from "@/modules/report/report.routes.js"
import { reportScheduleRoutes } from "@/modules/report-schedule/report-schedule.routes.js"
import { demandRoutes } from "@/modules/demand/demand.routes.js"
import { goalRoutes } from "@/modules/goal/goal.routes.js"
import { sessionRoutes } from "@/modules/session/session.routes.js"
import { adminRoutes } from "@/modules/admin/admin.routes.js"
import { authRoutes } from "@/modules/auth/auth.routes.js"
import { distributorRoutes } from "./modules/distributor/distributor.routes.js"
import { tariffFlagRoutes } from "./modules/tariff-flag/tariff-flag.routes.js"
import { propertyRoutes } from "./modules/property/property.routes.js"
import { alertRoutes } from "./modules/alert/alert.routes.js"
import { demandAlertRoutes } from "./modules/demand-alert/demand-alert.routes.js"
import { aclContractRoutes } from "./modules/acl-contract/acl-contract.routes.js"
import { pldQuoteRoutes } from "./modules/pld-quote/pld-quote.routes.js"
import { alertEventRoutes } from "./modules/alert-event/alert-event.routes.js"
import { notificationRoutes } from "./modules/notification/notification.routes.js"
import { meterRoutes } from "./modules/meter/meter.routes.js"
import type { MeterConnections } from "./modules/meter/meter.controller.js"
import { meterReadingRoutes } from "./modules/meter/meter-reading.routes.js"
import { consumptionRoutes } from "./modules/consumption/consumption.routes.js"
import { IoTDataProcessor } from "./modules/iot/iot-worker/IoTDataProcessor.js"
import type { IngestionHealth } from "./modules/iot/ingestionHealth.js"
import { afterDelete } from "./shared/middlewares/afterDelete.js"
import { iotStreamRoutes } from "./modules/iot/iot-stream.routes.js"
import type { AlertEvaluator } from "./modules/alert/alert-evaluator.js"
import { UserEventHub } from "./shared/sse/user-event-hub.js"
import { NotificationStore } from "./shared/notifications/notification-store.js"

export interface AppDependencies {
    prismaClient?: PrismaClient
    sendPasswordResetEmail?: SendPasswordResetEmailFn
    sendEmailChangeConfirmation?: SendEmailChangeConfirmationFn
    sendEmailChangedNotice?: SendEmailChangedNoticeFn
    processor?: IoTDataProcessor
    userEventHub?: UserEventHub
    alertEvaluator?: AlertEvaluator
    notificationStore?: NotificationStore
    // Sem o worker IoT (testes), a rota de ingestão não é montada.
    ingestionHealth?: () => IngestionHealth
    // Aviso de exclusão concluída, para o worker largar o que saiu do banco.
    onRecordDeleted?: () => void
    // Sem o worker IoT (testes), criar ou editar medidor não abre conexão.
    meterConnections?: MeterConnections
    globalRateLimiter?: RequestHandler
    authRateLimiter?: RequestHandler
    authIpRateLimiter?: RequestHandler
    passwordCheckRateLimiter?: RequestHandler
    // Injeção só usada em teste — permite capturar o stream do pino com
    // `level` habilitado (o logger singleton fica "silent" em NODE_ENV=test)
    // para asserção de não-vazamento de dado sensível no log estruturado.
    logger?: Logger
}

function registerHealthRoutes(app: Express, ingestionHealth?: () => IngestionHealth): void {
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", timestamp: new Date().toISOString() })
    })

    // Separada do /health: ingestão parada não se resolve reiniciando o
    // contêiner. O 503 é o que faz um monitor HTTP comum alertar.
    if (ingestionHealth) {
        app.get("/health/ingestion", (_req, res) => {
            const health = ingestionHealth()
            res.status(health.status === "ok" ? 200 : 503).json(health)
        })
    }
}

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

// Vem depois do parser de JSON, para a chave poder considerar o e-mail.
function mountPublicAuthRateLimiters(app: Express, authRateLimiters: RequestHandler[]): void {
    // Rate limit estrito nos endpoints públicos de autenticação (brute force).
    // `app.use("/api/auth/login", ...)` é um mount point — por semântica de
    // prefixo do Express, isso já cobre `/api/auth/login/mfa` também,
    // que é exatamente o alvo de brute force de um código TOTP de 6 dígitos
    // (baixa entropia, precisa do mesmo limiter estrito que a senha).
    app.use("/api/auth/login", authRateLimiters)
    app.use("/api/auth/demo-login", authRateLimiters)
    app.use("/api/auth/forgot-password", authRateLimiters)
    app.use("/api/auth/reset-password", authRateLimiters)
    // Efetiva troca de e-mail — endpoint público consumidor de token, mesma
    // classe de abuso dos outros 4.
    app.use("/api/auth/confirm-email-change", authRateLimiters)
    // Cadastro público — mesmo alvo de abuso/enumeração dos endpoints
    // acima. `app.post` (não `app.use`) porque "/api/users" é
    // prefixo também de GET/PUT/DELETE /api/users/:id (autenticados, já
    // cobertos pelo rate limit global) — `app.use` aplicaria o limiter
    // estrito a esses também, o que não é o objetivo aqui.
    app.post("/api/users", authRateLimiters)
}

// Sem o hub, não há stream aberto a avisar.
function createStreamRevalidator(userEventHub: UserEventHub | undefined) {
    return (userId: string, sessionIds?: string[]): void =>
        userEventHub?.requestRevalidation(userId, sessionIds)
}

// Uma exclusão pode encerrar sessões (conta, sessão) ou levar medidores em
// cascata: o worker larga o que saiu do banco e os streams conferem o acesso.
function mountDeletionNotices(
    app: Express,
    revalidateStreams: (userId: string) => void,
    onRecordDeleted?: () => void,
): void {
    app.use(
        "/api",
        afterDelete((userId, path) => {
            onRecordDeleted?.()
            // Encerrar sessão já avisa pelo repositório, só as conexões dela.
            if (userId && !path.startsWith("/api/sessions")) revalidateStreams(userId)
        }),
    )
}

// Medidores e o stream das leituras dependem do que o worker IoT entrega.
function mountIotRoutes(
    app: Express,
    authenticate: RequestHandler,
    prismaClient: PrismaClient,
    { processor, userEventHub, meterConnections }: AppDependencies,
): void {
    const revalidateStreams = createStreamRevalidator(userEventHub)
    app.use(
        "/api/meters",
        meterRoutes(authenticate, prismaClient, revalidateStreams, meterConnections),
    )
    if (processor && userEventHub) {
        app.use("/api/iot", iotStreamRoutes(authenticate, prismaClient, processor, userEventHub))
    }
}

/**
 * Ponto de composição da API: monta repositories, services e controllers, registra os
 * middlewares na ordem em que valem e expõe as rotas. Não abre porta nem inicia
 * scheduler, o que permite subir a aplicação inteira num teste.
 *
 * @param deps - Substitutos das dependências com efeito externo. Banco, e-mails,
 *   notificações, limitadores e logger ausentes usam a implementação real. Os ganchos
 *   do worker IoT não têm padrão: sem `processor` e `userEventHub`, `/api/iot` não é
 *   montada, e sem `ingestionHealth`, a saúde da ingestão também não.
 * @returns A aplicação Express pronta para `listen`.
 */
export function createApp(deps: AppDependencies = {}) {
    const prismaClient = deps.prismaClient ?? prisma
    const sendPasswordResetEmail = deps.sendPasswordResetEmail ?? realSendPasswordResetEmail
    const sendEmailChangeConfirmation =
        deps.sendEmailChangeConfirmation ?? realSendEmailChangeConfirmation
    const sendEmailChangedNotice = deps.sendEmailChangedNotice ?? realSendEmailChangedNotice
    const userEventHub = deps.userEventHub
    const alertEvaluator = deps.alertEvaluator
    const notificationStore = deps.notificationStore ?? new NotificationStore()
    const globalRateLimiter = deps.globalRateLimiter ?? createGlobalRateLimiter()
    const authRateLimiters = createAuthRateLimiters(deps.authIpRateLimiter, deps.authRateLimiter)
    // Uma instância só: a cota por usuário vale para a soma das rotas que
    // conferem a senha.
    const passwordCheckRateLimiter =
        deps.passwordCheckRateLimiter ?? createPasswordCheckRateLimiter()
    const appLogger = deps.logger ?? logger

    const app = express()

    if (env.NODE_ENV === "production") {
        // Confia em 1 hop de proxy reverso (nginx/ALB/etc. na frente da app).
        // Necessário para req.secure e req.ip refletirem o cliente real
        // (X-Forwarded-Proto/X-Forwarded-For) em vez do proxy — sem isso, o
        // rate limiter por IP trataria todos os clientes como um único IP.
        app.set("trust proxy", 1)
    }

    // Host canônico — recusa Host fora do domínio real (400) e redireciona
    // HTTP → HTTPS usando SEMPRE esse valor fixo, nunca o header
    // do cliente (evita open redirect via Host forjado). Decisão pura em
    // shared/security/httpsRedirect.ts — no-op fora de produção.
    const canonicalUrl = new URL(env.PUBLIC_API_ORIGIN)
    const canonicalHost = canonicalUrl.host
    const canonicalOrigin = canonicalUrl.origin

    app.use((req, res, next) => {
        const decision = decideHttpsRedirect({
            nodeEnv: env.NODE_ENV,
            requestPath: req.path,
            requestHost: req.headers.host,
            requestSecure: req.secure,
            originalUrl: req.originalUrl,
            canonicalHost,
            canonicalOrigin,
        })

        if (decision.action === "reject") {
            res.status(400).json({ status: "error", message: "Host não reconhecido" })
            return
        }

        if (decision.action === "redirect") {
            res.redirect(301, decision.location)
            return
        }

        next()
    })

    app.use(
        helmet({
            // CSP padrão do Helmet é pensado para apps que servem HTML/JS/CSS.
            // Este backend é uma API JSON pura (+ SSE) — nada deve ser carregado
            // como documento sob esta origem, então negamos tudo explicitamente.
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'none'"],
                    frameAncestors: ["'none'"],
                },
            },
            // HSTS explícito (1 ano, incluindo subdomínios) — força HTTPS em
            // navegadores que já visitaram a API ao menos uma vez por HTTPS.
            hsts: {
                maxAge: ONE_YEAR_SECONDS,
                includeSubDomains: true,
                preload: true,
            },
        }),
    )
    app.use(
        cors({
            origin: env.CORS_ORIGIN,
            credentials: true,
        }),
    )

    // Compressão HTTP — antes de qualquer rota, para que nenhuma resposta
    // escape sem passar pelo filtro. `shouldCompress` exclui o stream SSE de
    // ingestão IoT: comprimir segurar-ia os chunks até acumular um bloco,
    // quebrando a entrega em tempo real (ver
    // shared/middlewares/compressionFilter.ts).
    app.use(compression({ filter: shouldCompress }))

    // Health checks ficam fora do rate limit (monitoramento / load balancer).
    registerHealthRoutes(app, deps.ingestionHealth)

    // Necessário para o canal WEB ler o cookie de sessão/CSRF em `authenticate`.
    app.use(cookieParser())

    // Log estruturado de requisição/resposta (A09). `/health` é
    // ignorado porque é pollado com frequência por load balancer/monitoramento
    // e só geraria ruído.
    app.use(
        pinoHttp({
            logger: appLogger,
            serializers: { req: serializeRequest },
            autoLogging: { ignore: (req) => isHealthCheck(req.url ?? "") },
            customLogLevel(_req, res, err) {
                if (err || res.statusCode >= 500) return "error"
                if (res.statusCode >= 400) return "warn"
                return "info"
            },
        }),
    )

    // Rede de segurança global por IP para toda a API.
    app.use(globalRateLimiter)

    app.use(express.json())

    // Instrumentação de desempenho — conta queries Prisma por requisição,
    // restrita a /api/alerts e /api/consumption (N+1 e fan-out sob
    // investigação). Fail-closed: env.ts proíbe DEBUG_QUERY_LOGGING_ENABLED
    // em produção — este middleware só existe rodando com NODE_ENV=development
    // e a flag ligada explicitamente, nunca em qualquer ambiente publicado.
    if (env.DEBUG_QUERY_LOGGING_ENABLED) {
        app.use(createQueryCountMiddleware(["/api/alerts", "/api/consumption"]))
    }

    const revalidateStreams = createStreamRevalidator(userEventHub)
    mountDeletionNotices(app, revalidateStreams, deps.onRecordDeleted)

    const authenticate = createAuthenticateMiddleware(prismaClient)
    const auditService = new AuditService(new AuditRepository(prismaClient))

    mountPublicAuthRateLimiters(app, authRateLimiters)

    app.use("/api/users", exportRoutes(authenticate, prismaClient, auditService))
    app.use(
        "/api/users",
        userRoutes(
            authenticate,
            prismaClient,
            sendEmailChangeConfirmation,
            sendEmailChangedNotice,
            auditService,
            passwordCheckRateLimiter,
        ),
    )
    app.use("/api/admin", adminRoutes(authenticate, prismaClient, auditService))
    app.use(
        "/api/auth",
        authRoutes(
            authenticate,
            prismaClient,
            sendPasswordResetEmail,
            sendEmailChangeConfirmation,
            sendEmailChangedNotice,
            auditService,
            passwordCheckRateLimiter,
            revalidateStreams,
        ),
    )
    app.use("/api/distributors", distributorRoutes(authenticate, prismaClient))
    app.use("/api/tariff-flag", tariffFlagRoutes(authenticate, prismaClient))
    app.use("/api/properties", propertyRoutes(authenticate, prismaClient, auditService))
    app.use("/api/alerts", alertRoutes(authenticate, prismaClient, alertEvaluator))
    app.use("/api/demand-alerts", demandAlertRoutes(authenticate, prismaClient))
    app.use("/api/acl-contracts", aclContractRoutes(authenticate, prismaClient))
    app.use("/api/pld-quotes", pldQuoteRoutes(authenticate, prismaClient))
    app.use("/api/alert-events", alertEventRoutes(authenticate, prismaClient))
    app.use("/api/notifications", notificationRoutes(authenticate, notificationStore))
    mountIotRoutes(app, authenticate, prismaClient, deps)
    app.use("/api/meter-readings", meterReadingRoutes(authenticate, prismaClient))
    app.use("/api/consumption", consumptionRoutes(authenticate, prismaClient))
    app.use("/api/reports", reportRoutes(authenticate, prismaClient, auditService))
    app.use("/api/report-schedules", reportScheduleRoutes(authenticate, prismaClient))
    app.use("/api/goals", goalRoutes(authenticate, prismaClient))
    app.use(
        "/api/sessions",
        sessionRoutes(authenticate, prismaClient, auditService, revalidateStreams),
    )
    app.use("/api/demand", demandRoutes(authenticate, prismaClient))

    app.use(createErrorHandler(auditService, appLogger))

    return app
}
