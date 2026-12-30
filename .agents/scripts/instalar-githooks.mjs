#!/usr/bin/env node
/**
 * Ativa os hooks de git do kit neste clone. É configuração local do git (não vai no
 * repositório), então roda uma vez por máquina — o `configurar-kit` e o onboarding chamam.
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/instalar-githooks.mjs             ativa
 *   node .agents/scripts/instalar-githooks.mjs --verificar só informa o estado (sai com 1 se inativo)
 *
 * Casos:
 * - sem `core.hooksPath`, ou já `.githooks` → define `core.hooksPath=.githooks`;
 * - Husky (`core.hooksPath` em `.husky/...`) → acrescenta a chamada do kit em
 *   `.husky/pre-commit`, `.husky/prepare-commit-msg`, `.husky/pre-applypatch` e `.husky/pre-push`, e copia o
 *   `reference-transaction` do kit para a pasta do `core.hooksPath` (o Husky não cria esse hook);
 * - outro gerenciador de hooks → não altera nada e mostra o que acrescentar.
 *
 * Nos três casos informa se o gitleaks está instalado: sem ele, commit e push são recusados.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { conferirGitleaks } from '../githooks/verificar-segredos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const HOOKS_DO_KIT = ['pre-commit', 'prepare-commit-msg', 'pre-applypatch', 'pre-push', 'reference-transaction'];

/** Hooks que o Husky não encaminha: vão direto para a pasta do `core.hooksPath`. */
export const HOOKS_DIRETOS = ['reference-transaction'];
export const MARCA = 'bloquear-agente.mjs';

/**
 * Linha que um hook do Husky precisa ter para chamar o kit.
 *
 * @param {string} hook Nome do hook de git.
 * @returns {string} Linha de shell.
 */
export function linhaHusky(hook) {
  return `node .agents/githooks/bloquear-agente.mjs ${hook} "$@" || exit 1`;
}

/**
 * Lê um valor da configuração do git do repositório.
 *
 * @param {string} raiz Raiz do repositório.
 * @param {string} chave Chave do git config.
 * @returns {string} Valor, ou '' se ausente.
 */
function lerConfig(raiz, chave) {
  try {
    return execFileSync('git', ['config', '--get', chave], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/**
 * Troca CRLF por LF nos scripts de `.githooks/`. Um checkout com `core.autocrlf=true` (padrão
 * do Git for Windows) antes do `.gitattributes` do kit deixa os scripts com CRLF, e o `sh`
 * recusa o arquivo — o hook falharia também para o usuário.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {string[]} Arquivos corrigidos.
 */
export function corrigirFimDeLinha(raiz) {
  const corrigidos = [];
  for (const h of HOOKS_DO_KIT) {
    const arq = path.join(raiz, '.githooks', h);
    if (!fs.existsSync(arq)) continue;
    const texto = fs.readFileSync(arq, 'utf8');
    if (texto.includes('\r')) {
      fs.writeFileSync(arq, texto.replace(/\r\n?/g, '\n'), 'utf8');
      corrigidos.push(`.githooks/${h}`);
    }
  }
  return corrigidos;
}

/**
 * Diagnostica o estado dos hooks do kit no clone.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {{ modo: 'kit'|'husky'|'outro'|'nenhum', hooksPath: string, faltando: string[] }}
 */
export function diagnosticar(raiz) {
  const hooksPath = lerConfig(raiz, 'core.hooksPath');
  const normalizado = hooksPath.replace(/\\/g, '/').replace(/\/+$/, '');
  if (normalizado === '.githooks') {
    const faltando = HOOKS_DO_KIT.filter((h) => !fs.existsSync(path.join(raiz, '.githooks', h)));
    return { modo: 'kit', hooksPath, faltando };
  }
  if (/^\.husky(\/_)?$/.test(normalizado)) {
    const faltando = HOOKS_DO_KIT.filter((h) => {
      const arq = HOOKS_DIRETOS.includes(h) ? path.join(raiz, normalizado, h) : path.join(raiz, '.husky', h);
      return !fs.existsSync(arq) || !fs.readFileSync(arq, 'utf8').includes(MARCA);
    });
    return { modo: 'husky', hooksPath, faltando };
  }
  if (hooksPath) return { modo: 'outro', hooksPath, faltando: HOOKS_DO_KIT };
  return { modo: 'nenhum', hooksPath, faltando: HOOKS_DO_KIT };
}

/**
 * Ativa os hooks conforme o caso detectado.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {{ ok: boolean, mensagem: string }}
 */
export function instalar(raiz) {
  const estado = diagnosticar(raiz);
  const crlf = corrigirFimDeLinha(raiz);
  if (estado.modo === 'nenhum' || estado.modo === 'kit') {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: raiz, stdio: 'ignore' });
    if (process.platform !== 'win32') {
      for (const h of HOOKS_DO_KIT) {
        const arq = path.join(raiz, '.githooks', h);
        if (fs.existsSync(arq)) fs.chmodSync(arq, 0o755);
      }
    }
    if (crlf.length) return { ok: true, mensagem: `Hooks de git do kit ativos (core.hooksPath=.githooks). Fim de linha corrigido para LF em: ${crlf.join(', ')}.` };
    return { ok: true, mensagem: 'Hooks de git do kit ativos (core.hooksPath=.githooks).' };
  }
  if (estado.modo === 'husky') {
    const pastaHusky = estado.hooksPath.replace(/\\/g, '/').replace(/\/+$/, '');
    for (const h of estado.faltando.filter((x) => HOOKS_DIRETOS.includes(x))) {
      const destino = path.join(raiz, pastaHusky, h);
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.copyFileSync(path.join(raiz, '.githooks', h), destino);
      if (process.platform !== 'win32') fs.chmodSync(destino, 0o755);
    }
    for (const h of estado.faltando.filter((x) => !HOOKS_DIRETOS.includes(x))) {
      const arq = path.join(raiz, '.husky', h);
      const atual = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : '';
      const separador = atual && !atual.endsWith('\n') ? '\n' : '';
      fs.writeFileSync(arq, `${atual}${separador}${linhaHusky(h)}\n`, 'utf8');
      if (process.platform !== 'win32') fs.chmodSync(arq, 0o755);
    }
    return {
      ok: true,
      mensagem: `Husky detectado: chamada do kit incluída em ${HOOKS_DO_KIT.filter((h) => !HOOKS_DIRETOS.includes(h)).map((h) => '.husky/' + h).join(', ')} ` +
        `(revise e versione esses arquivos) e ${HOOKS_DIRETOS.join(', ')} copiado para ${estado.hooksPath}/ (local, por clone).`,
    };
  }
  return {
    ok: false,
    mensagem: `core.hooksPath aponta para "${estado.hooksPath}", de outro gerenciador. Nada foi alterado. ` +
      `Acrescente nos hooks ${HOOKS_DO_KIT.join(', ')} desse gerenciador a linha:\n  ${linhaHusky('<nome-do-hook>')}\n` +
      'No reference-transaction, use o script .githooks/reference-transaction inteiro (ele sai na hora para o usuário).',
  };
}

function principal() {
  const segredos = conferirGitleaks(process.env);
  const aviso = segredos.ok ? `Verificação de segredos: ${segredos.mensagem}.` : `ATENÇÃO: commit e push serão recusados — ${segredos.mensagem}`;
  if (process.argv.includes('--verificar')) {
    const estado = diagnosticar(RAIZ);
    const ativo = (estado.modo === 'kit' || estado.modo === 'husky') && estado.faltando.length === 0;
    console.log(ativo
      ? `Hooks de git do kit ativos (${estado.modo === 'kit' ? 'core.hooksPath=.githooks' : 'via Husky'}).`
      : `Hooks de git do kit INATIVOS neste clone (${estado.modo}${estado.faltando.length ? '; faltando: ' + estado.faltando.join(', ') : ''}). ` +
        'Rode: node .agents/scripts/instalar-githooks.mjs');
    console.log(aviso);
    return ativo && segredos.ok ? 0 : 1;
  }
  const resultado = instalar(RAIZ);
  (resultado.ok ? console.log : console.error)(resultado.mensagem);
  console.log(aviso);
  return resultado.ok ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal();
}
