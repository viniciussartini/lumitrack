import { logger } from "@/shared/logger.js"
import { serializeState } from "@/simulation/stateFile.js"
import type { ChangeEvent, SimulationStore } from "@/simulation/store.js"

export const RETRY_INTERVAL_MS = 30_000

export type PersistenceStatus = "ok" | "failing" | "disabled"

/**
 * Grava a configuração inteira a cada mudança, uma gravação por vez: o que
 * muda durante uma gravação entra na seguinte. Amostras não gravam nada.
 */
export class StatePersistence {
    private pending = false
    private failing = false
    private writing: Promise<void> | null = null
    private retryTimer: NodeJS.Timeout | null = null

    private readonly onChange = ({ reason }: ChangeEvent): void => {
        if (reason === "device-sample") return
        this.pending = true
        this.schedule()
    }

    /**
     * @param store Estado observado.
     * @param write Grava o conteúdo do arquivo, por inteiro.
     */
    constructor(
        private readonly store: SimulationStore,
        private readonly write: (content: string) => Promise<void>,
    ) {}

    /** Passa a gravar as mudanças do store. */
    start(): void {
        this.store.on("changed", this.onChange)
    }

    /** Para de observar e espera a gravação pendente terminar. */
    async stop(): Promise<void> {
        this.store.off("changed", this.onChange)
        if (this.pending) this.schedule()
        await this.writing
        this.cancelRetry()
    }

    /** @returns `"failing"` enquanto a última tentativa de gravar tiver falhado. */
    status(): PersistenceStatus {
        return this.failing ? "failing" : "ok"
    }

    private schedule(): void {
        // Começa numa microtarefa: `writing` já está preenchido quando
        // `writePending` chega ao `finally`, mesmo que falhe de imediato.
        this.writing ??= Promise.resolve().then(() => this.writePending())
    }

    private async writePending(): Promise<void> {
        try {
            while (this.pending) {
                this.pending = false
                await this.write(serializeState(this.store))
                this.failing = false
                this.cancelRetry()
            }
        } catch (error) {
            this.pending = true
            this.failing = true
            logger.error({ err: error }, "[Configuração] Falha ao gravar. Nova tentativa em 30 s.")
            this.retryLater()
        } finally {
            this.writing = null
        }
    }

    private retryLater(): void {
        this.cancelRetry()
        this.retryTimer = setTimeout(() => this.schedule(), RETRY_INTERVAL_MS)
    }

    private cancelRetry(): void {
        if (!this.retryTimer) return
        clearTimeout(this.retryTimer)
        this.retryTimer = null
    }
}
