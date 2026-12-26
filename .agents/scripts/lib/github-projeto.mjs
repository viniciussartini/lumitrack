/**
 * Regras do kit para o GitHub Project, sem chamadas de rede: definição dos campos e das
 * opções, leitura de Priority/Size do corpo da issue, mapeamento das labels e mescla de
 * opções que preserva os valores já atribuídos aos itens.
 *
 * Convenções completas em `.agents/context/08-convencoes-git.md`, seção "GitHub Project".
 *
 * @module github-projeto
 */

/** Status do fluxo do kit, na ordem do quadro. */
export const STATUS = [
  { name: 'Backlog', color: 'GRAY', description: 'Registrado e priorizado, sem previsão de início.' },
  { name: 'Ready', color: 'BLUE', description: 'Pronto para começar: escopo claro, dependências resolvidas, é o próximo a ser puxado.' },
  { name: 'In Progress', color: 'YELLOW', description: 'Em implementação numa branch.' },
  { name: 'In Review', color: 'PURPLE', description: 'PR aberto ou mesclado na staging; a issue e o épico aguardam chegar à main.' },
  { name: 'Done', color: 'GREEN', description: 'Concluído: na main (issue e épico), implementada (sub-issue) ou mesclado (PR).' },
];

/** Prioridade: uma opção por label `prioridade:` (correspondência um para um). */
export const PRIORIDADES = [
  { name: 'P0', color: 'RED', description: 'Crítica: bloqueia o release ou o MVP (label prioridade: crítica).', label: 'crítica' },
  { name: 'P1', color: 'ORANGE', description: 'Alta: próximo ciclo (label prioridade: alta).', label: 'alta' },
  { name: 'P2', color: 'YELLOW', description: 'Média: programável (label prioridade: média).', label: 'média' },
  { name: 'P3', color: 'GREEN', description: 'Baixa: oportunidade (label prioridade: baixa).', label: 'baixa' },
];

/** Tamanho relativo de esforço. */
export const TAMANHOS = [
  { name: 'XS', color: 'GRAY', description: 'Ajuste pontual, poucas linhas.' },
  { name: 'S', color: 'BLUE', description: 'Uma camada, sem efeito colateral.' },
  { name: 'M', color: 'GREEN', description: 'Fatia vertical fina (banco, API e UI).' },
  { name: 'L', color: 'YELLOW', description: 'Várias camadas ou integração externa.' },
  { name: 'XL', color: 'RED', description: 'Grande demais: quebrar em itens menores antes de começar.' },
];

/** Tipos do kit (espelham as labels `tipo:`). */
export const TIPOS = [
  { name: 'feature', color: 'GREEN', description: 'Funcionalidade nova (commit feat:).' },
  { name: 'bug', color: 'RED', description: 'Comportamento errado (commit fix:).' },
  { name: 'refactor', color: 'PURPLE', description: 'Estrutura sem mudar comportamento.' },
  { name: 'desempenho', color: 'ORANGE', description: 'Performance (commit perf:).' },
  { name: 'segurança', color: 'RED', description: 'Controle OWASP ou vulnerabilidade.' },
  { name: 'conformidade', color: 'PINK', description: 'LGPD ou legislação.' },
  { name: 'docs', color: 'BLUE', description: 'Documentação, ADR, contexto do kit.' },
  { name: 'chore', color: 'GRAY', description: 'Configuração, CI, dependências.' },
];

/** Mapeamento padrão de tipo do kit → tipo de issue nativo da organização. */
export const TIPOS_NATIVOS_PADRAO = {
  feature: 'Feature', bug: 'Bug', refactor: 'Task', desempenho: 'Task',
  'segurança': 'Task', conformidade: 'Task', docs: 'Task', chore: 'Task',
};

/** Nomes dos campos no Project. */
export const CAMPOS = { status: 'Status', prioridade: 'Priority', tamanho: 'Size', tipo: 'Type' };

/**
 * Lê a linha `**Priority:** P1 · **Size:** M` do corpo da issue.
 *
 * @param {string} corpo Corpo da issue.
 * @returns {{ prioridade: string|null, tamanho: string|null }}
 */
export function lerLinhaPrioridade(corpo) {
  const texto = String(corpo || '');
  const p = /\*\*Priority:\*\*\s*(P[0-3])\b/i.exec(texto);
  const s = /\*\*Size:\*\*\s*(XS|S|M|L|XL)\b/i.exec(texto);
  return { prioridade: p ? p[1].toUpperCase() : null, tamanho: s ? s[1].toUpperCase() : null };
}

/**
 * Extrai o tipo do kit das labels (`tipo: feature` → `feature`).
 *
 * @param {string[]} labels Nomes das labels.
 * @returns {string|null} Tipo, ou null.
 */
export function tipoDasLabels(labels) {
  for (const l of labels || []) {
    const m = /^tipo:\s*(.+)$/i.exec(l.trim());
    if (m) {
      const nome = m[1].trim().toLowerCase();
      if (TIPOS.some((t) => t.name === nome)) return nome;
    }
  }
  return null;
}

/**
 * Converte a label `prioridade:` na opção de Priority (crítica → P0 ... baixa → P3).
 *
 * @param {string[]} labels Nomes das labels.
 * @returns {string|null} P0–P3, ou null.
 */
export function prioridadeDasLabels(labels) {
  for (const l of labels || []) {
    const m = /^prioridade:\s*(.+)$/i.exec(l.trim());
    if (m) {
      const p = PRIORIDADES.find((x) => x.label === m[1].trim().toLowerCase());
      if (p) return p.name;
    }
  }
  return null;
}

/**
 * Número da issue a partir do nome da branch (`feat/12-x`, `epic/42-x`, `fix/7-y`).
 *
 * @param {string} branch Nome da branch.
 * @returns {number|null} Número, ou null.
 */
export function issueDaBranch(branch) {
  const m = /^(?:[a-z]+)\/(\d+)-/.exec(String(branch || ''));
  return m ? Number(m[1]) : null;
}

/**
 * Mescla as opções desejadas com as existentes de um campo single-select, para enviar
 * ao `updateProjectV2Field`. A API substitui a lista inteira: opção existente precisa
 * levar o próprio `id`, senão os itens perdem o valor. Opções extras do usuário ficam
 * no fim, intactas; nada é removido.
 *
 * @param {Array<{id:string,name:string,color:string,description:string}>} existentes Opções atuais.
 * @param {Array<{name:string,color:string,description:string}>} desejadas Opções do kit.
 * @param {Record<string,string>} [renomear] Opção existente → nome do kit (ex.: `{ Todo: 'Backlog' }`),
 *   para reaproveitar a opção, com os valores dos itens, sob o nome do kit.
 * @returns {{ opcoes: Array<object>, mudou: boolean, adicionadas: string[], renomeadas: string[] }}
 */
export function mesclarOpcoes(existentes, desejadas, renomear = {}) {
  const alvoDe = Object.fromEntries(Object.entries(renomear).map(([de, para]) => [de.toLowerCase(), para.toLowerCase()]));
  const renomeadas = [];
  const usadas = new Set();
  const adicionadas = [];
  const opcoes = desejadas.map((d) => {
    let atual = existentes.find((e) => e.name.toLowerCase() === d.name.toLowerCase());
    if (!atual) {
      atual = existentes.find((e) => alvoDe[e.name.toLowerCase()] === d.name.toLowerCase());
      if (atual) {
        usadas.add(atual.id);
        renomeadas.push(`${atual.name} → ${d.name}`);
        return { id: atual.id, name: d.name, color: d.color, description: d.description };
      }
    }
    if (!atual) {
      adicionadas.push(d.name);
      return { name: d.name, color: d.color, description: d.description };
    }
    usadas.add(atual.id);
    return { id: atual.id, name: atual.name, color: d.color, description: d.description };
  });
  for (const e of existentes.filter((x) => !usadas.has(x.id))) {
    opcoes.push({ id: e.id, name: e.name, color: e.color, description: e.description || '' });
  }
  const assinatura = (lista) => lista.map((o) => [o.name, o.color, o.description || ''].join('|')).join('\n');
  return { opcoes, mudou: assinatura(existentes) !== assinatura(opcoes), adicionadas, renomeadas };
}

/**
 * Decide os valores de campo de um item a partir do conteúdo e dos argumentos.
 * Prioridade de fonte: argumento explícito > issue de origem (para PR) > corpo e labels.
 *
 * @param {{ corpo?: string, labels?: string[] }} conteudo Issue ou PR.
 * @param {{ status?: string, prioridade?: string, tamanho?: string, tipo?: string }} argumentos Valores explícitos.
 * @param {{ corpo?: string, labels?: string[] } | null} origem Issue de onde um PR herda os campos.
 * @returns {{ status?: string, prioridade?: string, tamanho?: string, tipo?: string }}
 */
export function valoresDoItem(conteudo, argumentos, origem) {
  const fonte = origem || conteudo;
  const linha = lerLinhaPrioridade(fonte.corpo);
  const valores = {
    prioridade: argumentos.prioridade || linha.prioridade || prioridadeDasLabels(fonte.labels) || undefined,
    tamanho: argumentos.tamanho || linha.tamanho || undefined,
    tipo: argumentos.tipo || tipoDasLabels(fonte.labels) || undefined,
    status: argumentos.status || undefined,
  };
  for (const k of Object.keys(valores)) if (valores[k] === undefined) delete valores[k];
  return valores;
}

/**
 * Normaliza o nome de status digitado (aceita maiúsculas/minúsculas e hífen).
 *
 * @param {string} nome Nome informado.
 * @returns {string|null} Nome canônico, ou null se não for status do kit.
 */
export function statusCanonico(nome) {
  const alvo = String(nome || '').toLowerCase().replace(/[-_]/g, ' ').trim();
  const s = STATUS.find((x) => x.name.toLowerCase() === alvo);
  return s ? s.name : null;
}
