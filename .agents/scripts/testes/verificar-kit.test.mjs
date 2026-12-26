/**
 * Testes do verificador de integridade do kit, sobre uma cópia dos arquivos versionados.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/verificar-kit.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ_KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/**
 * Copia os arquivos versionados para um diretório temporário, sem os arquivos pessoais
 * da máquina de quem roda o teste.
 *
 * @returns {string} Caminho da cópia.
 */
function copiaDoRepositorio() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-verificar-'));
  const versionados = execFileSync('git', ['ls-files', '-z'], { cwd: RAIZ_KIT, encoding: 'utf8' });
  for (const rel of versionados.split('\0').filter(Boolean)) {
    const origem = path.join(RAIZ_KIT, rel);
    if (!fs.existsSync(origem)) continue;
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.copyFileSync(origem, path.join(dir, rel));
  }
  return dir;
}

test('configurações pessoais do Claude Code não entram na checagem de caminhos antigos', () => {
  const dir = copiaDoRepositorio();
  const pessoal = path.join(dir, '.claude', 'settings.local.json');
  fs.mkdirSync(path.dirname(pessoal), { recursive: true });
  // Montado em partes para este arquivo não conter o caminho que o verificador procura.
  const caminhoAntigo = ['.claude', 'docs', 'roadmap.md'].join('/');
  fs.writeFileSync(pessoal, JSON.stringify({ permissions: { allow: [`Bash(cat ${caminhoAntigo})`] } }));

  const r = spawnSync('node', [path.join(dir, '.agents/scripts/verificar-kit.mjs')], { cwd: dir, encoding: 'utf8' });

  assert.equal(r.status, 0, r.stderr);
  fs.rmSync(dir, { recursive: true, force: true });
});
