#!/usr/bin/env node
/**
 * Fixa as actions dos workflows por SHA completo de commit, como exige o `11` (§2).
 *
 * Tag é mutável: quem controla o repositório da action pode apontá-la para outro código.
 * O SHA não muda. O comentário `# vX.Y.Z` ao lado mantém a versão legível, e o Dependabot
 * (`github-actions` no `.github/dependabot.yml`) atualiza SHA e comentário juntos.
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/fixar-actions.mjs              resolve cada tag pelo GitHub (gh api) e grava o SHA
 *   node .agents/scripts/fixar-actions.mjs --dry-run    mostra o que mudaria, sem gravar
 *   node .agents/scripts/fixar-actions.mjs --verificar  sai com erro se alguma action não estiver fixada por SHA
 *
 * Exige o GitHub CLI autenticado (`gh auth status`) para resolver; `--verificar` não usa a rede.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Linha `uses:` de um step: prefixo, referência da action, versão e comentário existente. */
const USES = /^(\s*(?:-\s+)?uses:\s*)(['"]?)([^@\s'"#]+)@([^\s'"#]+)\2([ \t]*#.*)?$/;

/** SHA completo de commit. */
const SHA = /^[0-9a-f]{40}$/;

/**
 * Lista os arquivos de workflow e de action composta do repositório.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {string[]} Caminhos relativos, com `/`.
 */
export function arquivosDeWorkflow(raiz) {
  const lista = [];
  const visitar = (rel) => {
    const abs = path.join(raiz, rel);
    if (!fs.existsSync(abs)) return;
    for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
      const filho = `${rel}/${d.name}`;
      if (d.isDirectory()) visitar(filho);
      else if (/\.ya?ml$/.test(d.name) && (rel === '.github/workflows' || /^action\.ya?ml$/.test(d.name))) lista.push(filho);
    }
  };
  visitar('.github/workflows');
  visitar('.github/actions');
  return lista.sort();
}

/**
 * Encontra as referências a actions de terceiros num arquivo.
 * Ignora action local (`./`) e imagem Docker (`docker://`), que não têm tag no GitHub.
 *
 * @param {string} texto Conteúdo do YAML.
 * @returns {Array<{ linha: number, action: string, repositorio: string, versao: string, fixada: boolean, comentario: string }>}
 */
export function referencias(texto) {
  const lista = [];
  texto.split(/\r?\n/).forEach((conteudo, i) => {
    const m = conteudo.match(USES);
    if (!m) return;
    const action = m[3];
    if (action.startsWith('./') || action.startsWith('docker://')) return;
    const [dono, repo] = action.split('/');
    lista.push({
      linha: i + 1, action, repositorio: `${dono}/${repo}`, versao: m[4], fixada: SHA.test(m[4]), comentario: (m[5] || '').trim(),
    });
  });
  return lista;
}

/**
 * Reescreve o texto trocando a versão de cada referência não fixada pelo SHA resolvido.
 *
 * @param {string} texto Conteúdo do YAML.
 * @param {Map<string, string>} shas Chave `repositorio@versao` → SHA.
 * @returns {string} Conteúdo novo.
 */
export function aplicar(texto, shas) {
  const fimDeLinha = texto.includes('\r\n') ? '\r\n' : '\n';
  return texto.split(/\r?\n/).map((conteudo) => {
    const m = conteudo.match(USES);
    if (!m || SHA.test(m[4]) || m[3].startsWith('./') || m[3].startsWith('docker://')) return conteudo;
    const [dono, repo] = m[3].split('/');
    const sha = shas.get(`${dono}/${repo}@${m[4]}`);
    return sha ? `${m[1]}${m[2]}${m[3]}@${sha}${m[2]} # ${m[4]}` : conteudo;
  }).join(fimDeLinha);
}

/**
 * Resolve a tag (ou branch) para o SHA do commit pelo GitHub CLI.
 * O endpoint de commits segue tag anotada até o commit, que é o que o runner baixa.
 *
 * @param {string} repositorio `dono/repo`.
 * @param {string} versao Tag ou branch.
 * @returns {string} SHA de 40 caracteres.
 */
export function resolverPeloGh(repositorio, versao) {
  const saida = execFileSync('gh', ['api', `repos/${repositorio}/commits/${encodeURIComponent(versao)}`, '--jq', '.sha'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  if (!SHA.test(saida)) throw new Error(`resposta inesperada para ${repositorio}@${versao}: "${saida}"`);
  return saida;
}

/**
 * Executa o comando.
 *
 * @param {string[]} argv Argumentos.
 * @param {{ raiz?: string, resolver?: typeof resolverPeloGh, log?: (m: string) => void, erro?: (m: string) => void }} opcoes Injeção para testes.
 * @returns {number} Código de saída.
 */
export function executar(argv, opcoes = {}) {
  const raiz = opcoes.raiz || RAIZ;
  const resolver = opcoes.resolver || resolverPeloGh;
  const log = opcoes.log || ((m) => process.stdout.write(m + '\n'));
  const erro = opcoes.erro || ((m) => process.stderr.write(m + '\n'));
  const verificar = argv.includes('--verificar');
  const dryRun = argv.includes('--dry-run');

  const arquivos = arquivosDeWorkflow(raiz);
  const pendentes = [];
  for (const rel of arquivos) {
    for (const r of referencias(fs.readFileSync(path.join(raiz, rel), 'utf8'))) if (!r.fixada) pendentes.push({ rel, ...r });
  }

  if (verificar) {
    if (pendentes.length === 0) {
      log(`fixar-actions: ok (${arquivos.length} arquivo(s), todas as actions fixadas por SHA).`);
      return 0;
    }
    erro(`fixar-actions: ${pendentes.length} action(s) sem SHA:`);
    for (const p of pendentes) erro(`  ${p.rel}:${p.linha} ${p.action}@${p.versao}`);
    erro('Rode node .agents/scripts/fixar-actions.mjs (exige gh autenticado) e revise o diff antes de commitar.');
    return 1;
  }

  if (pendentes.length === 0) {
    log('fixar-actions: nada a fazer — todas as actions já estão fixadas por SHA.');
    return 0;
  }
  const shas = new Map();
  for (const p of pendentes) {
    const chave = `${p.repositorio}@${p.versao}`;
    if (shas.has(chave)) continue;
    try {
      shas.set(chave, resolver(p.repositorio, p.versao));
    } catch (e) {
      erro(`fixar-actions: não foi possível resolver ${chave} (${e.message.split('\n')[0]}). Nada foi gravado.`);
      return 1;
    }
  }
  for (const [chave, sha] of shas) log(`${chave} → ${sha}`);
  if (dryRun) {
    log('--dry-run: nenhum arquivo foi alterado.');
    return 0;
  }
  for (const rel of new Set(pendentes.map((p) => p.rel))) {
    const abs = path.join(raiz, rel);
    fs.writeFileSync(abs, aplicar(fs.readFileSync(abs, 'utf8'), shas), 'utf8');
    log(`gravado: ${rel}`);
  }
  log('Revise o diff (git diff .github) e commite. O Dependabot mantém os SHAs atualizados daqui em diante.');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = executar(process.argv.slice(2));
}
