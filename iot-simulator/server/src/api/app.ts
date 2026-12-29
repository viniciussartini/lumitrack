import express, { type NextFunction, type Request, type Response } from "express"
import cors from "cors"
import helmet from "helmet"
import { z, ZodError } from "zod"
import { env } from "@/config/env.js"
import { logger } from "@/shared/logger.js"
import { NotFoundError, UnauthorizedError, UnprocessableError } from "@/shared/errors.js"
import { createApiRateLimiter } from "@/shared/rateLimiter.js"
import { requireApiToken } from "@/api/middlewares/apiToken.js"
import type { SimulationStore } from "@/simulation/store.js"
import type { SimulationEngine } from "@/simulation/simulationEngine.js"
import type { PersistenceStatus } from "@/simulation/statePersistence.js"
import { networksRoutes } from "@/api/routes/networks.routes.js"
import { devicesRoutes } from "@/api/routes/devices.routes.js"
import { statusRoutes } from "@/api/routes/status.routes.js"

export interface AppDependencies {
    store: SimulationStore
    engine: SimulationEngine
    apiToken?: string
    persistenceStatus?: () => PersistenceStatus
}

export function createApp({
    store,
    engine,
    apiToken = env.SIMULATOR_API_TOKEN,
    persistenceStatus = () => "disabled",
}: AppDependencies): express.Express {
    const app = express()

    // API JSON+SSE pura — nunca serve HTML/documento sob esta origem, mesma
    // CSP restritiva do backend real (backend/src/app.ts).
    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'none'"],
                    frameAncestors: ["'none'"],
                },
            },
        }),
    )
    app.use(cors({ origin: env.CORS_ORIGIN }))
    app.use(createApiRateLimiter())
    app.use(express.json())

    // Falha de gravação não muda o 200: o simulador segue enviando leituras, e
    // um código de erro o marcaria como fora do ar.
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", persistence: persistenceStatus() })
    })

    // Só /health dispensa credencial. O stream de status usa ticket de uso
    // único, porque o EventSource do browser não envia cabeçalho.
    const authenticate = requireApiToken(apiToken)
    app.get("/api/broker/info", authenticate, (_req, res) => {
        res.json({ host: "localhost", port: env.BROKER_PORT })
    })
    app.use("/api/networks", authenticate, networksRoutes(store, engine))
    app.use("/api/devices", authenticate, devicesRoutes(store, engine))
    app.use("/api/status", statusRoutes(store, authenticate))

    // Express 5 encaminha automaticamente exceções síncronas e rejeições de
    // handlers async para este middleware — não precisa de try/catch manual
    // em cada rota (schema.parse() lançando ZodError incluso).
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
        if (err instanceof ZodError) {
            res.status(422).json({
                status: "error",
                message: "Dados inválidos",
                issues: z.flattenError(err).fieldErrors,
                // O caminho completo aponta o campo dentro de uma lista de regras.
                details: err.issues.map(({ path, message }) => ({ path, message })),
            })
            return
        }
        if (err instanceof NotFoundError) {
            res.status(404).json({ status: "error", message: err.message })
            return
        }
        if (err instanceof UnprocessableError) {
            res.status(422).json({ status: "error", message: err.message })
            return
        }
        if (err instanceof UnauthorizedError) {
            res.status(401).json({ status: "error", message: err.message })
            return
        }
        logger.error({ err }, "Erro não tratado")
        res.status(500).json({ status: "error", message: "Erro interno" })
    })

    return app
}
