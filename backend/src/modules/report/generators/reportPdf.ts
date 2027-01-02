import {
    isReportDocument,
    type ReportContent,
    type ReportData,
} from "@/modules/report/report.types.js"
import { openPdf } from "@/modules/report/generators/pdfLayout.js"
import type { DemandDocument } from "@/modules/report/documents/demandDocument.js"
import type { AlertsDocument } from "@/modules/report/documents/alertsDocument.js"
import { generateAlertsPdf } from "@/modules/report/generators/alertsPdf.js"
import { generateDemandPdf } from "@/modules/report/generators/demandPdf.js"
import type { PowerQualityDocument } from "@/modules/report/documents/powerQualityDocument.js"
import { generateQualityPdf } from "@/modules/report/generators/qualityPdf.js"
import { drawConsumptionBody } from "@/modules/report/generators/consumptionBody.js"
import { drawGroupAMonthlyBody } from "@/modules/report/generators/groupAMonthlyBody.js"
import { drawCover, drawFrameOnContentPages } from "@/modules/report/generators/frame.js"

/**
 * PDF A4 do relatório, na identidade visual do produto. Todos abrem com a capa,
 * e cada tipo tem o próprio miolo.
 *
 * @param data - Conteúdo do relatório, já agregado.
 * @returns O arquivo em bytes.
 */
export function generateReportPdf(data: ReportContent): Promise<Buffer> {
    if (!isReportDocument(data)) return generateConsumptionPdf(data)
    if ("episodes" in data) return generateAlertsPdf(data as AlertsDocument)
    if ("demand" in data) return generateDemandPdf(data as DemandDocument)
    return generateQualityPdf(data as PowerQualityDocument)
}

function generateConsumptionPdf(data: ReportData): Promise<Buffer> {
    const { doc, done } = openPdf()

    drawCover(doc, data)
    doc.addPage()
    if (data.groupA) drawGroupAMonthlyBody(doc, data, data.groupA)
    else drawConsumptionBody(doc, data)
    drawFrameOnContentPages(doc, data)

    doc.end()
    return done
}
