import { describe, it, expect } from "vitest"
import {
    describeExportedGoal,
    describeExportedReport,
    describeAuditLogWindow,
    describeExportedSession,
    describeSessionsCap,
    generateDataExportPdf,
    describeExportedAlert,
} from "@/shared/pdf/dataExportPdf.js"
import type { DataExportPayload } from "@/modules/export/export.service.js"
import type { GoalPublicRecord } from "@/modules/goal/goal.repository.js"
import type { PropertyResponse } from "@/modules/property/property.repository.js"

// Payload fake — não toca o banco, testa só a geração do documento em si.
function buildFakePayload(overrides: Partial<DataExportPayload> = {}): DataExportPayload {
    return {
        generatedAt: new Date("2026-06-28T12:00:00Z"),
        user: {
            id: "user-1",
            email: "joao@example.com",
            userType: "INDIVIDUAL",
            firstName: "João",
            lastName: "Silva",
            companyName: null,
            tradeName: null,
            cpf: "529.982.247-25",
            cnpj: null,
            createdAt: new Date("2026-01-01T00:00:00Z"),
            updatedAt: new Date("2026-01-01T00:00:00Z"),
            consentedAt: new Date("2026-01-01T00:00:00Z"),
            consentVersion: "1.0",
        } as DataExportPayload["user"],
        properties: [],
        distributors: [],
        areas: [],
        devices: [],
        alerts: [],
        demandAlerts: [],
        aclContracts: [],
        reports: [],
        reportSchedules: [],
        goals: [],
        sessions: [],
        auditLogsSince: new Date("2025-06-28T12:00:00Z"),
        auditLogs: [],
        ...overrides,
    }
}

describe("generateDataExportPdf", () => {
    it("gera um Buffer com cabeçalho PDF válido para um payload vazio", async () => {
        const buffer = await generateDataExportPdf(buildFakePayload())

        expect(Buffer.isBuffer(buffer)).toBe(true)
        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })

    it("gera um PDF válido mesmo com seções preenchidas", async () => {
        const properties = [
            {
                id: "prop-1",
                name: "Casa",
                address: "Rua A",
                city: "BH",
                state: "MG",
                zipCode: "30000-000",
                userId: "user-1",
                distributorId: "dist-1",
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        ] as unknown as PropertyResponse[]

        const buffer = await generateDataExportPdf(
            buildFakePayload({
                properties,
                distributors: [
                    {
                        id: "dist-1",
                        name: "CEMIG",
                        cnpj: "06.981.180/0001-16",
                        state: "MG",
                        tusdPerKwh: 0.3,
                        tePerKwh: 0.3,
                        icmsRate: 0.18,
                        pisRate: 0.0165,
                        cofinsRate: 0.076,
                        peakWindowStartHour: null,
                        peakWindowEndHour: null,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    },
                ],
                alerts: [
                    {
                        id: "alert-1",
                        userId: "user-1",
                        meterId: "meter-1",
                        name: "Pico de consumo",
                        referencePowerKw: 10,
                        tolerancePercent: 2,
                        onlyAbove: false,
                        enabled: true,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    },
                ] satisfies DataExportPayload["alerts"],
                auditLogs: [
                    {
                        id: "audit-1",
                        userId: "user-1",
                        action: "LOGIN",
                        outcome: "SUCCESS",
                        resourceType: "User",
                        resourceId: "user-1",
                        ipAddress: "127.0.0.1",
                        userAgent: "vitest",
                        metadata: null,
                        createdAt: new Date(),
                    },
                ] as unknown as DataExportPayload["auditLogs"],
            }),
        )

        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })

    it("gera um PDF válido com a seção de relatórios emitidos preenchida", async () => {
        const buffer = await generateDataExportPdf(
            buildFakePayload({
                reports: [
                    {
                        id: "rep-1",
                        userId: "user-1",
                        targetType: "PROPERTY",
                        targetId: "prop-1",
                        type: "MONTHLY",
                        format: "PDF",
                        origin: "MANUAL",
                        periodStart: new Date("2026-07-01T03:00:00Z"),
                        periodEnd: new Date("2026-08-01T03:00:00Z"),
                        fileName: "lumitrack-relatorio-monthly-2026-07.pdf",
                        sizeBytes: 1200,
                        createdAt: new Date("2026-08-01T09:00:00Z"),
                    },
                ],
            }),
        )

        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })

    it("gera um PDF válido com a seção de envio automático preenchida", async () => {
        const buffer = await generateDataExportPdf(
            buildFakePayload({
                reportSchedules: [
                    {
                        id: "sch-1",
                        targetType: "PROPERTY",
                        targetId: "prop-1",
                        type: "CONSUMPTION",
                        format: "PDF",
                        frequency: "MONTHLY",
                        sendDay: 5,
                        recipients: ["financeiro@example.com", "ceo@example.com"],
                        active: true,
                        nextRunAt: null,
                        failedAttempts: 0,
                        createdAt: new Date("2026-08-01T09:00:00Z"),
                        updatedAt: new Date("2026-08-01T09:00:00Z"),
                    },
                ],
            }),
        )

        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })
})

describe("generateDataExportPdf — metas", () => {
    it("gera um PDF válido com a seção de metas preenchida", async () => {
        const buffer = await generateDataExportPdf(
            buildFakePayload({
                goals: [
                    {
                        id: "goal-1",
                        propertyId: "prop-1",
                        year: 2026,
                        unit: "KWH",
                        referenceYear: 2025,
                        monthlyTargets: Array.from({ length: 12 }, () => 400),
                        alertPercent: 85,
                        createdAt: new Date("2026-01-01T00:00:00Z"),
                        updatedAt: new Date("2026-01-01T00:00:00Z"),
                    },
                ],
            }),
        )

        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })
})

describe("describeExportedSession", () => {
    const base = {
        channel: "WEB" as const,
        deviceLabel: "Chrome · Windows",
        origin: "189.45.xx.xx",
        createdAt: new Date("2026-03-01T12:30:00.000Z"),
        expiresAt: new Date("2026-03-08T12:30:00.000Z"),
        revokedAt: null,
    }

    it("mostra canal, dispositivo, origem mascarada e a data, no fuso de São Paulo", () => {
        expect(describeExportedSession(base)).toBe(
            "• Web — Chrome · Windows — 189.45.xx.xx — iniciada em 01/03/2026, 09:30:00",
        )
    })

    it("sessão antiga, sem dispositivo nem origem, não inventa dado", () => {
        expect(
            describeExportedSession({
                ...base,
                channel: "MOBILE",
                deviceLabel: null,
                origin: null,
            }),
        ).toBe(
            "• Mobile — dispositivo não registrado — origem não registrada — iniciada em 01/03/2026, 09:30:00",
        )
    })

    it("sessão revogada informa o encerramento", () => {
        expect(
            describeExportedSession({ ...base, revokedAt: new Date("2026-03-02T15:00:00.000Z") }),
        ).toContain("encerrada em 02/03/2026, 12:00:00")
    })
})

describe("generateDataExportPdf — sessões", () => {
    it("gera um PDF válido com a seção de sessões preenchida", async () => {
        const buffer = await generateDataExportPdf(
            buildFakePayload({
                sessions: [
                    {
                        channel: "WEB",
                        deviceLabel: "Chrome · Windows",
                        origin: "189.45.xx.xx",
                        createdAt: new Date("2026-03-01T12:30:00.000Z"),
                        expiresAt: null,
                        revokedAt: null,
                    },
                ],
            }),
        )

        expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF")
    })
})

describe("notas de janela e teto", () => {
    it("a nota do log de auditoria traz o início, a janela e o teto", () => {
        const note = describeAuditLogWindow(new Date("2025-06-28T12:00:00Z"))

        expect(note).toContain("12 meses")
        expect(note).toContain("5.000")
        expect(note).toMatch(/2025/)
    })

    it("a nota das sessões traz o teto de tokens por canal", () => {
        expect(describeSessionsCap()).toContain("2.000")
    })
})

describe("describeExportedReport", () => {
    const report = {
        type: "MONTHLY" as const,
        format: "PDF" as const,
        periodStart: new Date("2026-02-01T03:00:00.000Z"),
        periodEnd: new Date("2026-03-01T03:00:00.000Z"),
        createdAt: new Date("2026-03-01T12:30:00.000Z"),
    }

    it("o fim exclusivo do período aparece como o último dia, no fuso de São Paulo", () => {
        expect(describeExportedReport(report)).toBe(
            "• Mensal (PDF) — 01/02/2026 a 28/02/2026 — emitido em 01/03/2026, 09:30:00",
        )
    })
})

describe("describeExportedGoal", () => {
    const goal = (override: Partial<GoalPublicRecord> = {}): GoalPublicRecord => ({
        id: "goal-1",
        propertyId: "prop-1",
        year: 2026,
        unit: "KWH",
        referenceYear: 2025,
        monthlyTargets: Array.from({ length: 12 }, () => 400),
        alertPercent: 85,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:00:00Z"),
        ...override,
    })

    it("a meta de consumo sai em kWh", () => {
        expect(describeExportedGoal(goal(), "Casa")).toBe(
            "• Casa — 2026 — meta de 4.800 kWh — referência 2025 — alerta ao atingir 85%",
        )
    })

    it("a meta de custo sai em reais", () => {
        expect(describeExportedGoal(goal({ unit: "BRL" }), "Casa")).toBe(
            "• Casa — 2026 — meta de R$ 4.800 — referência 2025 — alerta ao atingir 85%",
        )
    })

    it("a meta de demanda sai pela maior meta mensal, não pela soma", () => {
        const monthlyTargets = Array.from({ length: 12 }, (_, i) => (i === 3 ? 220 : 180))

        expect(describeExportedGoal(goal({ unit: "KW", monthlyTargets }), "Casa")).toBe(
            "• Casa — 2026 — meta até 220 kW — referência 2025 — alerta ao atingir 85%",
        )
    })

    it("sem o nome da propriedade, a linha começa pelo ano", () => {
        expect(describeExportedGoal(goal())).toMatch(/^• 2026 — meta de/)
    })
})

describe("describeExportedAlert", () => {
    const alert = {
        id: "alert-1",
        userId: "user-1",
        meterId: "meter-1",
        name: "Chuveiro",
        referencePowerKw: 5.5,
        tolerancePercent: 15,
        onlyAbove: false,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
    }

    it.each([
        [false, "• Chuveiro — 5.5 kW ± 15%, acima ou abaixo da faixa — habilitado"],
        [true, "• Chuveiro — 5.5 kW + 15%, só acima da faixa — habilitado"],
    ])("informa o lado vigiado (só acima: %s)", (onlyAbove, line) => {
        expect(describeExportedAlert({ ...alert, onlyAbove })).toBe(line)
    })
})
