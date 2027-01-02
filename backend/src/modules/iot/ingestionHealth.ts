/** Situação da ingestão de leituras, publicada para o monitor de disponibilidade. */
export interface IngestionHealth {
    status: "ok" | "degraded"
    // null enquanto nada foi gravado desde o boot.
    lastReadingAgeSeconds: number | null
}

export interface IngestionHealthInput {
    now: Date
    // Quando passou a haver medidor monitorado; null se não há nenhum.
    monitoringSince: Date | null
    lastPersistedAt: Date | null
    monitoredMeters: number
    staleAfterSeconds: number
}

/**
 * Diz se a ingestão está parada: há medidor do qual esperar leitura e nada é
 * gravado há mais que o limiar. Mede a gravação, e não a chegada, para também
 * acusar o caso em que a amostra chega e o banco a recusa. O silêncio conta a
 * partir do mais recente entre a última gravação e o início do monitoramento,
 * para um período sem medidores não valer como parada.
 *
 * @param input - Instante atual e situação da ingestão.
 * @param input.now - Instante de referência.
 * @param input.monitoringSince - Desde quando há medidor monitorado.
 * @param input.lastPersistedAt - Última gravação aceita pelo banco.
 * @param input.monitoredMeters - Medidores dos quais se espera leitura.
 * @param input.staleAfterSeconds - Silêncio tolerado.
 * @returns A situação e o tempo em silêncio.
 */
export function evaluateIngestionHealth({
    now,
    monitoringSince,
    lastPersistedAt,
    monitoredMeters,
    staleAfterSeconds,
}: IngestionHealthInput): IngestionHealth {
    const secondsSince = (instant: Date) => Math.floor((now.getTime() - instant.getTime()) / 1000)

    const expectedSince =
        monitoringSince && lastPersistedAt && lastPersistedAt > monitoringSince
            ? lastPersistedAt
            : monitoringSince
    const stalled =
        monitoredMeters > 0 &&
        expectedSince !== null &&
        secondsSince(expectedSince) > staleAfterSeconds

    return {
        status: stalled ? "degraded" : "ok",
        lastReadingAgeSeconds: lastPersistedAt ? secondsSince(lastPersistedAt) : null,
    }
}
