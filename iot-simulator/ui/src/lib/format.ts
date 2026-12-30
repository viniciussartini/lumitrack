/**
 * @param value Número.
 * @param digits Casas decimais.
 * @returns O número no formato pt-BR.
 */
export function formatNumber(value: number, digits = 0): string {
    return value.toLocaleString("pt-BR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    })
}

/**
 * @param watts Potência ativa.
 * @returns A potência com a unidade, em kW a partir de 1.000 W.
 */
export function formatPower(watts: number): string {
    return watts >= 1000 ? `${formatNumber(watts / 1000, 2)} kW` : `${formatNumber(watts)} W`
}

/**
 * @param milliseconds Tempo que falta.
 * @returns O tempo em minutos e segundos.
 */
export function formatRemaining(milliseconds: number): string {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
    if (seconds < 60) return `${seconds} s`
    return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

/**
 * @param text Texto.
 * @returns O texto com a primeira letra maiúscula.
 */
export function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1)
}
