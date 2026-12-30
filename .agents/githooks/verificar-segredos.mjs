#!/usr/bin/env node
/**
 * Procura segredos (chaves, tokens, senhas) no que está para ser versionado, com o gitleaks.
 * Chamado pelos hooks de git do kit, no terminal do usuário:
 *
 * - `pre-commit`: o que está em staging, antes de entrar no histórico;
 * - `pre-push`: os commits que ainda não estão no remoto — pega o que passou por
 *   `git commit --no-verify` ou foi commitado antes de o hook existir.
 *
 * Uso à mão, na raiz do repositório:
 *   node .agents/githooks/verificar-segredos.mjs commit      o que está em staging
 *   node .agents/githooks/verificar-segredos.mjs verificar   só confere se o gitleaks está instalado
 *
 * Sem gitleaks, ou com versão antiga, a operação é recusada: uma proteção que se desliga em
 * silêncio é pior do que nenhuma. O segredo nunca aparece na saída (`--redact`).
 *
 * Falso positivo: comentário `gitleaks:allow` na linha, ou o *fingerprint* do achado em
 * `.gitleaksignore`. A variável `KIT_GITLEAKS` indica o executável quando ele não está no PATH.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Primeira versão com o comando `gitleaks git` (antes: `protect` e `detect`). */
export const VERSAO_MINIMA = [8, 19, 0];

/** Código de saída pedido ao gitleaks para "encontrei segredo", distinto do 1 de erro. */
const CODIGO_ACHADO = 42;

/** SHA nulo: referência apagada ou inexistente no remoto. */
const SHA_NULO = /^0+$/;

export const COMO_INSTALAR =
  'Instale o gitleaks 8.19 ou mais novo:\n' +
  '  Linux:   baixe gitleaks_<versão>_linux_x64.tar.gz em https://github.com/gitleaks/gitleaks/releases e ponha o\n' +
  '           executável no PATH (ex.: ~/.local/bin). O pacote do apt no Ubuntu 24.04/Mint 22 é o 8.16, antigo demais.\n' +
  '  macOS:   brew install gitleaks\n' +
  '  Windows: baixe o .zip da mesma página e ponha o gitleaks.exe no PATH.';

/**
 * Executa o gitleaks. `KIT_GITLEAKS` pode apontar para um executável ou para um script `.mjs`.
 *
 * @param {string[]} args Argumentos.
 * @param {Record<string, string|undefined>} env Ambiente.
 * @param {'pipe'|'inherit'} saida Destino da saída.
 * @returns {import('node:child_process').SpawnSyncReturns<string>} Resultado.
 */
function gitleaks(args, env, saida) {
  const executavel = env.KIT_GITLEAKS || 'gitleaks';
  const stdio = saida === 'pipe' ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'];
  return executavel.endsWith('.mjs')
    ? spawnSync(process.execPath, [executavel, ...args], { env, stdio, encoding: 'utf8' })
    : spawnSync(executavel, args, { env, stdio, encoding: 'utf8' });
}

/**
 * Compara uma versão com a mínima.
 *
 * @param {string} texto Saída de `gitleaks version`.
 * @returns {boolean} true se atende; versão ilegível (compilação própria) conta como atendida,
 *   porque o comando inexistente falha em seguida.
 */
export function versaoAtende(texto) {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(texto || '');
  if (!m) return true;
  for (let i = 0; i < 3; i++) {
    const parte = Number(m[i + 1]);
    if (parte !== VERSAO_MINIMA[i]) return parte > VERSAO_MINIMA[i];
  }
  return true;
}

/**
 * Confere se o gitleaks está instalado numa versão que serve.
 *
 * @param {Record<string, string|undefined>} env Ambiente.
 * @returns {{ ok: boolean, mensagem: string }} Situação.
 */
export function conferirGitleaks(env) {
  const r = gitleaks(['version'], env, 'pipe');
  if (r.error || r.status !== 0) return { ok: false, mensagem: `gitleaks não encontrado.\n${COMO_INSTALAR}` };
  const versao = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (!versaoAtende(versao)) return { ok: false, mensagem: `gitleaks ${versao} é antigo demais.\n${COMO_INSTALAR}` };
  return { ok: true, mensagem: `gitleaks ${versao}` };
}

/**
 * Intervalos de commits que o push vai publicar e que nenhuma branch conhecida do remoto tem.
 *
 * @param {string} entrada Linhas do `pre-push`: `<ref local> <sha local> <ref remota> <sha remoto>`.
 * @param {string} remoto Nome do remoto (ou a URL, quando o push é feito direto para ela).
 * @returns {string[][]} Argumentos de `git log`, um grupo por referência enviada.
 */
export function intervalosDoPush(entrada, remoto) {
  const conhecidos = /^[\w.-]+(?:\/[\w.-]+)*$/.test(remoto || '') ? ['--not', `--remotes=${remoto}`] : [];
  const linhas = String(entrada || '').split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((p) => p.length === 4);
  if (linhas.length === 0) return [['HEAD', ...conhecidos]];
  return [...new Set(linhas.map(([, sha]) => sha).filter((sha) => !SHA_NULO.test(sha)))].map((sha) => [sha, ...conhecidos]);
}

/**
 * Traduz o resultado do gitleaks em código de saída do hook.
 *
 * @param {import('node:child_process').SpawnSyncReturns<string>} r Resultado.
 * @param {'commit'|'push'} operacao Operação em curso.
 * @returns {number} 0 libera, 1 recusa.
 */
function interpretar(r, operacao) {
  if (r.status === 0) return 0;
  if (r.status === CODIGO_ACHADO) {
    process.stderr.write(
      `kit: ${operacao} recusado — possível segredo encontrado (arquivo e linha acima; o valor foi ocultado).\n` +
      (operacao === 'commit'
        ? 'Tire o valor do arquivo, use variável de ambiente e repita o git add.\n'
        : 'O segredo já está num commit local: apagar a linha num commit novo não basta, é preciso reescrever o commit. Se ele já saiu desta máquina, revogue-o.\n') +
      'Falso positivo: comentário gitleaks:allow na linha, ou o fingerprint em .gitleaksignore.\n',
    );
  } else {
    process.stderr.write(`kit: ${operacao} recusado — o gitleaks falhou (código ${r.status}); os segredos não foram verificados.\n`);
  }
  return 1;
}

/**
 * Verifica o que está em staging.
 *
 * @param {Record<string, string|undefined>} env Ambiente.
 * @returns {number} Código de saída.
 */
export function verificarCommit(env) {
  const estado = conferirGitleaks(env);
  if (!estado.ok) {
    process.stderr.write(`kit: commit recusado — ${estado.mensagem}\n`);
    return 1;
  }
  const args = ['git', '--pre-commit', '--staged', '--redact', '--verbose', '--no-banner', `--exit-code=${CODIGO_ACHADO}`];
  return interpretar(gitleaks(args, env, 'inherit'), 'commit');
}

/**
 * Verifica os commits que o push vai publicar.
 *
 * @param {string} entrada Entrada padrão do `pre-push`.
 * @param {string} remoto Nome do remoto.
 * @param {Record<string, string|undefined>} env Ambiente.
 * @returns {number} Código de saída.
 */
export function verificarPush(entrada, remoto, env) {
  const pendentes = intervalosDoPush(entrada, remoto).filter((intervalo) => {
    const r = spawnSync('git', ['rev-list', '-n', '1', ...intervalo], { env, encoding: 'utf8' });
    return r.status !== 0 || r.stdout.trim() !== '';
  });
  if (pendentes.length === 0) return 0;
  const estado = conferirGitleaks(env);
  if (!estado.ok) {
    process.stderr.write(`kit: push recusado — ${estado.mensagem}\n`);
    return 1;
  }
  for (const intervalo of pendentes) {
    const args = ['git', `--log-opts=${intervalo.join(' ')}`, '--redact', '--verbose', '--no-banner', `--exit-code=${CODIGO_ACHADO}`];
    if (interpretar(gitleaks(args, env, 'inherit'), 'push') !== 0) return 1;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [modo, remoto] = process.argv.slice(2);
  if (modo === 'commit') process.exitCode = verificarCommit(process.env);
  else if (modo === 'push') process.exitCode = verificarPush(process.stdin.isTTY ? '' : fs.readFileSync(0, 'utf8'), remoto || '', process.env);
  else if (modo === 'verificar') {
    const estado = conferirGitleaks(process.env);
    (estado.ok ? console.log : console.error)(estado.mensagem);
    process.exitCode = estado.ok ? 0 : 1;
  } else {
    console.error('Uso: node .agents/githooks/verificar-segredos.mjs commit | push <remoto> | verificar');
    process.exitCode = 1;
  }
}
