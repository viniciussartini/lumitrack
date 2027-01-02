import type { Request, Response, NextFunction } from "express"
import type { MeterService } from "@/modules/meter/meter.service.js"
import type { AuthenticatedRequest } from "@/shared/middlewares/authenticate.js"
import { logger } from "@/shared/logger/logger.js"
import { scheduleReconnect } from "@/modules/iot/iot-worker/protocols/reconnectBackoff.js"
import type { MeterConnectionConfig } from "@/modules/iot/iot-worker/IoTConnectionManager.js"

/** Quem abre e mantém a conexão de um medidor com o equipamento. */
export interface MeterConnections {
    start: (config: MeterConnectionConfig) => Promise<void>
    restart: (config: MeterConnectionConfig) => Promise<void>
}

/**
 * Camada HTTP de medidores — delega toda a regra a {@link MeterService} e,
 * após criar/atualizar, dispara em segundo plano a atualização da
 * conexão IoT real, sem bloquear a resposta.
 */
export class MeterController {
    private readonly latestRefresh = new Map<string, symbol>()

    /**
     * @param meterService - Serviço de medidores, composto manualmente nas rotas do módulo.
     * @param onMeterCreated - Aviso de medidor criado, com o dono dele.
     * @param connections - Sem ele (testes), nenhuma conexão é aberta.
     */
    constructor(
        private readonly meterService: MeterService,
        private readonly onMeterCreated: (userId: string) => void = () => {},
        private readonly connections?: MeterConnections,
    ) {}

    // Fora do ciclo da resposta: falha de conexão não pode impedir o cadastro.
    // A atualização mais nova de um medidor abandona as tentativas da anterior.
    private refreshConnection(meterId: string, action: keyof MeterConnections): void {
        const { connections } = this
        if (!connections) return

        const generation = Symbol()
        this.latestRefresh.set(meterId, generation)
        const isStopped = () => this.latestRefresh.get(meterId) !== generation
        const connect = async () => {
            const config = await this.meterService.getConnectionConfig(meterId)
            if (config && !isStopped()) await connections[action](config)
        }

        // Sem captura, a rejeição encerraria o processo.
        connect().catch((err: unknown) => {
            logger.error({ meterId, err }, "Falha ao atualizar a conexão do medidor")
            scheduleReconnect({ meterId, moduleTag: "meter", reconnect: connect, isStopped })
        })
    }

    /**
     * `POST /api/meters` — cria o medidor e, em segundo plano, inicia a
     * conexão IoT real com a configuração recém-criada.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id: userId, isDemo } = (req as AuthenticatedRequest).user
            const meter = await this.meterService.create(userId, req.body, isDemo)
            this.onMeterCreated(userId)

            this.refreshConnection(meter.id, "start")

            res.status(201).json({ status: "success", data: meter })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `GET /api/meters?page=&pageSize=` — lista paginada dos medidores do
     * usuário autenticado.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async findAll(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id: userId } = (req as AuthenticatedRequest).user
            const result = await this.meterService.findAll(userId, req.query)
            res.status(200).json({ status: "success", data: result })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `GET /api/meters/by-target?targetType=&targetId=` — medidor vinculado
     * a um alvo específico (property/area/device) do usuário autenticado.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async findByTarget(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id: userId } = (req as AuthenticatedRequest).user
            const meter = await this.meterService.findByTargetQuery(userId, req.query)
            res.status(200).json({ status: "success", data: meter })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `GET /api/meters/:id` — detalhe de um medidor do usuário autenticado.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async findById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id } = req.params as { id: string }
            const { id: userId } = (req as AuthenticatedRequest).user
            const meter = await this.meterService.findById(id, userId)
            res.status(200).json({ status: "success", data: meter })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `PUT /api/meters/:id` — atualiza o medidor e, em segundo plano,
     * reinicia a conexão IoT com a configuração atualizada.
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async update(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id } = req.params as { id: string }
            const { id: userId, isDemo } = (req as AuthenticatedRequest).user
            const meter = await this.meterService.update(id, userId, req.body, isDemo)

            // Reinicia a conexão com os dados atualizados — se o protocolo ou
            // os parâmetros mudaram, a conexão antiga precisa cair e uma nova
            // subir com a config nova.
            this.refreshConnection(meter.id, "restart")

            res.status(200).json({ status: "success", data: meter })
        } catch (error) {
            next(error)
        }
    }

    /**
     * `DELETE /api/meters/:id` — remove o medidor. A conexão IoT é encerrada
     * pelo mesmo caminho das exclusões em cascata (`removeDeletedMeters`).
     *
     * @param req - Requisição HTTP Express.
     * @param res - Resposta HTTP Express.
     * @param next - Encaminha erros ao middleware central de tratamento.
     */
    async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { id } = req.params as { id: string }
            const { id: userId } = (req as AuthenticatedRequest).user
            await this.meterService.delete(id, userId)

            res.status(204).send()
        } catch (error) {
            next(error)
        }
    }
}
