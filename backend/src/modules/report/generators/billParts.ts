import type { GroupABreakdown } from "@/modules/consumption/billing/billing.types.js"

/** Uma parcela da conta do Grupo A. */
export interface BillPart {
    key: "OFF_PEAK" | "PEAK" | "DEMAND" | "OVERAGE" | "FLAG" | "REACTIVE" | "TAXES" | "LIGHTING"
    /** Nome na tabela. */
    label: string
    /** Nome como entra numa frase. */
    subject: string
    brl: number
}

/**
 * As parcelas da conta que têm valor, da maior para a menor.
 *
 * @param breakdown - Decomposição calculada pelo módulo de consumo.
 * @returns As parcelas.
 */
export function billParts(breakdown: GroupABreakdown): BillPart[] {
    const energy = (post: "PEAK" | "OFF_PEAK") =>
        breakdown.energyByPost.find((item) => item.post === post)?.brl ?? 0
    const part = (key: BillPart["key"], label: string, subject: string, brl: number) => ({
        key,
        label,
        subject,
        brl,
    })
    return [
        part("OFF_PEAK", "Consumo fora de ponta", "o consumo fora de ponta", energy("OFF_PEAK")),
        part("PEAK", "Consumo na ponta", "o consumo na ponta", energy("PEAK")),
        part("DEMAND", "Demanda", "a demanda", breakdown.demandBrl),
        part(
            "OVERAGE",
            "Ultrapassagem de demanda",
            "a ultrapassagem de demanda",
            breakdown.ultrapassagemBrl,
        ),
        part("FLAG", "Bandeira tarifária", "a bandeira tarifária", breakdown.flagBrl),
        part(
            "REACTIVE",
            "Energia reativa excedente",
            "a energia reativa excedente",
            breakdown.ereBrl,
        ),
        part("TAXES", "Tributos (PIS, COFINS e ICMS)", "os tributos", breakdown.taxesBrl),
        part(
            "LIGHTING",
            "Iluminação pública (CIP)",
            "a iluminação pública",
            breakdown.publicLightingFeeBrl,
        ),
    ]
        .filter((item) => item.brl > 0)
        .sort((a, b) => b.brl - a.brl)
}
