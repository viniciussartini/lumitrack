/**
 * Testes da migração v23 → v24: plano, aplicação num projeto sintético, condições para
 * aplicar e correção da prioridade das issues.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/migrar.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  planejarMigracao, aplicarMigracao, formatarPlano, hashDe, caminhoNovo, reescreverCaminhos, secoes,
  condicoesParaAplicar, propostasDeIssues, executarIssues, lerArgumentos, PASTA_BACKUP,
} from '../migrar-v23-v24.mjs';

/** Grava um conjunto de arquivos (caminho relativo → conteúdo) numa pasta. */
function gravar(raiz, arquivos) {
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true });
    fs.writeFileSync(path.join(raiz, rel), conteudo);
  }
}

/**
 * Monta uma v24 mínima, um projeto v23 e o manifesto da v23 original (calculado antes das
 * alterações que o "projeto" fez).
 */
function cenario() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-migrar-'));
  const origem = path.join(base, 'v24');
  const destino = path.join(base, 'projeto');
  gravar(origem, {
    'AGENTS.md': '# Regras v24\n',
    'CLAUDE.md': '@AGENTS.md\n',
    '.agents/context/01-descricao.md': '# 01\n\n## Visão\n\n## Modo de trabalho\n',
    '.agents/context/04-tech-stack.md': '# 04\n\n## Linguagens e perfis\n',
    '.agents/context/05-security-standards.md': '# 05 v24\n',
    '.agents/docs/README.md': '# docs v24\n',
    '.agents/log/CHANGELOG.md': '# changelog v24\n',
    '.agents/hooks/guard-shell.mjs': 'export {};\n',
    '.githooks/pre-push': '#!/bin/sh\n',
    '.claude/settings.json': '{"v":24}\n',
    '.claude/skills/nova-feature/SKILL.md': 'ponteiro v24\n',
    '.github/dependabot.yml': 'version: 2 # v24\n',
    '.github/workflows/ci.yml': 'name: CI do kit\n',
  });
  fs.chmodSync(path.join(origem, '.githooks/pre-push'), 0o755);
  const v23 = {
    'CLAUDE.md': '# Regras v23\n',
    '.claude/project_context/01-descricao.md': '# 01\n\n## Visão\n[PREENCHER]\n',
    '.claude/project_context/04-tech-stack.md': '# 04\n\n## Referência de partida\n',
    '.claude/project_context/05-security-standards.md': '# 05 v23\n',
    '.claude/project_context/07-decisoes-em-aberto.md': '# 07\n',
    '.claude/docs/README.md': '# docs v23\n',
    '.claude/log/CHANGELOG.md': '# changelog v23\n',
    '.claude/hooks/block-git-commit-push.sh': '#!/bin/sh\n',
    '.claude/settings.json': '{"v":23}\n',
    '.claude/skills/nova-feature/SKILL.md': 'skill v23\n',
    '.github/dependabot.yml': 'version: 2 # v23\n',
  };
  gravar(destino, v23);
  const manifesto = Object.fromEntries(Object.keys(v23).map((rel) => [rel, hashDe(path.join(destino, rel))]));
  gravar(destino, {
    '.claude/project_context/01-descricao.md': '# 01\n\n## Visão\nLumitrack. Requisitos em `.claude/project_context/02-requisitos.md`.\n',
    '.claude/project_context/14-proprio.md': '# contexto extra do projeto\n',
    '.claude/project_context/05-security-standards.md': '# 05 v23 com regra do projeto\n',
    '.claude/docs/roadmap.md': '# Roadmap — ADRs em .claude/docs/adr/\n',
    '.claude/docs/adr/0001-stack.md': '# ADR\n',
    '.claude/log/entries/2026-11-01-feat-1-x.md': '# entrada\n',
    '.claude/settings.local.json': '{}\n',
    '.claude/skills/minha/SKILL.md': '---\nname: minha\n---\n',
    '.github/dependabot.yml': 'version: 2 # do projeto\n',
    '.github/workflows/ci.yml': 'name: CI antigo\n',
    '.github/workflows/deploy.yml': 'name: deploy\n',
    'README.md': '# Lumitrack\nRegras em .claude/project_context/03-arquitetura.md\n',
    'node_modules/pacote/README.md': 'cita .claude/docs/ mas é dependência\n',
  });
  fs.writeFileSync(path.join(destino, 'CLAUDE.md'), '# Regras v23\r\n');
  return { origem, destino, manifesto };
}

test('caminhoNovo, reescreverCaminhos e secoes', () => {
  assert.equal(caminhoNovo('.claude/project_context/01-descricao.md'), '.agents/context/01-descricao.md');
  assert.equal(caminhoNovo('.claude/log/entries/x.md'), '.agents/log/entries/x.md');
  assert.equal(caminhoNovo('.claude/settings.json'), '.claude/settings.json');
  assert.deepEqual(reescreverCaminhos('ver .claude/docs/adr/ e .claude/project_context/02.md'), { texto: 'ver .agents/docs/adr/ e .agents/context/02.md', trocas: 2 });
  assert.deepEqual(secoes('# T\n## 1. Visão\n## Modo de trabalho \n### sub\n'), ['Visão', 'Modo de trabalho']);
});

test('hashDe ignora a diferença de fim de linha', () => {
  const { destino, manifesto } = cenario();
  assert.equal(hashDe(path.join(destino, 'CLAUDE.md')), manifesto['CLAUDE.md'], 'CRLF não conta como personalização');
});

test('plano: o que é do projeto muda de lugar, o do kit é substituído, o personalizado ganha cópia', () => {
  const { origem, destino, manifesto } = cenario();
  const plano = planejarMigracao(origem, destino, manifesto);
  const por = (tipo) => plano.acoes.filter((a) => a.tipo === tipo).map((a) => a.de).sort();

  assert.deepEqual(por('mover'), [
    '.claude/docs/adr/0001-stack.md', '.claude/docs/roadmap.md', '.claude/log/entries/2026-11-01-feat-1-x.md',
    '.claude/project_context/01-descricao.md', '.claude/project_context/14-proprio.md',
  ]);
  assert.deepEqual(por('backup'), ['.claude/project_context/05-security-standards.md', '.github/workflows/ci.yml']);
  assert.ok(por('remover').includes('.claude/hooks/block-git-commit-push.sh'));
  assert.ok(por('remover').includes('.claude/project_context/04-tech-stack.md'), 'modelo sem preencher dá lugar ao da v24');
  assert.ok(por('remover').includes('.claude/log/CHANGELOG.md'));
  assert.ok(!por('remover').includes('.claude/skills/nova-feature/SKILL.md'), 'o ponteiro novo sobrescreve no mesmo caminho');
  assert.deepEqual(por('manter'), ['.claude/settings.local.json', '.claude/skills/minha/SKILL.md', '.github/dependabot.yml']);

  const copias = por('copiar');
  assert.ok(copias.includes('.agents/context/04-tech-stack.md'));
  assert.ok(!copias.includes('.agents/context/01-descricao.md'), 'o 01 do projeto ocupa o lugar do modelo');
  assert.ok(!copias.includes('.github/dependabot.yml'), 'o dependabot do projeto fica');
  assert.ok(copias.includes('CLAUDE.md') && copias.includes('.github/workflows/ci.yml'));
  assert.ok(!por('copiar').concat(por('remover')).includes('.github/workflows/deploy.yml'), 'arquivo que o kit não conhece não é tocado');

  const revisar = plano.revisar.join('\n');
  assert.match(revisar, /05-security-standards\.md: arquivo do kit alterado/);
  assert.match(revisar, /skills\/minha.*mova para \.agents\/skills/);
  assert.match(revisar, /ci\.yml: o workflow do projeto foi substituído/);
  assert.match(revisar, /01-descricao\.md: seções do modelo v24 que o seu arquivo não tem — "Modo de trabalho"/);
  assert.match(revisar, /^README\.md: ainda cita caminho da v23/m);
  assert.doesNotMatch(revisar, /node_modules|CLAUDE\.md: ainda cita|roadmap\.md: ainda cita/, 'dependência e arquivo que a migração já trata ficam de fora');
  assert.match(formatarPlano(plano), /## Revisar à mão — 6/);
});

test('aplicar: move com caminhos reescritos, copia a v24, guarda cópias e limpa as pastas antigas', () => {
  const { origem, destino, manifesto } = cenario();
  const { trocas } = aplicarMigracao(origem, destino, planejarMigracao(origem, destino, manifesto));
  const ler = (rel) => fs.readFileSync(path.join(destino, rel), 'utf8');

  assert.match(ler('.agents/context/01-descricao.md'), /Requisitos em `\.agents\/context\/02-requisitos\.md`/);
  assert.equal(ler('.agents/docs/roadmap.md'), '# Roadmap — ADRs em .agents/docs/adr/\n');
  assert.ok(trocas.some((t) => t.arquivo === '.agents/context/01-descricao.md' && t.trocas === 1));
  assert.equal(ler('.agents/context/14-proprio.md'), '# contexto extra do projeto\n');
  assert.equal(ler('.agents/context/05-security-standards.md'), '# 05 v24\n');
  assert.equal(ler(`${PASTA_BACKUP}/.claude/project_context/05-security-standards.md`), '# 05 v23 com regra do projeto\n');
  assert.equal(ler(`${PASTA_BACKUP}/.github/workflows/ci.yml`), 'name: CI antigo\n');
  assert.equal(ler('.github/workflows/ci.yml'), 'name: CI do kit\n');
  assert.equal(ler('.github/workflows/deploy.yml'), 'name: deploy\n');
  assert.equal(ler('.github/dependabot.yml'), 'version: 2 # do projeto\n');
  assert.equal(ler('CLAUDE.md'), '@AGENTS.md\n');
  assert.equal(ler('.claude/settings.json'), '{"v":24}\n');
  assert.equal(ler('.claude/skills/minha/SKILL.md'), '---\nname: minha\n---\n');
  assert.equal(ler('.agents/log/CHANGELOG.md'), '# changelog v24\n');
  assert.ok(fs.statSync(path.join(destino, '.githooks/pre-push')).mode & 0o100, 'hook de git continua executável');
  for (const pasta of ['.claude/project_context', '.claude/hooks', '.claude/docs', '.claude/log']) {
    assert.ok(!fs.existsSync(path.join(destino, pasta)), `${pasta} removida`);
  }
});

test('condicoesParaAplicar recusa agente, pasta sem git e destino já migrado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-migrar-'));
  fs.mkdirSync(path.join(dir, '.agents', 'context'), { recursive: true });
  const motivos = condicoesParaAplicar(dir, { CLAUDECODE: '1' }).join('\n');
  assert.match(motivos, /chamada por um agente \(Claude Code\)/);
  assert.match(motivos, /não é um repositório git/);
  assert.match(motivos, /já migrado/);
});

test('lerArgumentos exige o destino e entende --numeros com ou sem #', () => {
  assert.throws(() => lerArgumentos(['--aplicar']), /--destino/);
  const r = lerArgumentos(['--destino', '.', '--issues', '--numeros', '#12, 15']);
  assert.deepEqual([r.issues, r.numeros], [true, [12, 15]]);
  assert.throws(() => lerArgumentos(['--destino', '.', '--forcar']), /desconhecido/);
});

const ISSUES = [
  { number: 1, title: 'Achado ALTA', body: '**Priority:** P0 · **Size:** M\n\nTexto com P0 citado.', labels: [{ name: 'prioridade: alta' }, { name: 'tipo: segurança' }] },
  { number: 2, title: 'Achado MÉDIA', body: '**Priority:** P1 · **Size:** S', labels: [{ name: 'prioridade: média' }] },
  { number: 3, title: 'Achado BAIXA', body: '**Priority:** P2 · **Size:** XS', labels: [{ name: 'prioridade: baixa' }] },
  { number: 4, title: 'Crítica certa', body: '**Priority:** P0 · **Size:** L', labels: [{ name: 'prioridade: crítica' }] },
  { number: 5, title: 'Roadmap certo', body: '**Priority:** P1 · **Size:** M', labels: [{ name: 'prioridade: alta' }] },
  { number: 6, title: 'Sem linha', body: 'Corpo livre', labels: [{ name: 'prioridade: alta' }] },
  { number: 7, title: 'Sem label', body: '**Priority:** P0 · **Size:** M', labels: [] },
];

test('propostasDeIssues alinha o corpo à label e só troca a linha Priority', () => {
  const { corrigir, semLinha } = propostasDeIssues(ISSUES);
  assert.deepEqual(corrigir.map((c) => `#${c.numero} ${c.de}→${c.para}`), ['#1 P0→P1', '#2 P1→P2', '#3 P2→P3']);
  assert.equal(corrigir[0].corpo, '**Priority:** P1 · **Size:** M\n\nTexto com P0 citado.');
  assert.deepEqual(semLinha.map((s) => s.numero), [6]);
});

test('executarIssues: rascunho não edita; --aplicar exige --numeros e edita só o lote aprovado que ainda vale', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-migrar-'));
  const chamadas = [];
  const gh = (_d, args, entrada) => {
    chamadas.push({ args, entrada });
    return args[1] === 'list' ? JSON.stringify(ISSUES) : '';
  };
  const mensagens = [];
  const log = (m) => mensagens.push(m);
  assert.equal(executarIssues(dir, { aplicar: false, numeros: [] }, { gh, log }), 0);
  assert.equal(chamadas.filter((c) => c.args[1] === 'edit').length, 0);
  assert.match(mensagens.join('\n'), /--numeros 1,2,3/);

  assert.equal(executarIssues(dir, { aplicar: true, numeros: [] }, { gh, log }), 1, 'sem lote aprovado não aplica');
  chamadas.length = 0;
  mensagens.length = 0;
  assert.equal(executarIssues(dir, { aplicar: true, numeros: [1, 2, 5, 99] }, { gh, log }), 0);
  const edicoes = chamadas.filter((c) => c.args[1] === 'edit');
  assert.deepEqual(edicoes.map((e) => e.args[2]), ['1', '2']);
  assert.match(mensagens.join('\n'), /Ignoradas — não estão \(mais\) no rascunho: #5, #99/);
  assert.deepEqual(edicoes[0].args.slice(3), ['--body-file', '-']);
  assert.match(edicoes[1].entrada, /^\*\*Priority:\*\* P2/);
});
