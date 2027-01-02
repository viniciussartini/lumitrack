import type { GroupAMonthly, ReportData } from "@/modules/report/report.types.js"
import { drawDailyTable } from "@/modules/report/generators/consumptionBody.js"
import { drawGroupADemandPage } from "@/modules/report/generators/groupADemandPage.js"
import { drawGroupAPanorama } from "@/modules/report/generators/groupAPanorama.js"

/**
 * Miolo do relatório mensal de uma propriedade do Grupo A: panorama, demanda e
 * postos e, ao final, a tabela diária.
 *
 * @param doc - Documento já na primeira página de conteúdo.
 * @param data - Conteúdo do relatório.
 * @param groupA - Dados próprios do Grupo A.
 */
export function drawGroupAMonthlyBody(
    doc: PDFKit.PDFDocument,
    data: ReportData,
    groupA: GroupAMonthly,
): void {
    drawGroupAPanorama(doc, data, groupA)
    drawGroupADemandPage(doc, data, groupA)
    drawDailyTable(doc, data)
}
