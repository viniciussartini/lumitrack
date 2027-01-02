// ─────────────────────────────────────────────────────────────────────────────
// IoTConnectionManager — singleton que gerencia o ciclo de vida das conexões
//
// Analogia: pensa nessa classe como a central telefônica de um prédio.
// Ela não faz ligações — ela sabe quais ramais estão ativos, conecta novos
// ramais quando pedido, desliga ramais que não são mais necessários, e
// garante que não existam duas ligações para o mesmo ramal ao mesmo tempo.
//
// Por que singleton? Porque todo o processo Node.js deve compartilhar
// o mesmo mapa de conexões ativas. Se cada requisição criasse sua própria
// instância do manager, conexões duplicadas seriam abertas para o mesmo
// medidor — desperdiçando recursos e causando conflitos.
//
// Separação de responsabilidades:
//   - MeterService (módulo de negócio): CRUD dos medidores no banco
//   - IoTConnectionManager (worker): gerencia conexões reais em memória
//
// O service notifica o manager via start/stop/restart. O manager não toca
// no banco — só mantém o Map<meterId, IConnection> atualizado.
//
// A chave do Map é meterId, não deviceId — a config de conexão vem do
// Meter, que pode estar vinculado a Property, Area ou Device (não é 1:1
// com Device).
// ─────────────────────────────────────────────────────────────────────────────

import type { LookupFunction } from "net"
import type { IConnection } from "@/modules/iot/iot-worker/protocols/IConnection.js"
import type { IoTProtocol } from "@/generated/prisma/client.js"
import { logger } from "@/shared/logger/logger.js"
import {
    checkOutboundHost,
    createValidatedLookup,
    needsDnsValidation,
    resolveValidatedAddresses,
    type ValidatedDestinationOptions,
} from "@/shared/security/outboundHost.js"
import {
    mayUseSimulator,
    pointsToSimulator,
    reusingAddresses,
    SIMULATOR_REFUSED_MESSAGE,
} from "@/shared/security/simulatorHost.js"
import { env } from "@/config/env.js"
import { connectionConfigSchema } from "@/modules/iot/iot-worker/connectionConfigSchema.js"
import { scheduleReconnect } from "@/modules/iot/iot-worker/protocols/reconnectBackoff.js"

const log = logger.child({ module: "IoTManager" })
import { MqttConnection } from "@/modules/iot/iot-worker/protocols/MqttConnection.js"
import { ModbusTcpConnection } from "@/modules/iot/iot-worker/protocols/ModbusTcpConnection.js"
import { ModbusRtuConnection } from "@/modules/iot/iot-worker/protocols/ModbusRtuConnection.js"
import { EthernetIpConnection } from "@/modules/iot/iot-worker/protocols/EthernetIpConnection.js"
import { ProfibusConnection } from "@/modules/iot/iot-worker/protocols/ProfibusConnection.js"
import { ProfinetConnection } from "@/modules/iot/iot-worker/protocols/ProfinetConnection.js"
import { Rs232Connection } from "@/modules/iot/iot-worker/protocols/Rs232Connection.js"
import { Rs485Connection } from "@/modules/iot/iot-worker/protocols/Rs485Connection.js"

// Config de conexão de um medidor — subconjunto do MeterResponse do módulo
// meter, mantido aqui para não acoplar o worker ao módulo de negócio.
export interface MeterConnectionConfig {
    meterId: string
    protocol: IoTProtocol
    host: string | null
    port: number | null
    topic: string | null
    address: string | null
    extra: Record<string, unknown> | null
    // Ausente conta como conta comum: quem não informa o dono não usa o simulador.
    demoAccount?: boolean
}

// Com exactOptionalPropertyTypes: true, não podemos espalhar um valor
// possivelmente undefined num objeto cujo tipo não aceita undefined
// explícito — os helpers abaixo constroem cada config condicionalmente,
// só com os campos opcionais que de fato vieram definidos.
function withOptional<T, K extends keyof T>(target: T, key: K, value: T[K] | undefined): void {
    if (value !== undefined) {
        target[key] = value
    }
}

// Fora da rede da allowlist a conexão MQTT é sempre cifrada, porque a
// credencial do medidor passaria em claro; dentro dela, só a pedido.
function requiresTls(internal: boolean, requested: boolean | undefined): boolean {
    return !internal || requested === true
}

// Vale também nas reconexões do adaptador: o nome de um medidor de conta comum
// não pode passar a apontar para o simulador depois de validado.
function simulatorRefusal(demoAccount: boolean): ValidatedDestinationOptions {
    if (mayUseSimulator(demoAccount)) return {}
    return {
        refusal: async (host, addresses) => {
            const resolve = reusingAddresses(host, addresses)
            return (await pointsToSimulator(host, resolve)) ? SIMULATOR_REFUSED_MESSAGE : undefined
        },
    }
}

// Para os protocolos que só aceitam um endereço: resolve e valida a cada
// conexão, inclusive nas reconexões do próprio adaptador.
function withValidatedHost<T extends { host: string; resolveHost?: () => Promise<string> }>(
    config: T,
    destination: ValidatedDestinationOptions,
): T {
    const { host } = config
    if (needsDnsValidation(host, env.IOT_ALLOWED_HOSTS)) {
        config.resolveHost = async () =>
            (
                await resolveValidatedAddresses(host, env.IOT_ALLOWED_HOSTS, undefined, destination)
            )[0]
    }
    return config
}

// Sem cifra, o nome só pode resolver para a rede da allowlist, também nas
// reconexões.
function withValidatedLookup<T extends { host: string; tls?: boolean; lookup?: LookupFunction }>(
    config: T,
    destination: ValidatedDestinationOptions,
): T {
    if (needsDnsValidation(config.host, env.IOT_ALLOWED_HOSTS)) {
        config.lookup = createValidatedLookup(env.IOT_ALLOWED_HOSTS, undefined, {
            ...destination,
            requireInternal: !config.tls,
        })
    }
    return config
}

// `internal` diz se o destino fica na rede da allowlist.
function createConnection(config: MeterConnectionConfig, internal: boolean): IConnection {
    // Substitui os non-null assertions que existiam aqui — um Meter
    // restaurado do banco no boot (server.ts) não passa pela validação de
    // escrita (createMeterSchema/updateMeterSchema, módulo `meter`)
    // nenhuma vez; um registro corrompido ou desatualizado agora falha com
    // erro claro em vez de coagir `null` para `string` silenciosamente.
    const parsed = connectionConfigSchema.parse(config)
    const simulator = simulatorRefusal(config.demoAccount === true)

    switch (parsed.protocol) {
        case "MQTT": {
            const mqttConfig: ConstructorParameters<typeof MqttConnection>[0] = {
                meterId: parsed.meterId,
                host: parsed.host,
                port: parsed.port,
                topic: parsed.topic,
                tls: requiresTls(internal, parsed.extra?.tls),
            }
            withOptional(mqttConfig, "username", parsed.extra?.username)
            withOptional(mqttConfig, "password", parsed.extra?.password)

            return new MqttConnection(withValidatedLookup(mqttConfig, simulator))
        }

        case "MODBUS_TCP": {
            const modbusTcpConfig: ConstructorParameters<typeof ModbusTcpConnection>[0] = {
                meterId: parsed.meterId,
                host: parsed.host,
                port: parsed.port,
                address: parsed.address,
                currentAddress: parsed.extra.currentAddress,
                powerAddress: parsed.extra.powerAddress,
                powerFactorAddress: parsed.extra.powerFactorAddress,
            }
            withOptional(modbusTcpConfig, "pollingIntervalMs", parsed.extra.pollingIntervalMs)
            withOptional(modbusTcpConfig, "unitId", parsed.extra.unitId)

            return new ModbusTcpConnection(withValidatedHost(modbusTcpConfig, simulator))
        }

        case "MODBUS_RTU": {
            const modbusRtuConfig: ConstructorParameters<typeof ModbusRtuConnection>[0] = {
                meterId: parsed.meterId,
                address: parsed.address,
                voltageAddress: parsed.extra.voltageAddress,
                currentAddress: parsed.extra.currentAddress,
                powerAddress: parsed.extra.powerAddress,
                powerFactorAddress: parsed.extra.powerFactorAddress,
            }
            withOptional(modbusRtuConfig, "baudRate", parsed.extra.baudRate)
            withOptional(modbusRtuConfig, "pollingIntervalMs", parsed.extra.pollingIntervalMs)
            withOptional(modbusRtuConfig, "unitId", parsed.extra.unitId)

            return new ModbusRtuConnection(modbusRtuConfig)
        }

        case "ETHERNET_IP": {
            const ethernetConfig: ConstructorParameters<typeof EthernetIpConnection>[0] = {
                meterId: parsed.meterId,
                host: parsed.host,
                address: parsed.address,
                currentAddress: parsed.extra.currentAddress,
                powerAddress: parsed.extra.powerAddress,
                powerFactorAddress: parsed.extra.powerFactorAddress,
            }
            withOptional(ethernetConfig, "port", parsed.port ?? undefined)
            withOptional(ethernetConfig, "pollingIntervalMs", parsed.extra.pollingIntervalMs)

            return new EthernetIpConnection(withValidatedHost(ethernetConfig, simulator))
        }

        case "PROFIBUS": {
            const profibusConfig: ConstructorParameters<typeof ProfibusConnection>[0] = {
                meterId: parsed.meterId,
                address: parsed.address,
            }
            withOptional(profibusConfig, "slaveAddress", parsed.extra?.slaveAddress)
            withOptional(profibusConfig, "pollingIntervalMs", parsed.extra?.pollingIntervalMs)

            return new ProfibusConnection(profibusConfig)
        }

        case "PROFINET": {
            const profinetConfig: ConstructorParameters<typeof ProfinetConnection>[0] = {
                meterId: parsed.meterId,
                host: parsed.host,
                address: parsed.address,
                currentAddress: parsed.extra.currentAddress,
                powerAddress: parsed.extra.powerAddress,
                powerFactorAddress: parsed.extra.powerFactorAddress,
            }
            withOptional(profinetConfig, "port", parsed.port ?? undefined)
            withOptional(profinetConfig, "pollingIntervalMs", parsed.extra.pollingIntervalMs)
            withOptional(profinetConfig, "rack", parsed.extra.rack)
            withOptional(profinetConfig, "slot", parsed.extra.slot)

            return new ProfinetConnection(withValidatedHost(profinetConfig, simulator))
        }

        case "RS232": {
            const rs232Config: ConstructorParameters<typeof Rs232Connection>[0] = {
                meterId: parsed.meterId,
                address: parsed.address,
            }
            withOptional(rs232Config, "baudRate", parsed.extra?.baudRate)
            withOptional(rs232Config, "pollingIntervalMs", parsed.extra?.pollingIntervalMs)

            return new Rs232Connection(rs232Config)
        }

        case "RS485": {
            const rs485Config: ConstructorParameters<typeof Rs485Connection>[0] = {
                meterId: parsed.meterId,
                address: parsed.address,
            }
            withOptional(rs485Config, "baudRate", parsed.extra?.baudRate)
            withOptional(rs485Config, "pollingIntervalMs", parsed.extra?.pollingIntervalMs)

            return new Rs485Connection(rs485Config)
        }
    }
}

// Conexão ainda não estabelecida: enquanto existir, um start() repetido é
// ignorado e stop() a cancela.
interface PendingConnection {
    cancelled: boolean
}

/** Dono das conexões abertas: no máximo uma por medidor no processo inteiro. */
export class IoTConnectionManager {
    private readonly connections = new Map<string, IConnection>()
    private readonly pending = new Map<string, PendingConnection>()
    private dataHandler: ((meterId: string, data: Record<string, unknown>) => void) | null = null
    private firstMonitoredAt: Date | null = null

    private static instance: IoTConnectionManager | null = null
    private constructor() {}

    /**
     * Devolve a instância única, criando-a na primeira chamada.
     *
     * @returns O gerenciador do processo.
     */
    static getInstance(): IoTConnectionManager {
        if (!IoTConnectionManager.instance) {
            IoTConnectionManager.instance = new IoTConnectionManager()
        }
        return IoTConnectionManager.instance
    }

    /**
     * Define quem recebe as amostras de todas as conexões. Um novo registro substitui o
     * anterior.
     *
     * @param handler - Recebe o medidor e o dado bruto.
     */
    onData(handler: (meterId: string, data: Record<string, unknown>) => void): void {
        this.dataHandler = handler
    }

    // Revalida o destino (SSRF — A01) antes de conectar, não só na escrita
    // (MeterService): esta função é o funil de toda conexão aberta pelo manager,
    // inclusive a restauração no boot, de um medidor validado há meses. As
    // reconexões que o adaptador faz sozinho são cobertas pela resolução
    // validada que ele recebe.
    private async checkDestination(
        config: MeterConnectionConfig,
    ): Promise<{ internal: boolean } | null> {
        if (config.host === null) return { internal: true }

        const result = await checkOutboundHost(config.host, config.port, env.IOT_ALLOWED_HOSTS)
        // DNS ainda indisponível não é recusa de destino: vale tentar de novo.
        if (result.unresolved) {
            throw new Error(result.reason)
        }
        if (!result.allowed) {
            log.error(
                { meterId: config.meterId, host: config.host, reason: result.reason },
                "Conexão de saída recusada (SSRF)",
            )
        }
        return result.allowed ? { internal: result.internal === true } : null
    }

    /**
     * Conecta o medidor. Se a primeira tentativa falhar (broker ou dispositivo
     * ainda fora do ar), agenda outras com espera crescente até conectar ou até
     * stop(). Não rejeita em nenhum dos casos.
     *
     * @param config - Dados de conexão do medidor.
     */
    async start(config: MeterConnectionConfig): Promise<void> {
        const { meterId, protocol } = config
        if (this.connections.has(meterId) || this.pending.has(meterId)) {
            log.info({ meterId }, "Já está conectado ou conectando. Ignorando.")
            return
        }

        if (this.monitoredCount() === 0) this.firstMonitoredAt = new Date()
        const attempt: PendingConnection = { cancelled: false }
        this.pending.set(meterId, attempt)

        try {
            await this.tryConnect(config, attempt)
        } catch (err) {
            if (attempt.cancelled) return
            log.error({ meterId, err }, "Falha ao conectar")

            // PROFIBUS ainda não tem implementação: insistir só encheria o log.
            if (protocol === "PROFIBUS") {
                this.release(meterId, attempt)
                return
            }

            scheduleReconnect({
                meterId,
                moduleTag: "IoTManager",
                reconnect: () => this.tryConnect(config, attempt),
                isStopped: () => attempt.cancelled,
            })
        }
    }

    // Uma tentativa. Rejeita quando vale tentar de novo; resolve quando não há
    // mais o que fazer: conectou, foi cancelada ou foi recusada em definitivo.
    private async tryConnect(
        config: MeterConnectionConfig,
        attempt: PendingConnection,
    ): Promise<void> {
        const connection = await this.buildConnection(config, attempt)
        if (!connection || attempt.cancelled) {
            this.release(config.meterId, attempt)
            return
        }

        await connection.connect()

        // stop() pode ter chegado com o connect() em andamento.
        if (attempt.cancelled) {
            await connection.disconnect()
            return
        }

        this.release(config.meterId, attempt)
        this.connections.set(config.meterId, connection)
        log.info({ meterId: config.meterId, protocol: config.protocol }, "Conectado")
    }

    // null = destino proibido ou config inválida, que nenhuma espera resolve.
    private async buildConnection(
        config: MeterConnectionConfig,
        attempt: PendingConnection,
    ): Promise<IConnection | null> {
        const destination = await this.checkDestination(config)
        if (!destination) {
            return null
        }

        if (
            config.host !== null &&
            !mayUseSimulator(config.demoAccount === true) &&
            (await pointsToSimulator(config.host))
        ) {
            log.warn(
                { meterId: config.meterId },
                "Conexão ao simulador recusada: o medidor não é de conta de demonstração",
            )
            return null
        }

        let connection: IConnection
        try {
            connection = createConnection(config, destination.internal)
        } catch (err) {
            log.error(
                { meterId: config.meterId, protocol: config.protocol, err },
                "Config de conexão inválida — recusando iniciar",
            )
            return null
        }

        // Uma mensagem retida pelo broker pode chegar entre a assinatura e o
        // disconnect() de uma tentativa cancelada.
        connection.onData((data) => {
            if (!attempt.cancelled) this.dataHandler?.(config.meterId, data)
        })

        return connection
    }

    // Só remove a própria tentativa: depois de um restart() a entrada já é outra.
    private release(meterId: string, attempt: PendingConnection): void {
        if (this.pending.get(meterId) === attempt) {
            this.pending.delete(meterId)
        }
    }

    /**
     * Desconecta o medidor e cancela a tentativa de conexão que estiver pendente.
     *
     * @param meterId - Medidor.
     */
    async stop(meterId: string): Promise<void> {
        const attempt = this.pending.get(meterId)
        if (attempt) {
            attempt.cancelled = true
            this.pending.delete(meterId)
        }

        const connection = this.connections.get(meterId)

        if (!connection) {
            return
        }

        await connection.disconnect()
        this.connections.delete(meterId)
        log.info({ meterId }, "Desconectado")
    }

    /**
     * Reconecta um medidor cuja configuração mudou.
     *
     * @param config - Dados novos.
     */
    async restart(config: MeterConnectionConfig): Promise<void> {
        await this.stop(config.meterId)
        await this.start(config)
    }

    /**
     * @returns Quantas conexões estão abertas.
     */
    activeCount(): number {
        return this.connections.size
    }

    /**
     * Ids dos medidores conectados e dos que ainda tentam conectar.
     *
     * @returns Os ids, sem repetição.
     */
    monitoredIds(): string[] {
        return [...this.connections.keys(), ...this.pending.keys()]
    }

    /**
     * Medidores dos quais se espera leitura: os conectados e os que ainda tentam
     * conectar.
     *
     * @returns A contagem.
     */
    monitoredCount(): number {
        return this.connections.size + this.pending.size
    }

    /**
     * Desde quando há medidor monitorado sem interrupção; null se não há nenhum.
     *
     * @returns O início do monitoramento, ou `null`.
     */
    get monitoringSince(): Date | null {
        return this.monitoredCount() > 0 ? this.firstMonitoredAt : null
    }

    /**
     * Encerra todas as conexões, no desligamento do processo. A falha de uma não impede
     * as demais.
     */
    async stopAll(): Promise<void> {
        const meterIds = this.monitoredIds()
        await Promise.allSettled(meterIds.map((id) => this.stop(id)))
        log.info("Todas as conexões encerradas.")
    }
}
