/** Situação da ingestão de leituras, publicada para o monitor de disponibilidade. */
export interface IngestionHealth {
    status: "ok" | "degraded"
    // null enquanto nada foi gravado desde o boot.
    lastReadingAgeSeconds: number | null
}

export interface IngestionHealthInput {
    now: Date
    startedAt: Date
    lastPersistedAt: Date | null
    monitoredMeters: number
    staleAfterSeconds: number
}

/**
 * Diz se a ingestão está parada: há medidor do qual esperar leitura e nada é
 * gravado há mais que o limiar. Mede a gravação, e não a chegada, para também
 * acusar o caso em que a amostra chega e o banco a recusa. Antes da primeira
 * gravação, o prazo conta a partir do boot.
 */
export function evaluateIngestionHealth({
    now,
    startedAt,
    lastPersistedAt,
    monitoredMeters,
    staleAfterSeconds,
}: IngestionHealthInput): IngestionHealth {
    const secondsSince = (instant: Date) => Math.floor((now.getTime() - instant.getTime()) / 1000)

    const silentFor = secondsSince(lastPersistedAt ?? startedAt)
    const stalled = monitoredMeters > 0 && silentFor > staleAfterSeconds

    return {
        status: stalled ? "degraded" : "ok",
        lastReadingAgeSeconds: lastPersistedAt ? secondsSince(lastPersistedAt) : null,
    }
}
