import express from "express"
import cors from "cors"
import helmet from "helmet"
import { env } from "@/config/env.js"
import { createApiRateLimiter } from "@/shared/rateLimiter.js"
import { requireAccess } from "@/api/middlewares/authenticate.js"
import { errorHandler } from "@/api/middlewares/errorHandler.js"
import { requirePanelOrigin } from "@/api/middlewares/panelOrigin.js"
import { servePanel } from "@/api/panel.js"
import { sessionRoutes } from "@/api/routes/session.routes.js"
import { createSessionStore, type SessionStore } from "@/api/session/sessionStore.js"
import { createTokenGuard } from "@/api/session/tokenGuard.js"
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
    sessions?: SessionStore
    panelDir?: string
}

export function createApp({
    store,
    engine,
    apiToken = env.SIMULATOR_API_TOKEN,
    persistenceStatus = () => "disabled",
    sessions = createSessionStore(),
    panelDir,
}: AppDependencies): express.Express {
    const app = express()

    // Esta CSP vale para a API. Os arquivos do painel trocam o cabeçalho pela
    // deles, em `servePanel`.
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
    app.use(requirePanelOrigin(env.CORS_ORIGIN))
    app.use(cors({ origin: env.CORS_ORIGIN }))
    // Só na API: os arquivos do painel não contam no limite.
    app.use("/api", createApiRateLimiter())
    app.use(express.json())

    // Falha de gravação não muda o 200: o simulador segue enviando leituras, e
    // um código de erro o marcaria como fora do ar.
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", persistence: persistenceStatus() })
    })

    // Fora os arquivos do painel, só /health e o login dispensam credencial.
    const guard = createTokenGuard(apiToken)
    const authenticate = requireAccess(guard, sessions)
    app.use("/api/session", sessionRoutes(guard, sessions))
    app.get("/api/broker/info", authenticate, (_req, res) => {
        res.json({ host: "localhost", port: env.BROKER_PORT })
    })
    app.use("/api/networks", authenticate, networksRoutes(store, engine))
    app.use("/api/devices", authenticate, devicesRoutes(store, engine))
    app.use("/api/status", authenticate, statusRoutes(store, sessions))
    app.use(servePanel(panelDir))

    // Express 5 encaminha exceções síncronas e rejeições de handlers async para
    // cá, sem try/catch em cada rota.
    app.use(errorHandler)

    return app
}
