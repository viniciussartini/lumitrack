/**
 * Regressão: a Política de Privacidade não pode afirmar coisas incompatíveis
 * sobre a infraestrutura. Armazenar dado por conta do controlador é tratamento
 * (LGPD Art. 5º, X) e quem o faz é operador (Art. 5º, VII); por isso o texto
 * não pode negar que há operador, e precisa dizer onde ele processa.
 */
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import path from "node:path"

const policyPath = path.resolve(import.meta.dirname, "./privacy-policy.md")
const policy = readFileSync(policyPath, "utf-8")

describe("privacy-policy.md — consistência sobre local de hospedagem", () => {
    it("não afirma hospedagem exclusiva no Brasil sem qualificar o ambiente", () => {
        expect(policy).not.toMatch(/exclusivamente no Brasil/i)
    })

    it("diz que a aplicação publicada roda no Brasil", () => {
        expect(policy).toMatch(/lumitrack\.app\.br[\s\S]{0,80}Brasil/)
    })

    it("informa o registro de IP e navegador do acesso à demonstração e por quanto tempo", () => {
        expect(policy).toMatch(/endereço IP/i)
        expect(policy).toMatch(/user-agent/)
        expect(policy).toMatch(/730 dias/)
        expect(policy).not.toMatch(/Nenhum dado pessoal de pessoa real/i)
    })

    it("não cita provedor de hospedagem encerrado", () => {
        expect(policy).not.toMatch(/\bRender\b|onrender|\bNeon\b/)
    })

    it("não nega a existência de operador na produção — o provedor de infraestrutura é um (Art. 5º, VII)", () => {
        // Armazenar dado por conta do controlador é tratamento (Art. 5º, X) e
        // quem o faz é operador. Afirmar "sem operador" contradiz a ADR-0012 e
        // a seção 5 do próprio documento; a redação correta reconhece o
        // provedor e diz onde ele processa.
        expect(policy).not.toMatch(/sem (nenhum )?operador/i)
        expect(policy).toMatch(/provedor de infraestrutura/i)
    })

    it("toda afirmação de 'não há transferência internacional' fica no parágrafo da produção, não é uma afirmação geral do documento", () => {
        const noTransferSentences =
            policy.match(/[^.]*não há transferência internacional[^.]*\./gi) ?? []
        expect(noTransferSentences.length).toBeGreaterThan(0)
        for (const sentence of noTransferSentences) {
            expect(sentence).toMatch(/[Pp]rodução/)
        }
    })
})
