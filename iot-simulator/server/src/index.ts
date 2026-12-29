import { env } from "@/config/env.js"
import { logger } from "@/shared/logger.js"
import { createBroker } from "@/broker/broker.js"
import { createInternalPublisher } from "@/mqtt/internalPublisher.js"
import { SimulationStore } from "@/simulation/store.js"
import { SimulationEngine } from "@/simulation/simulationEngine.js"
import { openConfiguration, startDevices } from "@/simulation/startup.js"
import { createApp } from "@/api/app.js"
import { formatListenAddress } from "@/shared/listenAddress.js"

async function main(): Promise<void> {
    const credentials = { username: env.BROKER_USERNAME, password: env.BROKER_PASSWORD }

    // Antes de o broker abrir: quem se conecta já encontra a configuração no lugar.
    const store = new SimulationStore()
    const configuration = await openConfiguration(store, env.SIMULATOR_STATE_FILE)

    const broker = createBroker(credentials)
    await broker.start(env.BROKER_PORT, env.BROKER_HOST)

    const publisher = createInternalPublisher(
        `mqtt://${env.BROKER_HOST}:${env.BROKER_PORT}`,
        credentials,
    )
    await publisher.connect()

    const engine = new SimulationEngine(store, publisher)
    engine.startEngine()

    startDevices(store, engine, {
        restored: configuration.restored,
        demoBootstrap: env.DEMO_BOOTSTRAP_ENABLED,
    })

    const app = createApp({ store, engine, persistenceStatus: () => configuration.status() })
    const server = app.listen(env.API_PORT, env.API_HOST, () => {
        logger.info(`API de controle em http://${formatListenAddress(server.address())}`)
    })

    let shuttingDown = false

    async function shutdown(signal: string): Promise<void> {
        if (shuttingDown) return
        shuttingDown = true

        logger.info(`Sinal ${signal} recebido. Encerrando simulador...`)
        engine.stopEngine()
        // Antes de fechar o servidor, que pode esperar um stream aberto até o
        // Docker encerrar o processo à força.
        await configuration.close()
        await publisher.disconnect()
        await new Promise<void>((resolve) => server.close(() => resolve()))
        await broker.stop()
        logger.info("Simulador encerrado.")
        process.exit(0)
    }

    process.on("SIGTERM", () => {
        void shutdown("SIGTERM")
    })
    process.on("SIGINT", () => {
        void shutdown("SIGINT")
    })
}

void main()
