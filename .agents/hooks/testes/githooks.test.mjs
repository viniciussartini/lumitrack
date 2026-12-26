/**
 * Testes da camada de git dos guard-rails: detecção de agente, hooks reais num
 * repositório temporário e instalador (inclusive com Husky).
 * Rodar a partir da raiz do repositório: node --test ".agents/hooks/testes/githooks.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectarAgente } from '../../githooks/bloquear-agente.mjs';

const RAIZ_KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TEM_GIT = spawnSync('git', ['--version']).status === 0;

/** Ambiente sem nenhum sinal de agente, para simular o terminal do usuário. */
function ambienteHumano() {
  const env = { ...process.env };
  for (const v of ['KIT_AGENTE', 'CLAUDECODE', 'CURSOR_AGENT', 'CODEX_SANDBOX', 'CODEX_SANDBOX_NETWORK_DISABLED']) delete env[v];
  // Sem a configuração global e a de sistema: assinatura de commit e afins da máquina
  // de quem roda não podem mudar o resultado (com chave protegida por senha, o commit
  // no repositório temporário trava até falhar).
  env.GIT_CONFIG_GLOBAL = os.devNull;
  env.GIT_CONFIG_NOSYSTEM = '1';
  return env;
}

/**
 * Cria um repositório temporário com os arquivos do kit necessários aos hooks.
 *
 * @returns {string} Caminho do repositório.
 */
function repositorioTemporario() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-githooks-'));
  for (const rel of ['.githooks', '.agents/githooks', '.agents/scripts']) {
    fs.cpSync(path.join(RAIZ_KIT, rel), path.join(dir, rel), { recursive: true });
  }
  const git = (...args) => execFileSync('git', args, { cwd: dir, env: ambienteHumano(), stdio: 'ignore' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'teste@kit');
  git('config', 'user.name', 'teste');
  return dir;
}

/** Roda git no repositório com o ambiente dado e devolve o status. */
function git(dir, env, ...args) {
  return spawnSync('git', args, { cwd: dir, env, encoding: 'utf8' });
}

test('detectarAgente reconhece os sinais de cada ferramenta e ignora o terminal do usuário', () => {
  assert.equal(detectarAgente({ KIT_AGENTE: 'codex' }).ferramenta, 'codex');
  assert.equal(detectarAgente({ CLAUDECODE: '1' }).ferramenta, 'Claude Code');
  assert.equal(detectarAgente({ CURSOR_AGENT: '1' }).ferramenta, 'Cursor');
  assert.equal(detectarAgente({ CODEX_SANDBOX: 'seatbelt' }).ferramenta, 'Codex');
  assert.equal(detectarAgente({ CLAUDECODE: '0', PATH: '/usr/bin' }), null);
  assert.equal(detectarAgente({}), null);
});

test('hooks de git recusam commit, merge e push do agente, mesmo com --no-verify, e liberam o usuário', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const humano = ambienteHumano();
  const agente = { ...humano, KIT_AGENTE: 'teste' };
  execFileSync('node', [path.join(dir, '.agents/scripts/instalar-githooks.mjs')], { cwd: dir, env: humano, stdio: 'ignore' });
  assert.equal(git(dir, humano, 'config', '--get', 'core.hooksPath').stdout.trim(), '.githooks');

  fs.writeFileSync(path.join(dir, 'a.txt'), '1');
  git(dir, humano, 'add', 'a.txt');
  assert.equal(git(dir, humano, 'commit', '-qm', 'base').status, 0, 'commit do usuário deve passar');

  fs.writeFileSync(path.join(dir, 'a.txt'), '2');
  git(dir, agente, 'add', 'a.txt');
  const commitAgente = git(dir, agente, 'commit', '-qm', 'agente');
  assert.notEqual(commitAgente.status, 0, 'commit do agente deve falhar');
  assert.match(commitAgente.stderr, /Bloqueado pelo kit/);
  assert.notEqual(git(dir, agente, 'commit', '-qm', 'agente', '--no-verify').status, 0, '--no-verify não pode liberar');

  git(dir, humano, 'commit', '-qm', 'segundo');
  git(dir, humano, 'switch', '-qc', 'outra');
  fs.writeFileSync(path.join(dir, 'b.txt'), 'b');
  git(dir, humano, 'add', 'b.txt');
  git(dir, humano, 'commit', '-qm', 'outra');
  git(dir, humano, 'switch', '-q', 'main');
  assert.notEqual(git(dir, agente, 'merge', '--no-ff', '--no-verify', '-m', 'm', 'outra').status, 0, 'merge do agente deve falhar');
  git(dir, humano, 'merge', '--abort');
  assert.notEqual(git(dir, agente, 'cherry-pick', 'outra').status, 0, 'cherry-pick do agente deve falhar');

  const remoto = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-remoto-'));
  execFileSync('git', ['init', '-q', '--bare', remoto]);
  git(dir, humano, 'remote', 'add', 'origem', remoto);
  assert.notEqual(git(dir, agente, 'push', '-q', 'origem', 'main').status, 0, 'push do agente deve falhar');
  assert.equal(git(dir, { ...humano, KIT_PULAR_CI_LOCAL: '1' }, 'push', '-q', 'origem', 'main').status, 0, 'push do usuário deve passar');
});

test('reference-transaction recusa commit novo do agente gravado sem hook de commit e libera branch e avanço', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const humano = ambienteHumano();
  const agente = { ...humano, KIT_AGENTE: 'teste' };
  execFileSync('node', [path.join(dir, '.agents/scripts/instalar-githooks.mjs')], { cwd: dir, env: humano, stdio: 'ignore' });
  fs.writeFileSync(path.join(dir, 'a.txt'), '1');
  git(dir, humano, 'add', 'a.txt');
  git(dir, humano, 'commit', '-qm', 'base');
  const base = git(dir, humano, 'rev-parse', 'HEAD').stdout.trim();

  const arvore = git(dir, agente, 'rev-parse', 'HEAD^{tree}').stdout.trim();
  const solto = git(dir, agente, 'commit-tree', arvore, '-p', base, '-m', 'sem hook').stdout.trim();
  assert.match(solto, /^[0-9a-f]{40}$/, 'o objeto é criado, mas fica solto');
  const gravar = git(dir, agente, 'update-ref', 'refs/heads/main', solto);
  assert.notEqual(gravar.status, 0, 'update-ref do agente para commit novo deve falhar');
  assert.match(gravar.stderr, /reference-transaction/);
  assert.equal(git(dir, humano, 'rev-parse', 'main').stdout.trim(), base, 'a branch não andou');
  assert.notEqual(git(dir, agente, 'branch', 'outra', solto).status, 0, 'branch nova apontando para commit novo também falha');

  assert.equal(git(dir, agente, 'branch', 'feat/1-x').status, 0, 'criar branch num commit existente é permitido');
  assert.equal(git(dir, agente, 'switch', '-q', 'feat/1-x').status, 0, 'trocar de branch é permitido');
  git(dir, humano, 'switch', '-q', 'main');
  fs.writeFileSync(path.join(dir, 'a.txt'), '2');
  git(dir, humano, 'commit', '-qam', 'segundo');
  git(dir, agente, 'switch', '-q', 'feat/1-x');
  assert.equal(git(dir, agente, 'merge', '-q', '--ff-only', 'main').status, 0, 'avançar para commit que já existe é permitido');
  assert.equal(git(dir, humano, 'update-ref', 'refs/heads/feat/1-x', solto).status, 0, 'o usuário não é afetado');
});

test('pre-push do usuário roda a etapa rápida do CI local e recusa o push quando ela falha', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const humano = ambienteHumano();
  execFileSync('node', [path.join(dir, '.agents/scripts/instalar-githooks.mjs')], { cwd: dir, env: humano, stdio: 'ignore' });
  fs.mkdirSync(path.join(dir, '.agents', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.agents', 'config', 'ci-local.json'), JSON.stringify({
    etapas: { rapida: ['lint'] },
    modulos: [{ nome: 'm', diretorio: '.', comandos: { lint: 'node -e "process.exit(Number(process.env.FALHAR || 0))"' } }],
  }));
  fs.writeFileSync(path.join(dir, 'a.txt'), '1');
  git(dir, humano, 'add', '.');
  git(dir, humano, 'commit', '-qm', 'base');
  const remoto = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-remoto-'));
  execFileSync('git', ['init', '-q', '--bare', remoto]);
  git(dir, humano, 'remote', 'add', 'origem', remoto);

  const falha = git(dir, { ...humano, FALHAR: '1' }, 'push', '-q', 'origem', 'main');
  assert.notEqual(falha.status, 0, 'lint falhando recusa o push');
  assert.match(falha.stderr, /etapa rápida do CI local falhou/);
  assert.equal(git(dir, { ...humano, FALHAR: '1', KIT_PULAR_CI_LOCAL: '1' }, 'push', '-q', 'origem', 'main').status, 0, 'o usuário pode pular');
  git(dir, humano, 'push', '-q', 'origem', 'main:outra');
  assert.equal(git(dir, { ...humano, FALHAR: '1' }, 'push', '-q', 'origem', '--delete', 'outra').status, 0, 'apagar branch remota não roda o CI');
  fs.writeFileSync(path.join(dir, 'a.txt'), '2');
  git(dir, humano, 'commit', '-qam', 'segundo');
  assert.equal(git(dir, humano, 'push', '-q', 'origem', 'main').status, 0, 'lint passando libera o push');
});

test('instalador integra com Husky sem trocar o core.hooksPath', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const humano = ambienteHumano();
  fs.mkdirSync(path.join(dir, '.husky', '_'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.husky', 'pre-push'), 'npm test\n');
  git(dir, humano, 'config', 'core.hooksPath', '.husky/_');
  const instalador = path.join(dir, '.agents/scripts/instalar-githooks.mjs');

  assert.notEqual(spawnSync('node', [instalador, '--verificar'], { cwd: dir, env: humano }).status, 0, 'antes: inativo');
  execFileSync('node', [instalador], { cwd: dir, env: humano, stdio: 'ignore' });
  assert.equal(git(dir, humano, 'config', '--get', 'core.hooksPath').stdout.trim(), '.husky/_');
  const prePush = fs.readFileSync(path.join(dir, '.husky', 'pre-push'), 'utf8');
  assert.match(prePush, /^npm test\n/, 'conteúdo existente preservado');
  assert.match(prePush, /bloquear-agente\.mjs pre-push/);
  assert.ok(fs.existsSync(path.join(dir, '.husky', 'prepare-commit-msg')));
  assert.match(fs.readFileSync(path.join(dir, '.husky', '_', 'reference-transaction'), 'utf8'), /bloquear-agente\.mjs reference-transaction/,
    'o Husky não encaminha reference-transaction: o kit o põe na pasta do core.hooksPath');
  assert.equal(spawnSync('node', [instalador, '--verificar'], { cwd: dir, env: humano }).status, 0, 'depois: ativo');

  execFileSync('node', [instalador], { cwd: dir, env: humano, stdio: 'ignore' });
  const contagem = fs.readFileSync(path.join(dir, '.husky', 'pre-push'), 'utf8').split('bloquear-agente.mjs').length - 1;
  assert.equal(contagem, 1, 'instalar de novo não duplica a linha');
});

test('instalador corrige CRLF nos scripts de .githooks', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const arq = path.join(dir, '.githooks', 'pre-push');
  fs.writeFileSync(arq, fs.readFileSync(arq, 'utf8').replace(/\n/g, '\r\n'));
  const r = spawnSync('node', [path.join(dir, '.agents/scripts/instalar-githooks.mjs')], { cwd: dir, env: ambienteHumano(), encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Fim de linha corrigido para LF em: \.githooks\/pre-push/);
  assert.ok(!fs.readFileSync(arq, 'utf8').includes('\r'));
});

test('instalador não mexe em gerenciador de hooks desconhecido', { skip: !TEM_GIT }, () => {
  const dir = repositorioTemporario();
  const humano = ambienteHumano();
  git(dir, humano, 'config', 'core.hooksPath', 'ferramentas/hooks');
  const r = spawnSync('node', [path.join(dir, '.agents/scripts/instalar-githooks.mjs')], { cwd: dir, env: humano, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Nada foi alterado/);
  assert.equal(git(dir, humano, 'config', '--get', 'core.hooksPath').stdout.trim(), 'ferramentas/hooks');
});
