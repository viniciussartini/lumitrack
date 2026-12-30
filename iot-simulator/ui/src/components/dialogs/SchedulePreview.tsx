import { useId } from "react"
import { DayStrip } from "@/components/device/DayStrip"
import { describeSpans } from "@/lib/day"
import { formatNumber } from "@/lib/format"
import { exampleDay, monthlyKwh, toSchedule, type ScheduleForm } from "@/lib/schedule"
import { clockAt, DAY_NAMES } from "@/lib/time"
import { usePanel } from "@/panel/context"

interface SchedulePreviewProps {
    form: ScheduleForm
    valid: boolean
    watts: number
}

function Example({ form, watts }: Omit<SchedulePreviewProps, "valid">) {
    const { now } = usePanel()
    const { weekday } = clockAt(now)
    const { ahead, spans } = exampleDay(form, weekday)
    const day = ahead ? DAY_NAMES[(weekday + ahead) % 7] : "hoje"

    return (
        <>
            <p>{`Exemplo de ${day}`}</p>
            <DayStrip spans={spans} label={`Acionamentos: ${describeSpans(spans)}.`} />
            <div className="horas" aria-hidden="true">
                {[0, 6, 12, 18, 24].map((hour) => (
                    <span key={hour} style={{ left: `${(hour * 100) / 24}%` }}>
                        {hour}h
                    </span>
                ))}
            </div>
            <p>
                Consumo estimado:{" "}
                <span className="num">{formatNumber(monthlyKwh(toSchedule(form), watts))}</span> kWh
                por mês, com {formatNumber(watts)} W.
            </p>
        </>
    )
}

/** O dia de exemplo e o consumo estimado, antes de salvar. */
export function SchedulePreview({ form, valid, watts }: SchedulePreviewProps) {
    const titleId = useId()

    return (
        <section className="previa" aria-labelledby={titleId}>
            <h3 id={titleId}>Exemplo do dia</h3>
            {valid ? (
                <Example form={form} watts={watts} />
            ) : (
                <p>Corrija as regras para ver o exemplo.</p>
            )}
        </section>
    )
}
