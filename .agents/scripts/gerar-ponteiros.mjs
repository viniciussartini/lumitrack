#!/usr/bin/env node
/**
 * Gera os registros de skills e subagentes de cada ferramenta a partir das skills
 * canônicas em `.agents/skills/`.
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/gerar-ponteiros.mjs           escreve e remove órfãos
 *   node .agents/scripts/gerar-ponteiros.mjs --check   só confere (sai com 1 se houver diferença)
 *
 * Arquivos gerados: `.claude/skills/<n>/SKILL.md`, `.claude/agents/<n>.md`,
 * `.cursor/agents/<n>.md`, `.agents/agents/<n>.md` e `.codex/agents/<n>.toml`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arquivosDasPastasGeradas, gerarArquivos, listarSkills } from './lib/skills.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Compara o estado gerado com o disco.
 *
 * @param {Map<string,string>} esperados Caminho → conteúdo esperado.
 * @returns {{ divergentes: string[], orfaos: string[] }}
 */
export function diferencas(esperados) {
  const divergentes = [];
  for (const [rel, conteudo] of esperados) {
    const abs = path.join(RAIZ, rel);
    const atual = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') : null;
    if (atual !== conteudo) divergentes.push(rel);
  }
  const { gerados, proprios } = arquivosDasPastasGeradas(RAIZ);
  const orfaos = gerados.filter((rel) => !esperados.has(rel));
  return { divergentes, orfaos, proprios: proprios.filter((rel) => !esperados.has(rel)) };
}

/**
 * Remove pastas vazias deixadas por órfãos removidos.
 *
 * @param {string} rel Caminho relativo de um arquivo removido.
 */
function limparPastasVazias(rel) {
  let dir = path.dirname(path.join(RAIZ, rel));
  while (dir.startsWith(RAIZ) && dir !== RAIZ && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir);
    dir = path.dirname(dir);
  }
}

function principal() {
  const somenteConferir = process.argv.includes('--check');
  const esperados = gerarArquivos(listarSkills(RAIZ));
  const { divergentes, orfaos, proprios } = diferencas(esperados);
  for (const rel of proprios) {
    console.warn(`aviso: ${rel} não foi gerado pelo kit e fica como está — para valer em todas as ferramentas, mova a fonte para .agents/skills/<nome>/SKILL.md.`);
  }

  if (somenteConferir) {
    if (divergentes.length === 0 && orfaos.length === 0) {
      console.log(`Ponteiros em dia (${esperados.size} arquivos).`);
      return 0;
    }
    for (const rel of divergentes) console.error(`desatualizado: ${rel}`);
    for (const rel of orfaos) console.error(`órfão (sem skill canônica): ${rel}`);
    console.error('Rode `node .agents/scripts/gerar-ponteiros.mjs` e versione o resultado.');
    return 1;
  }

  for (const rel of divergentes) {
    const abs = path.join(RAIZ, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, esperados.get(rel), 'utf8');
    console.log(`escrito: ${rel}`);
  }
  for (const rel of orfaos) {
    fs.rmSync(path.join(RAIZ, rel));
    limparPastasVazias(rel);
    console.log(`removido (órfão): ${rel}`);
  }
  console.log(`Pronto: ${esperados.size} arquivos gerados, ${divergentes.length} alterados, ${orfaos.length} removidos.`);
  return 0;
}

process.exitCode = principal();
