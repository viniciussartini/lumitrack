import { formatNumber } from "@/lib/format"
import type { FieldErrors } from "@/lib/schedule"
import type { DeviceParams, VirtualDevice } from "@/types"

export interface MeterForm {
    name: string
    topic: string
    nominalVoltage: string
    nominalPowerW: string
    powerFactorBase: string
    noiseAmplitudePercent: string
}

const NEW_METER_PARAMS = {
    nominalVoltage: 220,
    nominalPowerW: 1000,
    powerFactorBase: 0.92,
    noiseAmplitudePercent: 2,
}

/**
 * @param device Medidor em edição, ou nada ao adicionar.
 * @returns O formulário preenchido.
 */
export function toMeterForm(device?: VirtualDevice): MeterForm {
    const params = { ...NEW_METER_PARAMS, ...device?.params }
    return {
        name: device?.name ?? "",
        topic: device?.topic ?? "",
        nominalVoltage: String(params.nominalVoltage),
        nominalPowerW: String(params.nominalPowerW),
        powerFactorBase: String(params.powerFactorBase),
        noiseAmplitudePercent: String(params.noiseAmplitudePercent),
    }
}

const RANGES = [
    ["nominalVoltage", "A tensão", 1, 500],
    ["nominalPowerW", "A potência", 1, 1_000_000],
    ["powerFactorBase", "O fator de potência", 0.01, 1],
    ["noiseAmplitudePercent", "A variação", 0, 100],
] as const

function topicError(topic: string, others: VirtualDevice[]): string | undefined {
    if (!topic) return "Informe o tópico."
    if (/[#+\s]/.test(topic)) return "O tópico não pode ter espaço, # ou +."
    const user = others.find((other) => other.topic === topic)
    return user ? `Já está em uso por "${user.name}".` : undefined
}

/**
 * @param form Formulário.
 * @param others Os demais medidores, para o tópico não se repetir.
 * @returns As mensagens por campo.
 */
export function validateMeter(form: MeterForm, others: VirtualDevice[]): FieldErrors {
    const errors: FieldErrors = {}
    if (!form.name.trim()) errors["name"] = "Informe o nome do medidor."

    const topic = topicError(form.topic.trim(), others)
    if (topic) errors["topic"] = topic

    for (const [field, label, min, max] of RANGES) {
        const value = form[field].trim()
        if (value === "" || !(Number(value) >= min && Number(value) <= max)) {
            const digits = min % 1 ? 2 : 0
            errors[field] = `${label} vai de ${formatNumber(min, digits)} a ${formatNumber(max)}.`
        }
    }
    return errors
}

/**
 * @param form Formulário válido.
 * @returns O corpo a enviar ao simulador.
 */
export function toMeterInput(form: MeterForm) {
    const params: Partial<DeviceParams> = {
        nominalVoltage: Number(form.nominalVoltage),
        nominalPowerW: Number(form.nominalPowerW),
        powerFactorBase: Number(form.powerFactorBase),
        noiseAmplitudePercent: Number(form.noiseAmplitudePercent),
    }
    return { name: form.name.trim(), topic: form.topic.trim(), params }
}
