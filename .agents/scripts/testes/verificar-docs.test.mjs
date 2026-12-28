/**
 * Testes do verificador de documentação da skill `documentacao-projeto` dentro do kit.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/verificar-docs.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = path.join(RAIZ, '.agents', 'skills', 'documentacao-projeto', 'scripts', 'verificar-docs.mjs');

/** Cria um projeto temporário a partir de um mapa caminho → conteúdo. */
function projeto(arquivos) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-docs-'));
  for (const [rel, texto] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), texto);
  }
  return dir;
}

/** Roda o verificador e devolve o código de saída com o resultado em JSON. */
function verificar(dir) {
  const r = spawnSync(process.execPath, [SCRIPT, dir, '--json'], { encoding: 'utf8' });
  return { status: r.status, ...JSON.parse(r.stdout) };
}

test('projeto recém-criado com o kit, sem documentação, passa sem erro nem aviso', () => {
  const modelo = fs.readFileSync(path.join(RAIZ, '.agents', 'context', '02-requisitos.md'), 'utf8');
  const dir = projeto({
    'README-DO-KIT.md': 'Veja `.agents/docs/roadmap.md` e [x](nao-existe.md).\n',
    '.agents/context/02-requisitos.md': modelo.includes('[PREENCHER]') ? modelo : '# 02\n`[PREENCHER]` RF01: ...\n',
  });
  const r = verificar(dir);
  assert.deepEqual([r.status, r.erros, r.avisos], [0, [], []]);
});

test('erro bloqueia: link quebrado, comando inexistente, marcador aberto e requisito desconhecido', () => {
  const dir = projeto({
    'package.json': '{"scripts":{"dev":"vite"}}',
    'README.md': '[guia](docs/guia.md)\n\n`npm run start`\n\n[VERIFICAR: porta]\n\nAtende RF09.\n',
    '.agents/context/02-requisitos.md': '> Exemplo: RF07\n\n- RF01: o sistema deve permitir entrar.\n',
  });
  const r = verificar(dir);
  assert.equal(r.status, 1);
  for (const trecho of ['link quebrado', 'comando inexistente', 'marcador aberto', 'RF09']) {
    assert.ok(r.erros.some((e) => e.includes(trecho)), trecho);
  }
  assert.ok(r.avisos.some((a) => /RF01/.test(a) && !/RF07/.test(a)), 'exemplo do guia não conta como requisito');
});

test('documento envelhecido só avisa, sem bloquear', () => {
  const dir = projeto({ 'src/a.ts': 'export const a = 1;\n', 'docs/a.md': '<!-- doc: fontes=src/** -->\n# A\n' });
  assert.equal(spawnSync(process.execPath, [SCRIPT, dir, '--carimbar', 'docs/a.md']).status, 0);
  assert.deepEqual(verificar(dir).avisos, []);
  fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export const a = 2;\n');
  const r = verificar(dir);
  assert.equal(r.status, 0);
  assert.match(r.avisos.join(), /as fontes mudaram/);
});
