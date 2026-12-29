import type { Schedule, ScheduleRule } from "@/simulation/schedule/scheduleSchema.js"

/** Programação inicial da demonstração, por tópico do medidor. */

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const WORKDAYS = [1, 2, 3, 4, 5]
const WEEKEND = [0, 6]

function random(
    days: number[],
    [start, end]: [string, string],
    count: number,
    [minMinutes, maxMinutes]: [number, number],
): ScheduleRule {
    return { type: "random", days, start, end, count, minMinutes, maxMinutes }
}

const scheduled = (...rules: ScheduleRule[]): Schedule => ({ mode: "scheduled", rules })

// Os dois turnos da fábrica, com a mesma quantidade em cada um.
const shifts = (count: number, duration: [number, number]) =>
    scheduled(
        random(WORKDAYS, ["07:30", "12:00"], count, duration),
        random(WORKDAYS, ["13:00", "17:00"], count, duration),
    )

export const DEMO_SCHEDULES: Readonly<Record<string, Schedule>> = {
    "lumitrack/demo/residencial/sala": scheduled(
        random(WORKDAYS, ["17:30", "23:00"], 1, [180, 270]),
        random(WEEKEND, ["10:00", "23:00"], 2, [120, 240]),
    ),
    "lumitrack/demo/residencial/cozinha": scheduled(
        random(EVERY_DAY, ["06:00", "08:00"], 1, [10, 20]),
        random(EVERY_DAY, ["11:00", "13:00"], 1, [30, 60]),
        random(EVERY_DAY, ["18:00", "20:30"], 1, [20, 50]),
    ),
    "lumitrack/demo/residencial/quarto-casal": scheduled(
        random(EVERY_DAY, ["22:00", "04:00"], 1, [120, 240]),
    ),
    "lumitrack/demo/residencial/banheiro": scheduled(
        random(EVERY_DAY, ["06:00", "08:00"], 2, [5, 12]),
        random(EVERY_DAY, ["18:00", "22:00"], 2, [5, 12]),
    ),
    "lumitrack/demo/residencial/area-servico": scheduled(
        random([2, 4, 6], ["08:00", "12:00"], 1, [40, 70]),
    ),
    "lumitrack/demo/comercial/administrativo": scheduled({
        type: "fixed",
        days: WORKDAYS,
        start: "08:00",
        end: "18:00",
    }),
    "lumitrack/demo/comercial/torno-cnc": shifts(3, [30, 70]),
    "lumitrack/demo/comercial/solda": shifts(6, [5, 20]),
    "lumitrack/demo/comercial/compressor": shifts(10, [8, 15]),
}

/** Medidores gerais: a carga de base e os tópicos que cada um soma. */
export const DEMO_AGGREGATES: Readonly<
    Record<string, { baseLoadW: number; sourceTopics: readonly string[] }>
> = {
    "lumitrack/demo/residencial/geral": {
        baseLoadW: 150,
        sourceTopics: ["sala", "cozinha", "quarto-casal", "banheiro", "area-servico"].map(
            (room) => `lumitrack/demo/residencial/${room}`,
        ),
    },
    "lumitrack/demo/comercial/geral": {
        baseLoadW: 600,
        sourceTopics: ["administrativo", "torno-cnc", "solda", "compressor"].map(
            (area) => `lumitrack/demo/comercial/${area}`,
        ),
    },
}

/**
 * Aplica a programação e a soma da demonstração aos medidores cujo tópico é de
 * demonstração. Os demais ficam como estão.
 *
 * @param devices Medidores com tópico e identificador.
 * @returns Os mesmos medidores, com `schedule` e `aggregate` preenchidos.
 */
export function withDemoConfiguration<T extends { id: string; topic: string }>(
    devices: readonly T[],
) {
    const idByTopic = new Map(devices.map((device) => [device.topic, device.id]))

    return devices.map((device) => {
        const sum = DEMO_AGGREGATES[device.topic]
        return {
            ...device,
            schedule: DEMO_SCHEDULES[device.topic] ?? ({ mode: "always" } as const),
            aggregate: sum
                ? {
                      baseLoadW: sum.baseLoadW,
                      sourceIds: sum.sourceTopics.flatMap((topic) => idByTopic.get(topic) ?? []),
                  }
                : null,
        }
    })
}
