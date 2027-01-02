import { afterEach, describe, expect, it, vi } from "vitest"
import PDFDocument from "pdfkit"
import {
    buildAlertsDocument,
    type AlertEpisode,
} from "@/modules/report/documents/alertsDocument.js"
import { generateReportPdf } from "@/modules/report/generators/reportPdf.js"
import type { ReportBase } from "@/modules/report/report.types.js"

const base: ReportBase = {
    type: "ALERTS",
    generatedAt: new Date("2026-12-27T23:04:38.000Z"),
    target: { kind: "Propriedade", name: "Casa" },
    property: { name: "Casa", distributorName: "Celesc", tariffLabel: "Grupo B · B1" },
    period: {
        from: new Date("2026-11-30T03:00:00.000Z"),
        to: new Date("2026-12-27T03:00:00.000Z"),
    },
}

const episode = (onlyAbove: boolean): AlertEpisode => ({
    alertName: "Chuveiro ligado por muito tempo",
    referencePowerKw: 5,
    tolerancePercent: 10,
    onlyAbove,
    startedAt: new Date("2026-12-06T17:03:22.000Z"),
    endedAt: new Date("2026-12-06T17:15:22.000Z"),
    durationSeconds: 720,
    minPowerW: 5600,
    avgPowerW: 5900,
    maxPowerW: 6200,
})

async function render(episodes: AlertEpisode[]) {
    const write = vi.spyOn(PDFDocument.prototype, "text")
    const buffer = await generateReportPdf(buildAlertsDocument(base, episodes))
    const pages = buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0
    return { texts: write.mock.calls.map((call) => String(call[0])), pages }
}

const ongoing = (text: string) => text.includes("ainda estava disparando")

afterEach(() => vi.restoreAllMocks())

describe("relatório de alertas em PDF", () => {
    it("traz indicadores, os disparos com o lado vigiado e o aviso", async () => {
        const { texts } = await render([episode(true), episode(false)])

        expect(texts).toEqual(
            expect.arrayContaining([
                "Disparos",
                "Tempo total em disparo",
                "24 min",
                "6.200",
                "5,00 kW + 10,0% (só acima)",
                "5,00 kW ± 10,0%",
                "06/12/2026\n14:03:22",
                "Chuveiro ligado por muito tempo",
            ]),
        )
        expect(texts.some(ongoing)).toBe(true)
    })

    it("sem disparo, não inventa tempo nem potência", async () => {
        const { texts, pages } = await render([])

        expect(pages).toBe(2)
        expect(texts).toContain("Nenhum alerta disparou no período.")
        expect(texts).toContain("0")
        expect(texts.filter((text) => text === "-")).toHaveLength(2)
        expect(texts.some(ongoing)).toBe(true)
    })

    it("com muitos disparos, pagina sem perder linhas", async () => {
        const { texts, pages } = await render(Array.from({ length: 60 }, () => episode(false)))

        expect(pages).toBeGreaterThan(2)
        expect(texts.filter((text) => text === "12 min")).toHaveLength(60)
    })
})
