/**
 * Testes da automação do GitHub Project com um `gh` simulado (sem rede).
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/projeto.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClienteProjeto, atualizarItem, concluir, configurar, info, iniciar, lerConfig, listarItens, registrarPr } from '../projeto.mjs';
import { lerLinhaPrioridade, prioridadeDasLabels, tipoDasLabels, issueDaBranch, statusCanonico } from '../lib/github-projeto.mjs';

/**
 * GitHub simulado: um Project com campos e itens, e o conteúdo de issues e PRs.
 *
 * @param {{ dono?: 'User'|'Organization', tiposNativos?: string[], conteudos?: Record<number, object> }} cenario
 */
function githubSimulado(cenario = {}) {
  let seq = 0;
  const novoId = (p) => `${p}_${++seq}`;
  const estado = {
    dono: cenario.dono || 'User',
    campos: [
      { __typename: 'ProjectV2SingleSelectField', id: 'F_status', name: 'Status', dataType: 'SINGLE_SELECT',
        options: [{ id: 'o_todo', name: 'Todo', color: 'GRAY', description: '' },
          { id: 'o_prog', name: 'In Progress', color: 'YELLOW', description: '' },
          { id: 'o_done', name: 'Done', color: 'GREEN', description: '' }] },
      { __typename: 'ProjectV2Field', id: 'F_title', name: 'Title', dataType: 'TITLE' },
    ],
    itens: {},
    valores: [],
    mutacoes: [],
    tiposIssue: {},
    status: { ...(cenario.status || {}) },
  };
  const conteudos = cenario.conteudos || {};
  const tiposNativos = (cenario.tiposNativos || []).map((n, i) => ({ id: `IT_${i}`, name: n }));

  const responder = (query, v) => {
    if (/mutation/.test(query)) {
      const nome = /\{\s*(\w+)\s*\(/.exec(query.slice(query.indexOf('{')))[1];
      estado.mutacoes.push({ nome, v });
      if (nome === 'createProjectV2Field') {
        estado.campos.push({ __typename: 'ProjectV2SingleSelectField', id: novoId('F'), name: v.n, dataType: 'SINGLE_SELECT',
          options: v.o.map((o) => ({ id: novoId('o'), ...o })) });
        return { createProjectV2Field: { projectV2Field: { id: 'x' } } };
      }
      if (nome === 'updateProjectV2Field') {
        const campo = estado.campos.find((c) => c.id === v.f);
        campo.options = v.o.map((o) => ({ ...o, id: o.id || novoId('o') }));
        return { updateProjectV2Field: { projectV2Field: { id: v.f } } };
      }
      if (nome === 'addProjectV2ItemById') {
        estado.itens[v.c] = estado.itens[v.c] || novoId('ITEM');
        return { addProjectV2ItemById: { item: { id: estado.itens[v.c] } } };
      }
      if (nome === 'updateProjectV2ItemFieldValue') {
        estado.valores.push(v);
        const campo = estado.campos.find((c) => c.id === v.f);
        if (campo && campo.name === 'Status') {
          const conteudoId = Object.keys(estado.itens).find((k) => estado.itens[k] === v.i);
          estado.status[conteudoId] = campo.options.find((o) => o.id === v.o).name;
        }
        return { updateProjectV2ItemFieldValue: { projectV2Item: { id: v.i } } };
      }
      if (nome === 'updateIssue') {
        estado.tiposIssue[v.i] = v.t;
        return { updateIssue: { issue: { id: v.i } } };
      }
      if (nome === 'createProjectV2') return { createProjectV2: { projectV2: { number: 7, url: 'u' } } };
      throw new Error('mutação inesperada: ' + nome);
    }
    if (/issueTypes/.test(query)) return { organization: estado.dono === 'Organization' ? { issueTypes: { nodes: tiposNativos } } : null };
    if (/issueOrPullRequest/.test(query)) {
      const c = conteudos[v.numero];
      if (!c) return { repository: { issueOrPullRequest: null } };
      const projectItems = { nodes: estado.status[c.id] ? [{ project: { id: 'PVT_1' }, fieldValueByName: { name: estado.status[c.id] } }] : [] };
      return { repository: { issueOrPullRequest: { ...c, projectItems } } };
    }
    if (/projectsV2\(/.test(query)) return { repositoryOwner: { projectsV2: { nodes: [{ number: 3, title: 'Lumitrack', closed: false }] } } };
    if (/projectV2\(number/.test(query)) {
      return { repositoryOwner: { projectV2: { id: 'PVT_1', number: v.numero, title: 'Lumitrack', url: 'https://github.com/p/3', fields: { nodes: estado.campos } } } };
    }
    if (/repositoryOwner\(login:\$login\)\{ __typename/.test(query)) return { repositoryOwner: { __typename: estado.dono, id: 'OWNER_1', login: v.login } };
    if (/items\(first:100/.test(query)) {
      return { node: { items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [
        { id: 'ITEM_9', fieldValues: { nodes: [{ name: 'In Review', field: { name: 'Status' } }, { name: 'P1', field: { name: 'Priority' } }] },
          content: { __typename: 'Issue', number: 9, title: 'x', state: 'OPEN', url: 'u', parent: { number: 4 } } },
      ] } } };
    }
    throw new Error('consulta inesperada: ' + query.slice(0, 80));
  };

  const gh = (args, entrada) => {
    if (args[0] === 'repo' && args[1] === 'view') return JSON.stringify({ id: 'R_1', name: 'lumitrack', owner: { login: 'vinicius' } });
    if (args[0] === 'api' && args[1] === 'graphql') {
      const { query, variables } = JSON.parse(entrada);
      return JSON.stringify({ data: responder(query, variables) });
    }
    throw new Error('gh inesperado: ' + args.join(' '));
  };
  return { gh, estado };
}

const ISSUE_12 = { __typename: 'Issue', id: 'I_12', number: 12, title: 'Cadastro', state: 'OPEN',
  body: '**Priority:** P1 · **Size:** M\n\nDescrição.', labels: { nodes: [{ name: 'tipo: bug' }, { name: 'prioridade: alta' }] } };
const PR_30 = { __typename: 'PullRequest', id: 'PR_30', number: 30, title: 'fix: cadastro', state: 'OPEN', merged: false,
  body: 'Closes #12', headRefName: 'fix/12-cadastro', labels: { nodes: [] }, closingIssuesReferences: { nodes: [{ number: 12 }] } };

function pastaTemporaria() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'kit-projeto-'));
}

const silencioso = { log: () => {} };

test('lê Priority/Size do corpo e mapeia labels um para um (P0 crítica … P3 baixa)', () => {
  assert.deepEqual(lerLinhaPrioridade('**Priority:** P3 · **Size:** XL'), { prioridade: 'P3', tamanho: 'XL' });
  assert.deepEqual(lerLinhaPrioridade('sem linha'), { prioridade: null, tamanho: null });
  assert.equal(prioridadeDasLabels(['prioridade: crítica']), 'P0');
  assert.equal(prioridadeDasLabels(['prioridade: alta']), 'P1');
  assert.equal(prioridadeDasLabels(['prioridade: média']), 'P2');
  assert.equal(prioridadeDasLabels(['prioridade: baixa']), 'P3');
  assert.equal(tipoDasLabels(['área: banco', 'tipo: segurança']), 'segurança');
  assert.equal(issueDaBranch('epic/42-cadastro'), 42);
  assert.equal(issueDaBranch('staging'), null);
  assert.equal(statusCanonico('in-progress'), 'In Progress');
  assert.equal(statusCanonico('Todo'), null);
});

test('configurar preserva as opções existentes do Status, cria Priority, Size e Type e grava a configuração', () => {
  const { gh, estado } = githubSimulado();
  const raiz = pastaTemporaria();
  const r = configurar(new ClienteProjeto(gh, silencioso), raiz, { numero: 3 });
  assert.equal(r.ok, true);
  const status = estado.campos.find((c) => c.name === 'Status');
  assert.deepEqual(status.options.map((o) => o.name), ['Backlog', 'Ready', 'In Progress', 'In Review', 'Done', 'Todo']);
  assert.equal(status.options.find((o) => o.name === 'In Progress').id, 'o_prog', 'id preservado — itens não perdem o valor');
  assert.equal(status.options.find((o) => o.name === 'Done').id, 'o_done');
  assert.ok(status.options.every((o) => o.description !== undefined));
  for (const nome of ['Priority', 'Size', 'Type']) assert.ok(estado.campos.some((c) => c.name === nome), nome);
  assert.deepEqual(estado.campos.find((c) => c.name === 'Priority').options.map((o) => o.name), ['P0', 'P1', 'P2', 'P3']);
  const config = lerConfig(raiz);
  assert.equal(config.numero, 3);
  assert.equal(config.tipoNativo, false);
  assert.match(r.relatorio.join('\n'), /Todo/, 'avisa da opção fora do kit');
});

test('configurar com --renomear reaproveita a opção (mesmo id) sob o nome do kit', () => {
  const { gh, estado } = githubSimulado();
  configurar(new ClienteProjeto(gh, silencioso), pastaTemporaria(), { numero: 3, renomear: { Todo: 'Backlog' } });
  const status = estado.campos.find((c) => c.name === 'Status');
  assert.equal(status.options.find((o) => o.name === 'Backlog').id, 'o_todo');
  assert.ok(!status.options.some((o) => o.name === 'Todo'));
});

test('configurar é idempotente: na segunda vez não muta nada', () => {
  const { gh, estado } = githubSimulado();
  const raiz = pastaTemporaria();
  configurar(new ClienteProjeto(gh, silencioso), raiz, { numero: 3 });
  const antes = estado.mutacoes.length;
  const r = configurar(new ClienteProjeto(gh, silencioso), raiz, {});
  assert.equal(estado.mutacoes.length, antes);
  assert.match(r.relatorio.join('\n'), /Status: em dia/);
});

test('configurar sem número lista os Projects e não muta', () => {
  const { gh, estado } = githubSimulado();
  const r = configurar(new ClienteProjeto(gh, silencioso), pastaTemporaria(), {});
  assert.equal(r.ok, false);
  assert.match(r.relatorio.join('\n'), /3 — Lumitrack/);
  assert.equal(estado.mutacoes.length, 0);
});

test('dry-run não executa nenhuma mutação', () => {
  const { gh, estado } = githubSimulado();
  const raiz = pastaTemporaria();
  configurar(new ClienteProjeto(gh, { dryRun: true, log: () => {} }), raiz, { numero: 3 });
  assert.equal(estado.mutacoes.length, 0);
  assert.equal(lerConfig(raiz), null);
});

test('item: adiciona a issue e preenche Status, Priority, Size e Type a partir do corpo e das labels', () => {
  const { gh, estado } = githubSimulado({ conteudos: { 12: ISSUE_12 } });
  const raiz = pastaTemporaria();
  const cliente = new ClienteProjeto(gh, silencioso);
  configurar(cliente, raiz, { numero: 3 });
  const r = atualizarItem(cliente, raiz, 12, { status: 'ready' });
  assert.deepEqual(r.valores, { status: 'Ready', prioridade: 'P1', tamanho: 'M', tipo: 'bug' });
  const opcao = (campo, nome) => estado.campos.find((c) => c.name === campo).options.find((o) => o.name === nome).id;
  const definidos = estado.valores.map((v) => v.o);
  for (const [campo, nome] of [['Status', 'Ready'], ['Priority', 'P1'], ['Size', 'M'], ['Type', 'bug']]) {
    assert.ok(definidos.includes(opcao(campo, nome)), `${campo}=${nome}`);
  }
});

test('item: PR herda Type, Priority e Size da issue que fecha', () => {
  const { gh, estado } = githubSimulado({ conteudos: { 12: ISSUE_12, 30: PR_30 } });
  const raiz = pastaTemporaria();
  const cliente = new ClienteProjeto(gh, silencioso);
  configurar(cliente, raiz, { numero: 3 });
  const r = atualizarItem(cliente, raiz, 30, { status: 'In Review' });
  assert.equal(r.origem, 12);
  assert.deepEqual(r.valores, { status: 'In Review', prioridade: 'P1', tamanho: 'M', tipo: 'bug' });
  assert.ok(estado.itens.PR_30, 'PR adicionado ao Project');
});

test('item: em organização com tipos nativos, define o tipo da issue em vez de um campo', () => {
  const { gh, estado } = githubSimulado({ dono: 'Organization', tiposNativos: ['Task', 'Bug', 'Feature'], conteudos: { 12: ISSUE_12 } });
  const raiz = pastaTemporaria();
  const cliente = new ClienteProjeto(gh, silencioso);
  configurar(cliente, raiz, { numero: 3 });
  assert.equal(lerConfig(raiz).tipoNativo, true);
  assert.ok(!estado.campos.some((c) => c.name === 'Type'), 'não cria campo Type');
  atualizarItem(cliente, raiz, 12, {});
  assert.equal(estado.tiposIssue.I_12, 'IT_1', 'tipo: bug → Bug');
});

test('item recusa status fora do fluxo e Project não configurado', () => {
  const { gh } = githubSimulado({ conteudos: { 12: ISSUE_12 } });
  const raiz = pastaTemporaria();
  assert.throws(() => atualizarItem(new ClienteProjeto(gh, silencioso), raiz, 12, {}), /não configurado/);
  configurar(new ClienteProjeto(gh, silencioso), raiz, { numero: 3 });
  assert.throws(() => atualizarItem(new ClienteProjeto(gh, silencioso), raiz, 12, { status: 'Todo' }), /Status inválido/);
});

test('listar devolve campos, estado e pai de cada item', () => {
  const { gh } = githubSimulado();
  const raiz = pastaTemporaria();
  configurar(new ClienteProjeto(gh, silencioso), raiz, { numero: 3 });
  const itens = listarItens(new ClienteProjeto(gh, silencioso), raiz);
  assert.deepEqual(itens[0].campos, { Status: 'In Review', Priority: 'P1' });
  assert.equal(itens[0].pai, 4);
});

const EPICO_4 = { __typename: 'Issue', id: 'I_4', number: 4, title: '[Épico] Cadastro', state: 'OPEN', parent: null,
  body: '**Priority:** P0 · **Size:** L', labels: { nodes: [{ name: 'épico' }, { name: 'tipo: feature' }, { name: 'prioridade: crítica' }] } };
const SUB_5 = { __typename: 'Issue', id: 'I_5', number: 5, title: 'API de cadastro', state: 'OPEN', parent: { number: 4 },
  body: '**Priority:** P0 · **Size:** M', labels: { nodes: [{ name: 'tipo: feature' }, { name: 'prioridade: crítica' }] } };
const SUB_6 = { ...SUB_5, id: 'I_6', number: 6, title: 'Tela de cadastro' };
const PR_40 = { __typename: 'PullRequest', id: 'PR_40', number: 40, title: 'feat: cadastro', state: 'OPEN', merged: false,
  body: 'Closes #4', headRefName: 'epic/4-cadastro', labels: { nodes: [] }, closingIssuesReferences: { nodes: [{ number: 4 }] } };

function cenarioEpico(status = {}) {
  const sim = githubSimulado({ conteudos: { 4: EPICO_4, 5: SUB_5, 6: SUB_6, 12: ISSUE_12, 30: PR_30, 40: PR_40 }, status });
  const raiz = pastaTemporaria();
  const cliente = new ClienteProjeto(sim.gh, silencioso);
  configurar(cliente, raiz, { numero: 3 });
  return { ...sim, raiz, cliente };
}

test('fluxo do épico: primeira sub-issue inicia o épico, a segunda não mexe nele; sub-issue concluída vai para Done', () => {
  const { estado, raiz, cliente } = cenarioEpico({ I_4: 'Ready', I_5: 'Ready', I_6: 'Backlog' });
  assert.deepEqual(iniciar(cliente, raiz, 5), ['#5 → In Progress', 'épico #4 → In Progress']);
  assert.deepEqual(iniciar(cliente, raiz, 6), ['#6 → In Progress']);
  assert.deepEqual(concluir(cliente, raiz, 5), ['sub-issue #5 → Done']);
  assert.equal(estado.status.I_5, 'Done');
  assert.equal(estado.status.I_4, 'In Progress', 'o épico segue até o PR');
  assert.deepEqual(registrarPr(cliente, raiz, 40), ['PR #40 → In Review (campos de #4)', '#4 → In Review']);
  assert.equal(estado.status.PR_40, 'In Review');
  assert.equal(estado.status.I_5, 'Done', 'sub-issue concluída não volta');
});

test('fluxo da issue individual: In Progress ao iniciar, segue ao concluir, In Review no PR', () => {
  const { estado, raiz, cliente } = cenarioEpico({ I_12: 'Ready' });
  assert.deepEqual(iniciar(cliente, raiz, 12), ['#12 → In Progress']);
  assert.match(concluir(cliente, raiz, 12)[0], /segue em In Progress até o PR/);
  assert.equal(estado.status.I_12, 'In Progress');
  registrarPr(cliente, raiz, 30);
  assert.equal(estado.status.I_12, 'In Review');
  assert.equal(estado.status.PR_30, 'In Review');
});

test('iniciar não rebaixa épico que já está em andamento e info identifica o papel', () => {
  const { raiz, cliente } = cenarioEpico({ I_4: 'In Review', I_5: 'Backlog' });
  assert.deepEqual(iniciar(cliente, raiz, 5), ['#5 → In Progress']);
  assert.equal(info(cliente, raiz, 5).papel, 'sub-issue');
  assert.equal(info(cliente, raiz, 4).papel, 'épico');
  assert.equal(info(cliente, raiz, 12).papel, 'issue');
  assert.equal(info(cliente, raiz, 40).papel, 'pr');
});
