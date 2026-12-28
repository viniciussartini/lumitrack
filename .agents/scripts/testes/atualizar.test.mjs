/**
 * Testes da atualização de versão do kit: plano de três vias e aplicação.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/atualizar.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aplicarAtualizacao, combinar, formatarPlano, lerArgumentos, nomeNoTitulo, PASTA_ATUALIZACAO, planejarAtualizacao, versaoDoKit } from '../atualizar-kit.mjs';
import { condicoesDeGit } from '../migrar-v23-v24.mjs';

/** Cria uma árvore temporária a partir de um mapa caminho → conteúdo. */
function arvore(arquivos) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-atualizar-teste-'));
  for (const [rel, texto] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), texto);
  }
  return dir;
}

const A = '.agents/context/08-git.md';
const linhas = (...l) => l.join('\n') + '\n';

test('planejarAtualizacao escolhe a ação de cada arquivo', () => {
  const base = arvore({
    'AGENTS.md': 'v1\n', 'CLAUDE.md': 'igual\n', [A]: linhas('a', 'b', 'c', 'd', 'e'), '.agents/scripts/x.mjs': 'um\n',
    '.agents/scripts/velho.mjs': 'v\n', '.agents/scripts/velho2.mjs': 'v\n', '.claude/skills/s/SKILL.md': 'g1\n', '.agents/scripts/apagado.mjs': '1\n',
  });
  const novo = arvore({
    'AGENTS.md': 'v2\n', 'CLAUDE.md': 'igual\n', [A]: linhas('a', 'b', 'c', 'd', 'E'), '.agents/scripts/x.mjs': 'dois\n',
    '.githooks/pre-commit': 'hook\n', '.claude/skills/s/SKILL.md': 'g2\n', '.agents/scripts/apagado.mjs': '2\n',
  });
  const projeto = arvore({
    'AGENTS.md': 'v1\r\n', 'CLAUDE.md': 'do projeto\n', [A]: linhas('A', 'b', 'c', 'd', 'e'), '.agents/scripts/x.mjs': 'três\n',
    '.agents/scripts/velho.mjs': 'v\n', '.agents/scripts/velho2.mjs': 'mexido\n', '.claude/skills/s/SKILL.md': 'g1\n',
    '.agents/config/ci-local.json': '{}', '.agents/skills/propria/SKILL.md': 'minha\n',
  });
  const acoes = planejarAtualizacao(base, novo, projeto);
  const tipos = Object.fromEntries(acoes.map((a) => [a.arquivo, a.tipo]));
  assert.deepEqual(tipos, {
    'AGENTS.md': 'copiar', [A]: 'combinar', '.agents/scripts/x.mjs': 'conflito', '.githooks/pre-commit': 'copiar',
    '.agents/scripts/velho.mjs': 'remover', '.agents/scripts/velho2.mjs': 'manter', '.agents/scripts/apagado.mjs': 'manter',
  });
  assert.match(formatarPlano(acoes, 'v1', 'v2'), /Resolver à mão/);

  aplicarAtualizacao(novo, projeto, acoes);
  const ler = (rel) => fs.readFileSync(path.join(projeto, rel), 'utf8');
  assert.equal(ler('AGENTS.md'), 'v2\n');
  assert.equal(ler('CLAUDE.md'), 'do projeto\n', 'o que o kit não mudou não é tocado');
  assert.equal(ler(A), linhas('A', 'b', 'c', 'd', 'E'), 'as duas mudanças ficam');
  assert.equal(ler('.agents/scripts/x.mjs'), 'três\n', 'com conflito, o arquivo do projeto fica intacto');
  assert.match(ler(`${PASTA_ATUALIZACAO}/.agents/scripts/x.mjs`), /<<<<<<< projeto[\s\S]*três[\s\S]*dois[\s\S]*>>>>>>> kit novo/);
  assert.equal(fs.existsSync(path.join(projeto, '.agents/scripts/velho.mjs')), false);
  assert.equal(ler('.agents/scripts/velho2.mjs'), 'mexido\n');
  assert.equal(ler('.agents/skills/propria/SKILL.md'), 'minha\n');
  assert.equal(ler('.agents/config/ci-local.json'), '{}');
  assert.deepEqual(planejarAtualizacao(base, novo, projeto).map((a) => a.tipo).filter((t) => t === 'copiar'), [], 'repetir não recopia');
});

test('combinar conta os conflitos e preserva os dois lados quando não há', () => {
  assert.deepEqual(combinar('a\nb\nc\nd\nX\n', 'a\nb\nc\nd\ne\n', 'Y\nb\nc\nd\ne\n'), { texto: 'Y\nb\nc\nd\nX\n', conflitos: 0 });
  assert.equal(combinar('x\n', 'a\n', 'y\n').conflitos, 1);
});

test('título com o nome do projeto e contexto preenchido não viram conflito', () => {
  const base = arvore({ 'AGENTS.md': '# {NOME DO PROJETO} - Guia\n\nregra antiga\n', '.agents/context/04-tech-stack.md': 'intro\n- Banco: `[PREENCHER]` - qual\n' });
  const novo = arvore({ 'AGENTS.md': '# {NOME DO PROJETO}: Guia\n\nregra nova\n', '.agents/context/04-tech-stack.md': 'intro nova\n- Banco: `[PREENCHER]`: qual\n' });
  const projeto = arvore({ 'AGENTS.md': '# Loja $1 - Guia\n\nregra antiga\n', '.agents/context/04-tech-stack.md': 'intro\n- Banco: PostgreSQL\n' });
  const acoes = planejarAtualizacao(base, novo, projeto);
  assert.deepEqual(acoes.map((a) => a.tipo), ['combinar', 'combinar']);
  assert.equal(acoes.find((a) => a.arquivo === 'AGENTS.md').texto, '# Loja $1: Guia\n\nregra nova\n');
  assert.match(acoes.find((a) => a.arquivo.includes('04-')).texto, /- Banco: PostgreSQL/);
  assert.equal(nomeNoTitulo('# Outro título\n', '# {NOME DO PROJETO} - Guia\n'), '{NOME DO PROJETO}');
});

test('versaoDoKit, argumentos e condições', () => {
  assert.equal(versaoDoKit(arvore({ 'README-DO-KIT.md': '**Versão do kit: v24.** Vindo da v23?\n' })), 'v24');
  assert.equal(versaoDoKit(arvore({ 'README-DO-KIT.md': '**Versão do kit: v24.1.** Vindo da v24?\n' })), 'v24.1');
  assert.equal(versaoDoKit(arvore({})), '');
  assert.throws(() => lerArgumentos(['--destino', '.']), /--base/);
  assert.throws(() => lerArgumentos(['--x']), /desconhecido/);
  assert.match(condicoesDeGit(arvore({}), { CLAUDECODE: '1' }, 'chore/x').join('\n'), /chamada por um agente[\s\S]*não é um repositório git/);
});
