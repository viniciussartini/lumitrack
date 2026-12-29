import { DAY_MINUTES } from "@/lib/time"
import type { Span } from "@/lib/day"

const percent = (minutes: number) => `${((minutes * 100) / DAY_MINUTES).toFixed(3)}%`

interface DayStripProps {
    spans: Span[]
    label: string
    /** Minuto atual; sem ele, o dia é um exemplo e todo trecho aparece cheio. */
    nowMinutes?: number
    empty?: string
}

// Divide o trecho em curso entre o que já passou e o que falta.
function segments(spans: Span[], now: number) {
    return spans.flatMap(([start, end]) => {
        const parts: { kind: "ja" | "vai"; start: number; end: number }[] = []
        if (start < now) parts.push({ kind: "ja", start, end: Math.min(end, now) })
        if (end > now) parts.push({ kind: "vai", start: Math.max(start, now), end })
        return parts
    })
}

/** Faixa de 24 horas com os trechos em que a carga fica ligada. */
export function DayStrip({ spans, label, nowMinutes, empty }: DayStripProps) {
    return (
        <div className="dia" role="img" aria-label={label}>
            {[25, 50, 75].map((left) => (
                <i key={left} className="q" style={{ left: `${left}%` }} />
            ))}
            {segments(spans, nowMinutes ?? DAY_MINUTES).map(({ kind, start, end }) => (
                <i
                    key={`${kind}-${start}`}
                    className={`s ${kind}`}
                    style={{ left: percent(start), width: percent(end - start) }}
                />
            ))}
            {!spans.length && empty && <span className="nada">{empty}</span>}
            {nowMinutes !== undefined && (
                <i className="agora" style={{ left: percent(nowMinutes) }} />
            )}
        </div>
    )
}
