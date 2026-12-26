#!/usr/bin/env node
/**
 * Automação do GitHub Project do kit: campos Status, Priority, Size e Type, e o status de
 * épicos, issues, sub-issues e PRs ao longo do fluxo. Usa o GitHub CLI (`gh`), que precisa
 * do escopo `project` (`gh auth refresh -s project`).
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/projeto.mjs configurar [--numero N | --criar "Título"] [--proprietario LOGIN]
 *                                              [--renomear "Todo=Backlog"] [--dry-run]
 *   node .agents/scripts/projeto.mjs item <N> [--status "In Progress"] [--prioridade P1] [--tamanho M]
 *                                            [--tipo feature] [--da-issue M] [--dry-run]
 *   node .agents/scripts/projeto.mjs status <N> "<Status>"           atalho de `item <N> --status`
 *   node .agents/scripts/projeto.mjs iniciar <N>      implementação começou: N → In Progress (e o épico, se ainda não começou)
 *   node .agents/scripts/projeto.mjs concluir <N>     implementação terminou: sub-issue → Done; issue e épico seguem até o PR
 *   node .agents/scripts/projeto.mjs pr <P>           PR criado: P → In Review (herda os campos) e a issue/épico → In Review
 *   node .agents/scripts/projeto.mjs info <N>         tipo, épico (pai) e status atual (JSON)
 *   node .agents/scripts/projeto.mjs listar                           itens com campos e estado (JSON)
 *   node .agents/scripts/projeto.mjs verificar                        sai com 1 se não estiver configurado
 *
 * `item` adiciona a issue ou o PR ao Project (se faltar) e preenche Priority, Size e Type a
 * partir da linha `**Priority:** · **Size:**` do corpo e das labels; um PR herda os campos
 * da issue que fecha (ou da indicada em `--da-issue`, ou do número no nome da branch).
 * Configuração gravada em `.agents/config/github-project.json` (versionada: é do projeto).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  CAMPOS, PRIORIDADES, STATUS, TAMANHOS, TIPOS, TIPOS_NATIVOS_PADRAO,
  issueDaBranch, mesclarOpcoes, statusCanonico, valoresDoItem,
} from './lib/github-projeto.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ARQUIVO_CONFIG = path.join('.agents', 'config', 'github-project.json');

const FRAGMENTO_PROJETO = `fragment P on ProjectV2 { id number title url
  fields(first: 50) { nodes { __typename
    ... on ProjectV2FieldCommon { id name dataType }
    ... on ProjectV2SingleSelectField { id name options { id name color description } } } } }`;

/**
 * Executor padrão do GitHub CLI. Recebe argumentos e, opcionalmente, o corpo no stdin.
 *
 * @param {string[]} args Argumentos do `gh`.
 * @param {string} [entrada] Conteúdo do stdin.
 * @returns {string} Saída padrão.
 */
export function ghPadrao(args, entrada) {
  try {
    return execFileSync('gh', args, { cwd: RAIZ, encoding: 'utf8', input: entrada, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (erro) {
    const detalhe = String((erro.stderr || erro.message || '')).trim();
    if (/scope|project/i.test(detalhe) && /INSUFFICIENT_SCOPES|required scopes|read:project|project scope/i.test(detalhe)) {
      throw new Error('O token do gh não tem o escopo "project". Rode: gh auth refresh -s project');
    }
    throw new Error(`gh ${args.slice(0, 2).join(' ')} falhou: ${detalhe.split('\n').slice(0, 3).join(' ')}`);
  }
}

/**
 * Cliente mínimo do Project sobre um executor de `gh` (injetável nos testes).
 */
export class ClienteProjeto {
  /**
   * @param {(args: string[], entrada?: string) => string} gh Executor do GitHub CLI.
   * @param {{ dryRun?: boolean, log?: (msg: string) => void }} [opcoes]
   */
  constructor(gh, opcoes = {}) {
    this.gh = gh;
    this.dryRun = Boolean(opcoes.dryRun);
    this.log = opcoes.log || ((m) => console.log(m));
  }

  /**
   * Executa uma consulta GraphQL.
   *
   * @param {string} query Documento GraphQL.
   * @param {object} variables Variáveis.
   * @returns {object} Campo `data` da resposta.
   */
  graphql(query, variables = {}) {
    const saida = JSON.parse(this.gh(['api', 'graphql', '--input', '-'], JSON.stringify({ query, variables })));
    if (saida.errors && saida.errors.length) throw new Error('GraphQL: ' + saida.errors.map((e) => e.message).join('; '));
    return saida.data;
  }

  /**
   * Executa uma mutação, ou só a registra em `--dry-run`.
   *
   * @param {string} descricao O que a mutação faz, para o relatório.
   * @param {string} query Documento GraphQL.
   * @param {object} variables Variáveis.
   * @returns {object|null} Resposta, ou null em `--dry-run`.
   */
  mutar(descricao, query, variables) {
    if (this.dryRun) {
      this.log(`[dry-run] ${descricao}`);
      return null;
    }
    this.log(descricao);
    return this.graphql(query, variables);
  }

  /** Repositório atual: dono, nome e id. */
  repositorio() {
    const r = JSON.parse(this.gh(['repo', 'view', '--json', 'id,name,owner']));
    return { id: r.id, nome: r.name, dono: r.owner.login };
  }

  /** Tipo e id do dono (User ou Organization). */
  dono(login) {
    const d = this.graphql('query($login:String!){ repositoryOwner(login:$login){ __typename id login } }', { login });
    if (!d.repositoryOwner) throw new Error(`Dono "${login}" não encontrado.`);
    return { tipo: d.repositoryOwner.__typename, id: d.repositoryOwner.id, login: d.repositoryOwner.login };
  }

  /** Projeto com seus campos. */
  projeto(login, numero) {
    const q = `query($login:String!,$numero:Int!){ repositoryOwner(login:$login){
      ... on User { projectV2(number:$numero){ ...P } } ... on Organization { projectV2(number:$numero){ ...P } } } } ${FRAGMENTO_PROJETO}`;
    const d = this.graphql(q, { login, numero });
    const p = d.repositoryOwner && d.repositoryOwner.projectV2;
    if (!p) throw new Error(`Project ${numero} de ${login} não encontrado (ou sem acesso).`);
    return { id: p.id, numero: p.number, titulo: p.title, url: p.url, campos: p.fields.nodes.filter((c) => c && c.name) };
  }

  /** Projetos do dono, para o usuário escolher. */
  listarProjetos(login) {
    const q = `query($login:String!){ repositoryOwner(login:$login){
      ... on User { projectsV2(first:30){ nodes{ number title closed } } }
      ... on Organization { projectsV2(first:30){ nodes{ number title closed } } } } }`;
    const d = this.graphql(q, { login });
    return ((d.repositoryOwner && d.repositoryOwner.projectsV2 && d.repositoryOwner.projectsV2.nodes) || []).filter((p) => !p.closed);
  }

  /** Tipos de issue nativos da organização. */
  tiposNativos(login) {
    try {
      const d = this.graphql('query($login:String!){ organization(login:$login){ issueTypes(first:50){ nodes{ id name } } } }', { login });
      return (d.organization && d.organization.issueTypes && d.organization.issueTypes.nodes) || [];
    } catch {
      return [];
    }
  }

  /** Issue ou PR pelo número. */
  conteudo(repo, numero) {
    const q = `query($dono:String!,$nome:String!,$numero:Int!){ repository(owner:$dono,name:$nome){ issueOrPullRequest(number:$numero){
      __typename
      ... on Issue { id number title body state labels(first:30){ nodes{ name } } parent{ number }
        projectItems(first:20){ nodes{ project{ id } fieldValueByName(name:"Status"){ ... on ProjectV2ItemFieldSingleSelectValue{ name } } } } }
      ... on PullRequest { id number title body state merged headRefName labels(first:30){ nodes{ name } }
        closingIssuesReferences(first:5){ nodes{ number } } } } } }`;
    const d = this.graphql(q, { dono: repo.dono, nome: repo.nome, numero });
    const c = d.repository && d.repository.issueOrPullRequest;
    if (!c) throw new Error(`#${numero} não encontrado em ${repo.dono}/${repo.nome}.`);
    return {
      tipo: c.__typename, id: c.id, numero: c.number, titulo: c.title, corpo: c.body || '', estado: c.state,
      labels: (c.labels && c.labels.nodes || []).map((l) => l.name),
      fecha: (c.closingIssuesReferences && c.closingIssuesReferences.nodes || []).map((n) => n.number),
      branch: c.headRefName || '', mesclado: Boolean(c.merged),
      pai: c.parent ? c.parent.number : null,
      statusPorProjeto: Object.fromEntries((c.projectItems && c.projectItems.nodes || [])
        .filter((n) => n && n.project).map((n) => [n.project.id, n.fieldValueByName ? n.fieldValueByName.name : null])),
    };
  }
}

/**
 * Lê a configuração do Project no repositório.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {object|null} Configuração, ou null se ausente.
 */
export function lerConfig(raiz) {
  const arq = path.join(raiz, ARQUIVO_CONFIG);
  return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null;
}

/**
 * Garante um campo single-select com as opções do kit (criando ou mesclando).
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {object} projeto Projeto com campos.
 * @param {string} nome Nome do campo.
 * @param {Array<object>} opcoes Opções do kit.
 * @param {Record<string,string>} renomear Renomeações de opção.
 * @returns {string[]} Linhas do relatório.
 */
function garantirCampo(cliente, projeto, nome, opcoes, renomear = {}) {
  const atual = projeto.campos.find((c) => c.name.toLowerCase() === nome.toLowerCase());
  const entrada = opcoes.map(({ name, color, description }) => ({ name, color, description }));
  if (!atual) {
    cliente.mutar(`Criando o campo ${nome} (${opcoes.map((o) => o.name).join(', ')}).`,
      `mutation($p:ID!,$n:String!,$o:[ProjectV2SingleSelectFieldOptionInput!]!){
        createProjectV2Field(input:{projectId:$p,dataType:SINGLE_SELECT,name:$n,singleSelectOptions:$o}){ projectV2Field{ ... on ProjectV2FieldCommon{ id } } } }`,
      { p: projeto.id, n: nome, o: entrada });
    return [`${nome}: criado.`];
  }
  if (!atual.options) return [`${nome}: existe, mas não é single-select — ajuste à mão ou renomeie o campo existente.`];
  const m = mesclarOpcoes(atual.options, entrada, renomear);
  if (!m.mudou) return [`${nome}: em dia.`];
  cliente.mutar(`Atualizando as opções de ${nome}.`,
    `mutation($f:ID!,$o:[ProjectV2SingleSelectFieldOptionInput!]!){
      updateProjectV2Field(input:{fieldId:$f,singleSelectOptions:$o}){ projectV2Field{ ... on ProjectV2FieldCommon{ id } } } }`,
    { f: atual.id, o: m.opcoes });
  const extras = atual.options.filter((o) => !m.opcoes.slice(0, opcoes.length).some((x) => x.id === o.id)).map((o) => o.name);
  return [
    `${nome}: atualizado${m.adicionadas.length ? ` (adicionadas: ${m.adicionadas.join(', ')})` : ''}${m.renomeadas.length ? ` (renomeadas: ${m.renomeadas.join(', ')})` : ''}.`,
    ...(extras.length ? [`${nome}: opções fora do kit mantidas no fim — ${extras.join(', ')}. Mova os itens delas e apague-as no Project, ou use --renomear "${extras[0]}=<opção do kit>".`] : []),
  ];
}

/**
 * Configura o Project: escolhe ou cria, garante os campos e grava a configuração.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {{ numero?: number, criar?: string, proprietario?: string, renomear?: Record<string,string> }} args Argumentos.
 * @returns {{ ok: boolean, relatorio: string[] }}
 */
export function configurar(cliente, raiz, args) {
  const repo = cliente.repositorio();
  const anterior = lerConfig(raiz) || {};
  const login = args.proprietario || anterior.proprietario || repo.dono;
  const dono = cliente.dono(login);
  let numero = args.numero || anterior.numero;
  const relatorio = [`Dono: ${dono.login} (${dono.tipo === 'Organization' ? 'organização' : 'conta pessoal'}).`];

  if (!numero && args.criar) {
    const r = cliente.mutar(`Criando o Project "${args.criar}" ligado a ${repo.dono}/${repo.nome}.`,
      `mutation($dono:ID!,$t:String!,$r:ID!){ createProjectV2(input:{ownerId:$dono,title:$t,repositoryId:$r}){ projectV2{ number url } } }`,
      { dono: dono.id, t: args.criar, r: repo.id });
    if (!r) return { ok: true, relatorio: [...relatorio, '[dry-run] Project não criado; rode sem --dry-run para continuar.'] };
    numero = r.createProjectV2.projectV2.number;
  }
  if (!numero) {
    const lista = cliente.listarProjetos(login);
    return {
      ok: false,
      relatorio: [...relatorio, 'Informe o Project: --numero N (existente) ou --criar "Título".',
        ...(lista.length ? ['Projects abertos:', ...lista.map((p) => `  ${p.number} — ${p.title}`)] : ['Nenhum Project aberto encontrado.'])],
    };
  }

  const projeto = cliente.projeto(login, numero);
  relatorio.push(`Project: ${projeto.titulo} (#${projeto.numero}) — ${projeto.url}`);
  const renomear = args.renomear || {};
  relatorio.push(...garantirCampo(cliente, projeto, CAMPOS.status, STATUS, renomear));
  relatorio.push(...garantirCampo(cliente, projeto, CAMPOS.prioridade, PRIORIDADES, renomear));
  relatorio.push(...garantirCampo(cliente, projeto, CAMPOS.tamanho, TAMANHOS, renomear));

  let tipoNativo = false;
  let campoTipo = anterior.campoTipo || CAMPOS.tipo;
  if (dono.tipo === 'Organization' && cliente.tiposNativos(login).length > 0) {
    tipoNativo = true;
    relatorio.push('Type: organização com tipos de issue nativos — o kit define o tipo da issue (o Project mostra no campo Type nativo).');
  } else {
    try {
      relatorio.push(...garantirCampo(cliente, projeto, campoTipo, TIPOS, renomear));
    } catch (erro) {
      if (campoTipo !== 'Tipo' && /taken|reserved|already|exist/i.test(erro.message)) {
        campoTipo = 'Tipo';
        relatorio.push(`Type: nome reservado no Project; usando o campo "Tipo".`);
        relatorio.push(...garantirCampo(cliente, cliente.projeto(login, numero), campoTipo, TIPOS, renomear));
      } else {
        throw erro;
      }
    }
  }

  const config = {
    proprietario: login,
    numero,
    url: projeto.url,
    tipoNativo,
    campoTipo,
    mapaTiposNativos: anterior.mapaTiposNativos || TIPOS_NATIVOS_PADRAO,
  };
  if (!cliente.dryRun) {
    fs.mkdirSync(path.join(raiz, '.agents', 'config'), { recursive: true });
    fs.writeFileSync(path.join(raiz, ARQUIVO_CONFIG), JSON.stringify(config, null, 2) + '\n', 'utf8');
    relatorio.push(`Configuração gravada em ${ARQUIVO_CONFIG} — versione o arquivo.`);
  }
  relatorio.push(
    'Workflows nativos do Project (Settings → Workflows, não configuráveis por API): ' +
    'ligue "Item closed" → Done e "Pull request merged" → Done; desligue "Item added to project" ' +
    '(o kit define o status ao adicionar).',
  );
  return { ok: true, relatorio };
}

/**
 * Adiciona issue ou PR ao Project (se faltar) e preenche os campos.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero Número da issue ou do PR.
 * @param {{ status?: string, prioridade?: string, tamanho?: string, tipo?: string, daIssue?: number }} args Valores.
 * @returns {{ numero: number, tipo: string, valores: object }}
 */
export function atualizarItem(cliente, raiz, numero, args) {
  const config = lerConfig(raiz);
  if (!config) throw new Error(`Project não configurado (${ARQUIVO_CONFIG} ausente). Rode a skill configurar-kit.`);
  if (args.status && !statusCanonico(args.status)) throw new Error(`Status inválido: "${args.status}". Use: ${STATUS.map((s) => s.name).join(', ')}.`);
  const repo = cliente.repositorio();
  const projeto = cliente.projeto(config.proprietario, config.numero);
  const conteudo = cliente.conteudo(repo, numero);

  let origem = null;
  if (conteudo.tipo === 'PullRequest') {
    const n = args.daIssue || conteudo.fecha[0] || issueDaBranch(conteudo.branch);
    if (n) origem = cliente.conteudo(repo, n);
  }
  const valores = valoresDoItem(conteudo, { ...args, status: args.status && statusCanonico(args.status) }, origem);

  const r = cliente.mutar(`Adicionando #${numero} ao Project (se ainda não estiver).`,
    'mutation($p:ID!,$c:ID!){ addProjectV2ItemById(input:{projectId:$p,contentId:$c}){ item{ id } } }',
    { p: projeto.id, c: conteudo.id });
  const itemId = r ? r.addProjectV2ItemById.item.id : 'ITEM_DRY_RUN';

  const definir = (nomeCampo, valor) => {
    const campo = projeto.campos.find((c) => c.name.toLowerCase() === nomeCampo.toLowerCase());
    if (!campo || !campo.options) throw new Error(`Campo ${nomeCampo} ausente no Project. Rode: node .agents/scripts/projeto.mjs configurar`);
    const opcao = campo.options.find((o) => o.name.toLowerCase() === String(valor).toLowerCase());
    if (!opcao) throw new Error(`Opção "${valor}" ausente no campo ${nomeCampo}. Rode: node .agents/scripts/projeto.mjs configurar`);
    cliente.mutar(`#${numero}: ${nomeCampo} = ${opcao.name}.`,
      'mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){ updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){ projectV2Item{ id } } }',
      { p: projeto.id, i: itemId, f: campo.id, o: opcao.id });
  };

  if (valores.status) definir(CAMPOS.status, valores.status);
  if (valores.prioridade) definir(CAMPOS.prioridade, valores.prioridade);
  if (valores.tamanho) definir(CAMPOS.tamanho, valores.tamanho);
  if (valores.tipo) {
    if (config.tipoNativo) {
      if (conteudo.tipo === 'Issue') {
        const nomeNativo = (config.mapaTiposNativos || TIPOS_NATIVOS_PADRAO)[valores.tipo];
        const nativo = cliente.tiposNativos(config.proprietario).find((t) => t.name.toLowerCase() === String(nomeNativo).toLowerCase());
        if (nativo) {
          cliente.mutar(`#${numero}: tipo de issue = ${nativo.name}.`,
            'mutation($i:ID!,$t:ID!){ updateIssue(input:{id:$i,issueTypeId:$t}){ issue{ id } } }', { i: conteudo.id, t: nativo.id });
        } else {
          cliente.log(`#${numero}: tipo nativo "${nomeNativo}" não existe na organização — ajuste mapaTiposNativos em ${ARQUIVO_CONFIG}.`);
        }
      }
    } else {
      definir(config.campoTipo || CAMPOS.tipo, valores.tipo);
    }
  }
  return { numero, tipo: conteudo.tipo, origem: origem ? origem.numero : null, valores };
}

/** Status em que o trabalho ainda não começou. */
const ANTES_DE_COMECAR = [null, undefined, 'Backlog', 'Ready'];

/**
 * Contexto de um número: conteúdo, projeto configurado e status atual no Project.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero Issue ou PR.
 */
function contexto(cliente, raiz, numero) {
  const config = lerConfig(raiz);
  if (!config) throw new Error(`Project não configurado (${ARQUIVO_CONFIG} ausente). Rode a skill configurar-kit.`);
  const repo = cliente.repositorio();
  const projeto = cliente.projeto(config.proprietario, config.numero);
  const conteudo = cliente.conteudo(repo, numero);
  return { config, repo, projeto, conteudo, status: conteudo.statusPorProjeto[projeto.id] || null };
}

/**
 * Tipo, épico e status atual de uma issue ou PR.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero Issue ou PR.
 * @returns {{ numero: number, tipo: string, papel: string, pai: number|null, status: string|null, estado: string }}
 */
export function info(cliente, raiz, numero) {
  const c = contexto(cliente, raiz, numero);
  const papel = c.conteudo.tipo === 'PullRequest' ? 'pr'
    : c.conteudo.pai ? 'sub-issue'
      : c.conteudo.labels.some((l) => l.toLowerCase() === 'épico') ? 'épico' : 'issue';
  return { numero, tipo: c.conteudo.tipo, papel, pai: c.conteudo.pai, status: c.status, estado: c.conteudo.estado };
}

/**
 * Implementação começou: a issue vai para In Progress; se for sub-issue, o épico também,
 * quando ainda estiver antes de começar (primeira sub-issue).
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero Issue.
 * @returns {string[]} Mudanças feitas.
 */
export function iniciar(cliente, raiz, numero) {
  const c = contexto(cliente, raiz, numero);
  const feitas = [];
  if (c.status !== 'In Progress') {
    atualizarItem(cliente, raiz, numero, { status: 'In Progress' });
    feitas.push(`#${numero} → In Progress`);
  }
  if (c.conteudo.pai) {
    const epico = contexto(cliente, raiz, c.conteudo.pai);
    if (ANTES_DE_COMECAR.includes(epico.status)) {
      atualizarItem(cliente, raiz, c.conteudo.pai, { status: 'In Progress' });
      feitas.push(`épico #${c.conteudo.pai} → In Progress`);
    }
  }
  return feitas;
}

/**
 * Implementação terminou: sub-issue vai para Done; issue individual e épico seguem em
 * In Progress até o PR (a `preparar-pr` os move para In Review).
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero Issue.
 * @returns {string[]} Mudanças feitas.
 */
export function concluir(cliente, raiz, numero) {
  const c = contexto(cliente, raiz, numero);
  if (!c.conteudo.pai) return [`#${numero} segue em ${c.status || 'In Progress'} até o PR (issue individual ou épico).`];
  if (c.status === 'Done') return [];
  atualizarItem(cliente, raiz, numero, { status: 'Done' });
  return [`sub-issue #${numero} → Done`];
}

/**
 * PR criado: o PR entra em In Review herdando os campos da issue; a issue (individual) ou o
 * épico que ele fecha também vai para In Review. Sub-issue já concluída não volta.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @param {number} numero PR.
 * @param {{ daIssue?: number }} [args] Issue de origem, se não der para deduzir.
 * @returns {string[]} Mudanças feitas.
 */
export function registrarPr(cliente, raiz, numero, args = {}) {
  const c = contexto(cliente, raiz, numero);
  if (c.conteudo.tipo !== 'PullRequest') throw new Error(`#${numero} não é um PR.`);
  const r = atualizarItem(cliente, raiz, numero, { status: 'In Review', daIssue: args.daIssue });
  const feitas = [`PR #${numero} → In Review${r.origem ? ` (campos de #${r.origem})` : ''}`];
  const alvos = [...new Set([...(c.conteudo.fecha || []), ...(r.origem ? [r.origem] : [])])];
  for (const n of alvos) {
    const issue = contexto(cliente, raiz, n);
    if (issue.conteudo.pai) continue;
    if (issue.status !== 'In Review' && issue.status !== 'Done') {
      atualizarItem(cliente, raiz, n, { status: 'In Review' });
      feitas.push(`#${n} → In Review`);
    }
  }
  return feitas;
}

/**
 * Lista os itens do Project com campos e estado do conteúdo, para reconciliação.
 *
 * @param {ClienteProjeto} cliente Cliente.
 * @param {string} raiz Raiz do repositório.
 * @returns {Array<object>} Itens.
 */
export function listarItens(cliente, raiz) {
  const config = lerConfig(raiz);
  if (!config) throw new Error(`Project não configurado (${ARQUIVO_CONFIG} ausente). Rode a skill configurar-kit.`);
  const projeto = cliente.projeto(config.proprietario, config.numero);
  const itens = [];
  let cursor = null;
  do {
    const d = cliente.graphql(`query($p:ID!,$c:String){ node(id:$p){ ... on ProjectV2 { items(first:100, after:$c){
      pageInfo{ hasNextPage endCursor }
      nodes{ id fieldValues(first:20){ nodes{ ... on ProjectV2ItemFieldSingleSelectValue{ name field{ ... on ProjectV2FieldCommon{ name } } } } }
        content{ __typename
          ... on Issue { number title state url parent{ number } }
          ... on PullRequest { number title state merged url baseRefName } } } } } } }`, { p: projeto.id, c: cursor });
    const pagina = d.node.items;
    for (const n of pagina.nodes) {
      if (!n.content || !n.content.number) continue;
      const campos = {};
      for (const v of n.fieldValues.nodes) if (v && v.field) campos[v.field.name] = v.name;
      itens.push({
        numero: n.content.number, tipo: n.content.__typename, titulo: n.content.title, estado: n.content.state,
        mesclado: Boolean(n.content.merged), base: n.content.baseRefName || null,
        pai: n.content.parent ? n.content.parent.number : null, url: n.content.url, campos,
      });
    }
    cursor = pagina.pageInfo.hasNextPage ? pagina.pageInfo.endCursor : null;
  } while (cursor);
  return itens;
}

/**
 * Interpreta os argumentos de linha de comando.
 *
 * @param {string[]} argv Argumentos após o subcomando.
 * @returns {{ posicionais: string[], opcoes: Record<string, string|boolean> }}
 */
export function lerArgumentos(argv) {
  const posicionais = [];
  const opcoes = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const chave = a.slice(2);
      const prox = argv[i + 1];
      if (prox !== undefined && !prox.startsWith('--')) {
        opcoes[chave] = prox;
        i++;
      } else {
        opcoes[chave] = true;
      }
    } else {
      posicionais.push(a);
    }
  }
  return { posicionais, opcoes };
}

function principal(argv) {
  const [comando, ...resto] = argv;
  const { posicionais, opcoes } = lerArgumentos(resto);
  const cliente = new ClienteProjeto(ghPadrao, { dryRun: Boolean(opcoes['dry-run']) });

  if (comando === 'configurar') {
    const renomear = {};
    for (const par of String(opcoes.renomear || '').split(',').filter(Boolean)) {
      const [de, para] = par.split('=').map((x) => x.trim());
      if (de && para) renomear[de] = para;
    }
    const r = configurar(cliente, RAIZ, {
      numero: opcoes.numero ? Number(opcoes.numero) : undefined,
      criar: typeof opcoes.criar === 'string' ? opcoes.criar : undefined,
      proprietario: typeof opcoes.proprietario === 'string' ? opcoes.proprietario : undefined,
      renomear,
    });
    console.log(r.relatorio.join('\n'));
    return r.ok ? 0 : 1;
  }
  if (comando === 'item' || comando === 'status') {
    const numero = Number(posicionais[0]);
    if (!numero) throw new Error('Informe o número da issue ou do PR.');
    const r = atualizarItem(cliente, RAIZ, numero, {
      status: comando === 'status' ? posicionais[1] : opcoes.status,
      prioridade: opcoes.prioridade, tamanho: opcoes.tamanho, tipo: opcoes.tipo,
      daIssue: opcoes['da-issue'] ? Number(opcoes['da-issue']) : undefined,
    });
    console.log(JSON.stringify(r));
    return 0;
  }
  if (['iniciar', 'concluir', 'pr', 'info'].includes(comando)) {
    const numero = Number(posicionais[0]);
    if (!numero) throw new Error('Informe o número da issue ou do PR.');
    if (comando === 'info') {
      console.log(JSON.stringify(info(cliente, RAIZ, numero)));
      return 0;
    }
    const feitas = comando === 'iniciar' ? iniciar(cliente, RAIZ, numero)
      : comando === 'concluir' ? concluir(cliente, RAIZ, numero)
        : registrarPr(cliente, RAIZ, numero, { daIssue: opcoes['da-issue'] ? Number(opcoes['da-issue']) : undefined });
    console.log(feitas.length ? feitas.join('\n') : 'Nada a mudar.');
    return 0;
  }
  if (comando === 'listar') {
    console.log(JSON.stringify(listarItens(cliente, RAIZ), null, 2));
    return 0;
  }
  if (comando === 'verificar') {
    const config = lerConfig(RAIZ);
    if (!config) {
      console.error('Project não configurado. Rode a skill configurar-kit (ou: node .agents/scripts/projeto.mjs configurar).');
      return 1;
    }
    const projeto = cliente.projeto(config.proprietario, config.numero);
    const faltando = [];
    const conferir = (nome, opcoesKit) => {
      const campo = projeto.campos.find((c) => c.name.toLowerCase() === nome.toLowerCase());
      if (!campo || !campo.options) return faltando.push(`campo ${nome}`);
      for (const o of opcoesKit) if (!campo.options.some((x) => x.name.toLowerCase() === o.name.toLowerCase())) faltando.push(`${nome}: ${o.name}`);
      return null;
    };
    conferir(CAMPOS.status, STATUS);
    conferir(CAMPOS.prioridade, PRIORIDADES);
    conferir(CAMPOS.tamanho, TAMANHOS);
    if (!config.tipoNativo) conferir(config.campoTipo || CAMPOS.tipo, TIPOS);
    if (faltando.length) {
      console.error(`Project incompleto (${faltando.join('; ')}). Rode: node .agents/scripts/projeto.mjs configurar`);
      return 1;
    }
    console.log(`Project em dia: ${projeto.titulo} (#${projeto.numero}).`);
    return 0;
  }
  console.error('Uso: node .agents/scripts/projeto.mjs <configurar|item|status|iniciar|concluir|pr|info|listar|verificar> ... (detalhes no topo do arquivo)');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
