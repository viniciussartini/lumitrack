/**
 * Gatilhos de ativação das skills e subagentes do kit a partir do texto do prompt.
 *
 * A ativação automática por descrição é inconsistente na prática; estes gatilhos
 * detectam a intenção e geram uma instrução explícita. A ordem importa: a primeira
 * regra que casar vence, o que evita instrução dupla. Os verbos não terminam em `\b`
 * para que "refator" case com "refatorar", "refatoração" etc.
 *
 * @module gatilhos
 */

/** [nome da skill, expressão, tipo] — tipo `agente` roda isolado como subagente. */
export const GATILHOS = [
  ['auditoria-seguranca', /\b(auditoria de seguran|revis(ã|a)o de seguran|checar vulnerabilidade|est(á|a) seguro|pentest|owasp)/, 'agente'],
  ['auditoria-conformidade', /\b(auditoria de conformidade|lgpd|prote(ç|c)(ã|a)o de dados|base legal|dado pessoal)/, 'agente'],
  ['auditoria-desempenho', /\b(auditoria de desempenho|performance|est(á|a) lent[oa]|lentid(ã|a)o|gargalo|otimiza(r|ção) (a )?(consulta|query|bundle))/, 'agente'],
  ['auditoria-qualidade', /\b(auditoria de qualidade|sa(ú|u)de do c(ó|o)digo|code smell|avaliar a arquitetura|d(í|i)vida t(é|e)cnica)/, 'agente'],
  ['sincronizar-branch', /\b(sincroniza(r)?( a| minha)? branch|sincroniza(r)? com (a )?(staging|main)|puxa(r)? (a )?staging|traz(er)? (a )?staging|atualiza(r)? (a )?minha branch|resolve(r)? (os |o )?conflitos?|conflitos? de merge|deu conflito|merge conflict)/, 'skill'],
  ['sincronizar-projeto', /\b(sincroniza(r)? o (project|board|quadro)|atualiza(r)? o (project|board|quadro)|(project|board|quadro) (est(á|a) )?desatualizado|arruma(r)? os status)/, 'skill'],
  ['configurar-kit', /\b(configura(r)? o kit|instala(r)? o kit|configurar-kit|prepara(r)? o reposit(ó|o)rio para o kit)/, 'skill'],
  ['onboarding', /\b(onboarding|guia (para|de) (novo|nova) (dev|pessoa|membro)|documento de entrada|como algu(é|e)m come(ç|c)a|retomar o projeto)/, 'skill'],
  ['revisao-codigo', /\b(revisa(r)? (esse |este |o )?(pr|pull request|diff|branch|c(ó|o)digo)|code review|revis(ã|a)o de c(ó|o)digo|o que voc(ê|e) mudaria)/, 'agente'],
  ['scaffold-projeto', /\b(scaffold|inicia(r)? o projeto|inicializar o projeto|estrutura inicial|montar o reposit|come(ç|c)ar o projeto|definir? (a )?(stack|arquitetura)|entrevista (de|da) (stack|arquitetura))/, 'skill'],
  ['criar-issues', /\b(cria(r)? (as |a )?issues?|abre(r)? (as |a )?issues?|issue (para|de)|transforma(r)? os achados|(é|e)pico|epic\b)/, 'skill'],
  ['planejar-roadmap', /\b(roadmap|planeja(r)? a implementa|planejamento do mvp|o que construir primeiro|prioriza\w* (as )?features|replaneja)/, 'skill'],
  ['documentacao-projeto', /\b(documenta(r)? (isso|tudo|o (projeto|sistema|m(ó|o)dulo)|a (api|aplica(ç|c)(ã|a)o|arquitetura)|o que foi)|documenta(ç|c)(ã|a)o (do|da|de) (projeto|sistema|api|aplica|usu(á|a)rio|deploy)|(escreve|escrever|cria|criar|gera|gerar|atualiza|atualizar) (o |a |os |um |uma )?(readme|documenta(ç|c)(ã|a)o|manual|runbook|guia de (deploy|contribui(ç|c)(ã|a)o|administra(ç|c)(ã|a)o)|termo de entrega|requisitos|casos de uso)|levanta(r)? (os )?requisitos|valida(r)? (a |essa |esta |minha |uma )?ideia)/, 'skill'],
  ['correcao-bugs', /\b(bug\b|erro\b|exce(ç|c)(ã|a)o|stack trace|n(ã|a)o funciona|comportamento errado|corrigi|fix\b)/, 'skill'],
  ['refatoracao', /\b(refator|limpar o c(ó|o)digo|reduzir complexidade|code smell|extrair (m(é|e)todo|fun(ç|c)(ã|a)o))/, 'skill'],
  ['nova-feature', /\b(nova feature|implementa(r)? (a |o )?(feature|m(ó|o)dulo|tela|endpoint)|adicionar funcionalidade|construir (o|a) (endpoint|tela))/, 'skill'],
  ['preparar-pr', /\b(prepara(r)? o (pr\b|texto do pr)|atualiza(r)? o (pr\b|pull request)|texto do (pr\b|pull request)|descri(ç|c)(ã|a)o do pr\b|resumir a branch|o que mudou nesta branch)/, 'skill'],
];

/**
 * Gera a instrução de ativação para o primeiro gatilho que casar com o prompt.
 *
 * @param {string} prompt Texto do usuário.
 * @returns {string} Instrução a injetar no contexto, ou '' se nenhum gatilho casar.
 */
export function instrucaoDeAtivacao(prompt) {
  const texto = String(prompt || '').toLowerCase();
  for (const [nome, re, tipo] of GATILHOS) {
    if (re.test(texto)) {
      const alvo = tipo === 'agente' ? 'o subagente' : 'a skill';
      return '[kit] Gatilho detectado para `' + nome + '`. Use ' + alvo + ' `' + nome +
        '` para atender este pedido, seguindo o procedimento dele (fonte: `.agents/skills/' + nome + '/SKILL.md`). ' +
        'Se o pedido claramente não corresponder a esse escopo, ignore esta instrução e siga normalmente.';
    }
  }
  return '';
}
