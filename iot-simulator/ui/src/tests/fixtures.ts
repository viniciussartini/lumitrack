import type { VirtualDevice } from "@/types"

/** Medidor no ar, sempre ligado, com o que o teste quiser trocar. */
export function device(patch: Partial<VirtualDevice> = {}): VirtualDevice {
    return {
        id: "d1",
        networkId: "n1",
        name: "Cozinha",
        topic: "lab/cozinha",
        poweredOn: true,
        params: {
            nominalVoltage: 220,
            nominalPowerW: 1000,
            powerFactorBase: 0.92,
            noiseAmplitudePercent: 2,
            profile: "CUSTOM",
        },
        anomaly: { active: false, multiplier: 1, endsAt: null },
        schedule: { mode: "always" },
        dayPlans: [],
        manualUntil: null,
        aggregate: null,
        lastSample: null,
        lastPublishedAt: null,
        publishCount: 0,
        connected: true,
        ...patch,
    }
}
