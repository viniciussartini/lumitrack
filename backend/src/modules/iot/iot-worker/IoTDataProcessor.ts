/**
 * IoTDataProcessor — orquestrador central do pipeline de dados IoT
 *
 * Este componente é o "intérprete" entre o mundo físico e o mundo da aplicação.
 * Ele vive entre o IoTConnectionManager (que fala com os medidores) e o
 * MinuteBuffer (que acumula os dados em memória).
 *
 * Fluxo de dados:
 *   Medidor → IConnection.onData → IoTConnectionManager.dataHandler
 *          → IoTDataProcessor.process → MinuteBuffer.add
 *          → listeners (SSE, AlertEvaluator)
 *
 * O payload é uma leitura elétrica instantânea (~1/s): `{ deviceTimestamp?,
 * voltage, current, powerW, powerFactor, ...grandezas por fase opcionais }`
 * — não um incremento de kWh pronto. A energia do intervalo é calculada aqui
 * no backend a partir da potência e do tempo decorrido desde a amostra
 * anterior — o timestamp OFICIAL da leitura é sempre o momento de
 * recebimento (`new Date()`), nunca o `deviceTimestamp` do payload, que é só
 * metadado de diagnóstico (log).
 *
 * Por que não lançar exceções aqui? Porque este código roda em um loop
 * assíncrono de background, fora do ciclo request/response do Express.
 * Uma exceção não capturada aqui derrubaria o processo inteiro.
 * A estratégia "log and discard" é a correta para workers de longa duração.
 */
import type { IoTConnectionManager } from "@/modules/iot/iot-worker/IoTConnectionManager.js"
import { MinuteBuffer } from "@/modules/iot/iot-worker/MinuteBuffer.js"
import {
    OPTIONAL_ELECTRICAL_FIELD_MAP,
    type OptionalElectricalFields,
} from "@/modules/meter/meter-reading-optional-fields.js"
import { logger } from "@/shared/logger/logger.js"

const log = logger.child({ module: "IoTProcessor" })

// Δt (segundos entre duas amostras consecutivas do mesmo medidor) é limitado
// a este teto. Um gap maior indica medidor silencioso (reconexão, queda de
// rede) — nesse caso não "inventamos" energia para o período sem amostra;
// a amostra seguinte só reinicia o relógio (deltaSeconds = 0 nessa leitura).
const MAX_SAMPLE_INTERVAL_SECONDS = 5

export interface MeterReadingSample extends OptionalElectricalFields {
    meterId: string
    voltage: number
    current: number
    powerW: number
    powerFactor: number
    receivedAt: Date
}

// Listener genérico de amostras processadas. Usado pela rota SSE (evento
// "reading") e pelo AlertEvaluator, sem precisar mudar a API pública do
// processor.
export type SampleListener = (sample: MeterReadingSample) => void

// Campos brutos opcionais por fase (ADR-0022) — `voltageUnbalance` não entra
// aqui: é sempre calculado neste processor a partir das 3 fases de tensão da
// própria amostra, nunca aceito vindo do medidor.
type RawOptionalFields = Omit<OptionalElectricalFields, "voltageUnbalance">

interface RawReadingPayload extends RawOptionalFields, Record<string, unknown> {
    deviceTimestamp?: string
    voltage: number
    current: number
    powerW: number
    powerFactor: number
}

// Tetos de plausibilidade física — nenhum tem origem numa norma, são só uma
// margem generosa acima do maior valor esperado numa instalação
// residencial/comercial (Grupo B), para pegar erro grosseiro de leitura
// (unidade errada, overflow de registrador, ruído) sem rejeitar instalação
// legítima. Grupo A de grande porte pode exigir revisão.
const MAX_PLAUSIBLE_VOLTAGE = 500 // V — cobre 127/220/380V com margem
const MAX_PLAUSIBLE_CURRENT = 2000 // A
const MAX_PLAUSIBLE_POWER_W = 1_000_000 // 1 MW — também usado para var/VA por fase
const MAX_PLAUSIBLE_THD_PERCENT = 100 // % — THD acima disso é erro de leitura, não distorção real
const MIN_PLAUSIBLE_FREQUENCY_HZ = 45
const MAX_PLAUSIBLE_FREQUENCY_HZ = 65

// Agrupamento das grandezas por fase por faixa de plausibilidade — evita
// repetir a mesma checagem 15 vezes (3 fases × 5 grandezas com teto simples,
// fora frequência e fator de potência, que têm faixa própria).
const VOLTAGE_LIKE_FIELDS = ["voltagePhaseA", "voltagePhaseB", "voltagePhaseC"] as const
const CURRENT_LIKE_FIELDS = ["currentPhaseA", "currentPhaseB", "currentPhaseC"] as const
// Ativa e aparente são sempre >= 0 (magnitude de potência importada/módulo
// de S). Reativa fica de fora deste grupo — ao contrário das outras, ela
// carrega sinal (ver `REACTIVE_POWER_FIELD` abaixo).
const ACTIVE_POWER_LIKE_FIELDS = [
    "activePowerPhaseA",
    "activePowerPhaseB",
    "activePowerPhaseC",
    "apparentPowerVa",
] as const
// Potência reativa é convencionalmente reportada COM sinal (positivo =
// indutivo/atrasado, negativo = capacitivo/adiantado) — uma instalação com
// banco de capacitores sobrecompensado tem var negativo em regime normal,
// não é erro de leitura.
const REACTIVE_POWER_FIELD = "reactivePowerVar"
const POWER_FACTOR_LIKE_FIELDS = [
    "powerFactorPhaseA",
    "powerFactorPhaseB",
    "powerFactorPhaseC",
] as const
const THD_LIKE_FIELDS = [
    "thdVoltagePhaseA",
    "thdVoltagePhaseB",
    "thdVoltagePhaseC",
    "thdCurrentPhaseA",
    "thdCurrentPhaseB",
    "thdCurrentPhaseC",
] as const

function isFiniteInRange(value: unknown, max: number): value is number {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max
}

function isFiniteInSignedRange(value: unknown, max: number): value is number {
    return typeof value === "number" && Number.isFinite(value) && value >= -max && value <= max
}

// Campo ausente (`undefined`, ou `null` — JSON não tem `undefined`, e é
// assim que um firmware costuma reportar "grandeza não medida") é sempre
// válido: a grandeza opcional simplesmente não é reportada por este medidor,
// e o sistema aceita medidores que não medem todas as grandezas. Campo
// presente com valor implausível invalida a amostra inteira, mesmo
// tratamento já dado às 4 grandezas obrigatórias.
function isAbsent(value: unknown): boolean {
    return value === undefined || value === null
}

function isFiniteInRangeOrAbsent(value: unknown, max: number): boolean {
    return isAbsent(value) || isFiniteInRange(value, max)
}

function isFiniteInSignedRangeOrAbsent(value: unknown, max: number): boolean {
    return isAbsent(value) || isFiniteInSignedRange(value, max)
}

function isPowerFactorOrAbsent(value: unknown): boolean {
    return isAbsent(value) || (typeof value === "number" && value >= 0 && value <= 1)
}

function isFrequencyOrAbsent(value: unknown): boolean {
    return (
        isAbsent(value) ||
        (typeof value === "number" &&
            Number.isFinite(value) &&
            value >= MIN_PLAUSIBLE_FREQUENCY_HZ &&
            value <= MAX_PLAUSIBLE_FREQUENCY_HZ)
    )
}

type FieldCheck = readonly [field: string, isValid: (value: unknown) => boolean]

function checksFor(fields: readonly string[], isValid: (value: unknown) => boolean): FieldCheck[] {
    return fields.map((field) => [field, isValid])
}

// Um verificador por grandeza aceita, para o registro de uma leitura recusada
// apontar quais falharam sem repetir o conteúdo recebido.
const FIELD_CHECKS: readonly FieldCheck[] = [
    ["voltage", (value) => isFiniteInRange(value, MAX_PLAUSIBLE_VOLTAGE)],
    ["current", (value) => isFiniteInRange(value, MAX_PLAUSIBLE_CURRENT)],
    ["powerW", (value) => isFiniteInRange(value, MAX_PLAUSIBLE_POWER_W)],
    ["powerFactor", (value) => isFiniteInRange(value, 1)],
    ...checksFor(VOLTAGE_LIKE_FIELDS, (value) =>
        isFiniteInRangeOrAbsent(value, MAX_PLAUSIBLE_VOLTAGE),
    ),
    ...checksFor(CURRENT_LIKE_FIELDS, (value) =>
        isFiniteInRangeOrAbsent(value, MAX_PLAUSIBLE_CURRENT),
    ),
    ...checksFor(ACTIVE_POWER_LIKE_FIELDS, (value) =>
        isFiniteInRangeOrAbsent(value, MAX_PLAUSIBLE_POWER_W),
    ),
    [REACTIVE_POWER_FIELD, (value) => isFiniteInSignedRangeOrAbsent(value, MAX_PLAUSIBLE_POWER_W)],
    ...checksFor(POWER_FACTOR_LIKE_FIELDS, isPowerFactorOrAbsent),
    ...checksFor(THD_LIKE_FIELDS, (value) =>
        isFiniteInRangeOrAbsent(value, MAX_PLAUSIBLE_THD_PERCENT),
    ),
    ["frequencyHz", isFrequencyOrAbsent],
]

function findInvalidFields(raw: Record<string, unknown>): string[] {
    return FIELD_CHECKS.filter(([field, isValid]) => !isValid(raw[field])).map(([field]) => field)
}

function isValidPayload(raw: Record<string, unknown>): raw is RawReadingPayload {
    return findInvalidFields(raw).length === 0
}

/**
 * Desequilíbrio de tensão (%) pela definição NEMA — maior desvio de uma fase
 * em relação à média das três, dividido pela própria média. Só calculável
 * com as 3 fases simultaneamente na mesma amostra (ADR-0022); qualquer fase
 * ausente deixa o desequilíbrio ausente também, em vez de estimado com dado
 * parcial.
 *
 * @param phaseA - Tensão da fase A.
 * @param phaseB - Tensão da fase B.
 * @param phaseC - Tensão da fase C.
 * @returns O desequilíbrio em percentual, ou `undefined` se faltar alguma fase.
 */
function computeVoltageUnbalance(
    phaseA: number | undefined,
    phaseB: number | undefined,
    phaseC: number | undefined,
): number | undefined {
    if (phaseA === undefined || phaseB === undefined || phaseC === undefined) return undefined

    const average = (phaseA + phaseB + phaseC) / 3
    if (average === 0) return 0

    const maxDeviation = Math.max(
        Math.abs(phaseA - average),
        Math.abs(phaseB - average),
        Math.abs(phaseC - average),
    )
    return (maxDeviation / average) * 100
}

/**
 * Extrai só as 21 grandezas opcionais conhecidas (ADR-0022) do payload bruto
 * já validado — nunca um rest-spread do payload inteiro. O payload de um
 * dispositivo é dado não confiável (JSON livre, qualquer protocolo, sem
 * schema): um `...rest` copiaria também qualquer outra chave presente —
 * `meterId`, `energyKwh`, `deltaSeconds` — permitindo a um dispositivo
 * forjar campos que o servidor calcula (leitura roteada para outro medidor
 * via `sample.meterId` sobrescrito, ou energia registrada adulterada via
 * `energyKwh`). `voltageUnbalance` fica de fora por ser sempre calculado
 * aqui, nunca aceito do medidor. Um valor presente mas não numérico (já
 * deveria ter sido rejeitado por `isValidPayload`, mas a função é
 * defensiva) é tratado como ausente, não copiado.
 *
 * @param raw Payload já validado por `isValidPayload`.
 * @returns Só os campos opcionais conhecidos, com valor numérico.
 */
function extractOptionalFields(raw: Record<string, unknown>): RawOptionalFields {
    const result: Record<string, number> = {}
    for (const [field] of OPTIONAL_ELECTRICAL_FIELD_MAP) {
        if (field === "voltageUnbalance") continue
        const value = raw[field]
        if (typeof value === "number") {
            result[field] = value
        }
    }
    return result as RawOptionalFields
}

/**
 * Recebe o dado bruto de qualquer protocolo, descarta o que não é plausível, calcula a
 * energia do intervalo e alimenta o buffer e os ouvintes.
 */
export class IoTDataProcessor {
    // Buffer compartilhado — singleton por natureza, pois o processor também é
    // instanciado uma única vez no server.ts.
    readonly buffer = new MinuteBuffer()

    // Instante da última amostra válida recebida de cada medidor — usado para
    // calcular Δt. Ausência de entrada = primeira amostra (ou o medidor não
    // reporta há tempo suficiente para ter sido limpo — não há necessidade de
    // limpar essa Map explicitamente: o volume é limitado ao nº de medidores
    // ativos, não ao nº de leituras).
    private readonly lastSampleAt = new Map<string, Date>()

    // Medidores cuja última leitura foi recusada: só a primeira da sequência é
    // avisada, para um medidor com defeito não inundar o log.
    private readonly rejecting = new Set<string>()

    // Listeners de amostras processadas — cada cliente SSE conectado a
    // GET /api/iot/stream adiciona um listener aqui.
    private readonly listeners = new Set<SampleListener>()

    /**
     * @param manager - Fonte das amostras.
     */
    constructor(private readonly manager: IoTConnectionManager) {}

    /**
     * Registra o processor no manager e começa a receber dados.
     * Deve ser chamado uma única vez no boot do servidor, após o manager
     * ter restaurado as conexões do banco.
     */
    start(): void {
        this.manager.onData((meterId, rawData) => {
            this.process(meterId, rawData)
        })
    }

    /**
     * Ids dos medidores com leitura guardada em memória.
     *
     * @returns Os ids.
     */
    bufferedMeterIds(): string[] {
        return this.buffer.meterIds()
    }

    /**
     * Descarta o estado em memória de um medidor excluído.
     *
     * @param meterId - Medidor excluído.
     */
    forget(meterId: string): void {
        this.lastSampleAt.delete(meterId)
        this.rejecting.delete(meterId)
        this.buffer.discard(meterId)
    }

    private logRejected(meterId: string, rawData: Record<string, unknown>): void {
        const level = this.rejecting.has(meterId) ? "debug" : "warn"
        this.rejecting.add(meterId)
        log[level](
            { meterId, invalidFields: findInvalidFields(rawData) },
            "Leitura inválida descartada",
        )
    }

    /**
     * Processa um payload bruto recebido de qualquer protocolo.
     * Valida os campos elétricos, calcula a energia do intervalo, atualiza o
     * buffer e notifica os listeners registrados.
     *
     * @param meterId - Medidor de origem.
     * @param rawData - Conteúdo recebido, ainda não validado.
     */
    private process(meterId: string, rawData: Record<string, unknown>): void {
        if (!isValidPayload(rawData)) {
            this.logRejected(meterId, rawData)
            return
        }
        this.rejecting.delete(meterId)

        const { voltage, current, powerW, powerFactor, deviceTimestamp } = rawData
        const optionalRaw = extractOptionalFields(rawData)
        const receivedAt = new Date()

        const lastAt = this.lastSampleAt.get(meterId)
        this.lastSampleAt.set(meterId, receivedAt)

        // Sem amostra anterior (primeira leitura deste medidor, ou após um
        // gap silencioso) — não há Δt confiável, então não acumulamos
        // energia; esta leitura só inicializa o relógio para a próxima.
        let deltaSeconds = 0
        let energyKwh = 0

        if (lastAt) {
            const rawDeltaSeconds = (receivedAt.getTime() - lastAt.getTime()) / 1000
            deltaSeconds = Math.max(0, Math.min(rawDeltaSeconds, MAX_SAMPLE_INTERVAL_SECONDS))
            energyKwh = (powerW * deltaSeconds) / 3_600_000
        }

        const voltageUnbalance = computeVoltageUnbalance(
            optionalRaw.voltagePhaseA,
            optionalRaw.voltagePhaseB,
            optionalRaw.voltagePhaseC,
        )

        this.buffer.add(meterId, {
            energyKwh,
            voltage,
            current,
            powerW,
            powerFactor,
            deltaSeconds,
            ...optionalRaw,
            voltageUnbalance,
        })

        if (deviceTimestamp !== undefined) {
            log.debug({ meterId, deviceTimestamp, receivedAt }, "Leitura recebida")
        }

        const sample: MeterReadingSample = {
            meterId,
            voltage,
            current,
            powerW,
            powerFactor,
            receivedAt,
            ...optionalRaw,
            voltageUnbalance,
        }

        // Iterar sobre um Set é seguro mesmo se um listener for removido
        // durante a iteração — o Set cria um snapshot estável.
        for (const listener of this.listeners) {
            try {
                listener(sample)
            } catch (err) {
                // Um listener quebrado não deve interromper os demais.
                log.error({ err }, "Erro em listener de leitura")
            }
        }
    }

    /**
     * Adiciona um listener de amostras processadas. Retorna uma função de
     * cleanup para remover o listener (ex.: ao desconectar o cliente SSE).
     *    const unsubscribe = processor.addSampleListener(handler)
     *    req.on("close", unsubscribe)
     *
     * @param listener - Recebe cada amostra válida.
     * @returns Função que remove o ouvinte.
     */
    addSampleListener(listener: SampleListener): () => void {
        this.listeners.add(listener)
        return () => {
            this.listeners.delete(listener)
        }
    }

    /**
     * @returns Quantos ouvintes estão registrados.
     */
    activeListenerCount(): number {
        return this.listeners.size
    }
}
