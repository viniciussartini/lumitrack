#!/usr/bin/env node
/**
 * Bloqueia comentário de rastreabilidade no código-fonte (regra do `06`), em qualquer
 * linguagem do kit. É a trava do perfil C# — cujos analisadores não leem o texto
 * dos comentários — e a rede de segurança dos demais perfis.
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/verificar-comentarios.mjs            arquivos versionados (git ls-files)
 *   node .agents/scripts/verificar-comentarios.mjs a.ts b.cs  só os arquivos indicados (pre-commit)
 *
 * Termos, extensões e pastas ignoradas: `.agents/config/comentarios-proibidos.json`.
 * Só o texto de comentários é examinado; strings e código ficam de fora.
 * Sai com 1 se encontrar ocorrência.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(RAIZ, '.agents', 'config', 'comentarios-proibidos.json'), 'utf8'));

/**
 * Comentário encontrado no código.
 *
 * @typedef {object} Comentario
 * @property {number} linha Linha (1-based) em que o comentário começa.
 * @property {string} texto Texto do comentário, sem os delimitadores.
 */

/**
 * Extrai os comentários de um código de sintaxe C (TypeScript, JavaScript, Java,
 * Kotlin, C#), ignorando o conteúdo de strings, inclusive template literals,
 * strings verbatim (`@"..."`) e blocos de texto (`"""..."""`).
 *
 * @param {string} codigo Conteúdo do arquivo.
 * @returns {Comentario[]} Comentários na ordem em que aparecem.
 */
export function extrairComentarios(codigo) {
  const comentarios = [];
  let i = 0;
  let linha = 1;
  const n = codigo.length;
  const avancar = (ate) => {
    for (; i < ate && i < n; i++) if (codigo[i] === '\n') linha++;
  };

  while (i < n) {
    const c = codigo[i];
    const prox = codigo[i + 1];

    if (c === '/' && prox === '/') {
      const fim = codigo.indexOf('\n', i);
      const ate = fim === -1 ? n : fim;
      comentarios.push({ linha, texto: codigo.slice(i + 2, ate) });
      avancar(ate);
      continue;
    }
    if (c === '/' && prox === '*') {
      const fim = codigo.indexOf('*/', i + 2);
      const ate = fim === -1 ? n : fim + 2;
      comentarios.push({ linha, texto: codigo.slice(i + 2, fim === -1 ? n : fim) });
      avancar(ate);
      continue;
    }
    if (c === '"' && codigo.startsWith('"""', i)) {
      const fim = codigo.indexOf('"""', i + 3);
      avancar(fim === -1 ? n : fim + 3);
      continue;
    }
    if ((c === '@' || c === '$') && (prox === '"' || (prox === '@' && codigo[i + 2] === '"'))) {
      // String verbatim do C# (@"..." ou $@"..."): aspas são escapadas dobrando ("").
      let j = codigo.indexOf('"', i) + 1;
      while (j < n) {
        if (codigo[j] === '"' && codigo[j + 1] === '"') j += 2;
        else if (codigo[j] === '"') break;
        else j++;
      }
      avancar(j + 1);
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && codigo[j] !== c) {
        if (codigo[j] === '\\') j++;
        else if (c !== '`' && codigo[j] === '\n') break;
        j++;
      }
      avancar(j + 1);
      continue;
    }
    avancar(i + 1);
  }
  return comentarios;
}

/**
 * Procura termos proibidos nos comentários de um arquivo.
 *
 * @param {string} codigo Conteúdo do arquivo.
 * @param {string[]} termos Termos proibidos (palavra inteira, sem diferenciar maiúsculas).
 * @returns {Array<{ linha: number, termo: string, trecho: string }>} Ocorrências.
 */
export function ocorrencias(codigo, termos) {
  const achados = [];
  const padroes = termos.map((t) => [t, padraoDoTermo(t)]);
  for (const { linha, texto } of extrairComentarios(codigo)) {
    const encontrado = padroes.find(([, re]) => re.test(texto));
    if (encontrado) achados.push({ linha, termo: encontrado[0], trecho: texto.trim().slice(0, 100) });
  }
  return achados;
}

/**
 * Expressão de um termo como palavra inteira: letra ou dígito colado ao termo não casa
 * ("despachado" não contém o termo "achado"). Espaços do termo aceitam qualquer espaço.
 *
 * @param {string} termo Termo da lista.
 * @returns {RegExp} Expressão sem diferenciar maiúsculas.
 */
export function padraoDoTermo(termo) {
  const corpo = termo.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const inicio = /^[\p{L}\p{N}]/u.test(termo.trim()) ? '(?<![\\p{L}\\p{N}])' : '';
  const fim = /[\p{L}\p{N}]$/u.test(termo.trim()) ? '(?![\\p{L}\\p{N}])' : '';
  return new RegExp(inicio + corpo + fim, 'iu');
}

/**
 * Lista os arquivos a verificar: os indicados na linha de comando ou, sem
 * argumentos, os versionados no git (com fallback para varrer a pasta).
 *
 * @param {string[]} argumentos Caminhos passados pelo usuário.
 * @returns {string[]} Caminhos relativos à raiz, com `/`.
 */
function arquivosAlvo(argumentos) {
  let lista = argumentos;
  if (lista.length === 0) {
    try {
      lista = execFileSync('git', ['ls-files', '-z'], { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
    } catch {
      lista = [];
      const visitar = (rel) => {
        for (const d of fs.readdirSync(path.join(RAIZ, rel || '.'), { withFileTypes: true })) {
          if (d.name === '.git') continue;
          const filho = rel ? `${rel}/${d.name}` : d.name;
          if (d.isDirectory()) visitar(filho);
          else lista.push(filho);
        }
      };
      visitar('');
    }
  }
  return lista
    .map((p) => path.relative(RAIZ, path.resolve(RAIZ, p)).split(path.sep).join('/'))
    .filter((p) => CONFIG.extensoes.includes(path.extname(p).toLowerCase()))
    .filter((p) => !CONFIG.ignorar.some((pasta) => p === pasta.replace(/\/$/, '') || p.startsWith(pasta) || p.includes('/' + pasta)))
    .filter((p) => fs.existsSync(path.join(RAIZ, p)));
}

function principal() {
  const arquivos = arquivosAlvo(process.argv.slice(2));
  let total = 0;
  for (const rel of arquivos) {
    for (const o of ocorrencias(fs.readFileSync(path.join(RAIZ, rel), 'utf8'), CONFIG.termos)) {
      total++;
      console.error(`${rel}:${o.linha}: comentário de rastreabilidade ("${o.termo}"): ${o.trecho}`);
    }
  }
  if (total > 0) {
    console.error(`\n${total} comentário(s) de rastreabilidade. Reescreva em termos funcionais (o que o código faz e por quê) — ` +
      'issue, PR, auditoria e achado vivem no git, nos ADRs, no log e nas issues (.agents/context/06-code-quality-standards.md).');
    return 1;
  }
  console.log(`verificar-comentarios: ok (${arquivos.length} arquivos).`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal();
}
