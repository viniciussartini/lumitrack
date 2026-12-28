#!/usr/bin/env node
/**
 * Atualiza um repositório de uma versão do kit para outra (da v24 em diante), preservando o que
 * o projeto personalizou. Para sair da v23, use `migrar-v23-v24.mjs`.
 *
 * Compara três cópias de cada arquivo: a versão do kit que o projeto usa hoje (extraída do zip
 * antigo, `--base`), a nova (a cópia de onde este script roda) e a do projeto (`--destino`).
 *
 *   node <kit-novo>/.agents/scripts/atualizar-kit.mjs --base <kit-antigo> --destino <repo>             plano, sem alterar nada
 *   node <kit-novo>/.agents/scripts/atualizar-kit.mjs --base <kit-antigo> --destino <repo> --aplicar   executa (no SEU terminal)
 *
 * - Arquivo que não mudou entre as versões do kit não é tocado.
 * - Arquivo que o projeto não alterou é substituído pelo novo.
 * - Arquivo alterado nos dois lados é combinado (`git merge-file`). Se houver conflito, o do
 *   projeto fica como está, e a versão com os marcadores vai para `.agents/atualizacao-kit/`.
 * - Nos contextos que o projeto preenche (`01` a `04` e `07`), o texto do projeto vence no
 *   trecho em conflito: o conteúdo é dele, e o kit só fornece o modelo.
 *
 * `--aplicar` exige árvore limpa, branch que não seja `main` nem `staging`, e é recusado quando
 * vem de um agente: a atualização altera hooks e configurações que só o usuário altera (`11`, §5).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { condicoesDeGit, hashDe, listar, RAIZES_DO_KIT } from './migrar-v23-v24.mjs';

const ORIGEM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PASTA_ATUALIZACAO = '.agents/atualizacao-kit';

/** Pastas de ponteiros: não são combinadas, e sim regeneradas no fim. */
const GERADOS = /^\.(?:claude\/(?:skills|agents)|(?:codex|cursor|agents)\/agents)\//;

/** Contextos preenchidos pelo projeto: em conflito, vale o texto dele. */
const PREENCHIDOS = /^\.agents\/context\/0[12347]-/;

/** Marca do nome do projeto no título do `AGENTS.md` e do `CLAUDE.md`. */
const MARCA_NOME = '{NOME DO PROJETO}';

/** Arquivos que existem só depois de o kit ser usado no projeto. */
const DO_PROJETO = /^\.agents\/(?:config\/(?:github-project|ci-local)\.json$|migracao-v23\/|atualizacao-kit\/)/;

/**
 * Lê a versão declarada no README do kit.
 *
 * @param {string} raiz Raiz de uma cópia do kit ou do projeto.
 * @returns {string} Versão (`v24`, `v24.1`...) ou '' se não encontrada.
 */
export function versaoDoKit(raiz) {
  const arq = path.join(raiz, 'README-DO-KIT.md');
  if (!fs.existsSync(arq)) return '';
  return (/\*\*Versão do kit: (v[\d.]*\d)/.exec(fs.readFileSync(arq, 'utf8')) || [])[1] || '';
}

/** Conteúdo com fim de linha LF, para a combinação não acusar diferença só de CRLF. */
function lerLf(arquivo) {
  return fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n');
}

/**
 * Descobre o nome que o projeto pôs no título, comparando com a primeira linha do modelo.
 * Sem isso, o título preenchido conflitaria com qualquer mudança do kit na mesma linha.
 *
 * @param {string} projeto Conteúdo no projeto.
 * @param {string} base Conteúdo na versão antiga do kit.
 * @returns {string} Nome do projeto, ou a própria marca se o título não seguir o modelo.
 */
export function nomeNoTitulo(projeto, base) {
  const [modelo] = base.split('\n');
  const [titulo] = projeto.split('\n');
  const [antes, depois] = modelo.split(MARCA_NOME);
  if (depois === undefined || !titulo.startsWith(antes) || !titulo.endsWith(depois)) return MARCA_NOME;
  return titulo.slice(antes.length, titulo.length - depois.length).trim() || MARCA_NOME;
}

/**
 * Combina as três versões de um arquivo.
 *
 * @param {string} projeto Conteúdo no projeto.
 * @param {string} base Conteúdo na versão antiga do kit.
 * @param {string} novo Conteúdo na versão nova do kit.
 * @param {boolean} projetoVence Resolve cada conflito com o texto do projeto.
 * @returns {{ texto: string, conflitos: number }} Resultado; com conflito, traz os marcadores.
 */
export function combinar(projeto, base, novo, projetoVence = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-atualizar-'));
  try {
    const arquivos = Object.entries({ projeto, base, novo }).map(([nome, texto]) => {
      const arq = path.join(dir, nome);
      fs.writeFileSync(arq, texto, 'utf8');
      return arq;
    });
    const r = spawnSync('git', ['merge-file', '-p', ...(projetoVence ? ['--ours'] : []), '-L', 'projeto', '-L', 'kit antigo', '-L', 'kit novo', ...arquivos], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.error || r.status === null || r.status > 127) throw new Error(`git merge-file falhou: ${r.error ? r.error.message : r.stderr}`);
    return { texto: r.stdout, conflitos: r.status };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Monta o plano sem alterar nada.
 *
 * @param {string} base Raiz da versão antiga do kit.
 * @param {string} origem Raiz da versão nova do kit.
 * @param {string} destino Raiz do projeto.
 * @returns {Array<{ tipo: 'copiar'|'combinar'|'conflito'|'remover'|'manter', arquivo: string, texto?: string, motivo?: string }>} Ações.
 */
export function planejarAtualizacao(base, origem, destino) {
  const acoes = [];
  const relevantes = (raiz) => listar(raiz, RAIZES_DO_KIT).filter((rel) => !GERADOS.test(rel) && !DO_PROJETO.test(rel));
  const antigos = new Set(relevantes(base));
  const novos = new Set(relevantes(origem));
  for (const rel of [...new Set([...antigos, ...novos])].sort()) {
    const [arqBase, arqNovo, arqProjeto] = [base, origem, destino].map((raiz) => path.join(raiz, rel));
    const naBase = antigos.has(rel);
    const noNovo = novos.has(rel);
    const noProjeto = fs.existsSync(arqProjeto);
    if (naBase && noNovo && hashDe(arqBase) === hashDe(arqNovo)) continue;
    if (noNovo && noProjeto && hashDe(arqProjeto) === hashDe(arqNovo)) continue;

    if (!noNovo) {
      if (!noProjeto) continue;
      if (hashDe(arqProjeto) === hashDe(arqBase)) acoes.push({ tipo: 'remover', arquivo: rel });
      else acoes.push({ tipo: 'manter', arquivo: rel, motivo: 'saiu do kit, mas o projeto o alterou — decida se ainda precisa dele' });
    } else if (!noProjeto) {
      if (naBase) acoes.push({ tipo: 'manter', arquivo: rel, motivo: 'o projeto apagou este arquivo do kit, e a versão nova o altera — se quiser de volta, copie do kit novo' });
      else acoes.push({ tipo: 'copiar', arquivo: rel });
    } else if (naBase && hashDe(arqProjeto) === hashDe(arqBase)) {
      acoes.push({ tipo: 'copiar', arquivo: rel });
    } else {
      const doProjeto = lerLf(arqProjeto);
      const daBase = naBase ? lerLf(arqBase) : '';
      const nome = nomeNoTitulo(doProjeto, daBase);
      const comNome = (texto) => texto.replace(MARCA_NOME, () => nome);
      const r = combinar(doProjeto, comNome(daBase), comNome(lerLf(arqNovo)), PREENCHIDOS.test(rel));
      acoes.push({ tipo: r.conflitos ? 'conflito' : 'combinar', arquivo: rel, texto: r.texto });
    }
  }
  return acoes;
}

/**
 * Formata o plano para leitura.
 *
 * @param {ReturnType<typeof planejarAtualizacao>} acoes Ações.
 * @param {string} de Versão atual.
 * @param {string} para Versão nova.
 * @returns {string} Markdown.
 */
export function formatarPlano(acoes, de, para) {
  const titulos = {
    copiar: 'Copiar da versão nova (o projeto não tinha alterado)',
    combinar: 'Combinar (alterado no projeto e no kit, sem conflito)',
    conflito: `Resolver à mão — conflito; o arquivo do projeto fica como está e a versão com os marcadores vai para ${PASTA_ATUALIZACAO}/`,
    remover: 'Remover (saiu do kit)',
    manter: 'Decidir à mão — nada é alterado',
  };
  const linhas = [`# Atualização do kit ${de} → ${para}`, ''];
  for (const [tipo, titulo] of Object.entries(titulos)) {
    const itens = acoes.filter((a) => a.tipo === tipo);
    if (!itens.length) continue;
    linhas.push(`## ${titulo} — ${itens.length}`, '', ...itens.map((a) => `- \`${a.arquivo}\`${a.motivo ? `: ${a.motivo}` : ''}`), '');
  }
  if (!acoes.length) linhas.push('Nada a fazer.', '');
  return linhas.join('\n');
}

/**
 * Executa o plano no projeto.
 *
 * @param {string} origem Raiz da versão nova do kit.
 * @param {string} destino Raiz do projeto.
 * @param {ReturnType<typeof planejarAtualizacao>} acoes Ações.
 */
export function aplicarAtualizacao(origem, destino, acoes) {
  for (const a of acoes) {
    const alvo = path.join(destino, a.tipo === 'conflito' ? `${PASTA_ATUALIZACAO}/${a.arquivo}` : a.arquivo);
    if (a.tipo === 'manter') continue;
    if (a.tipo === 'remover') {
      fs.rmSync(alvo);
      continue;
    }
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    if (a.tipo === 'copiar') {
      fs.writeFileSync(alvo, fs.readFileSync(path.join(origem, a.arquivo)));
      fs.chmodSync(alvo, fs.statSync(path.join(origem, a.arquivo)).mode);
    } else fs.writeFileSync(alvo, a.texto, 'utf8');
  }
}

/**
 * Interpreta os argumentos.
 *
 * @param {string[]} argv Argumentos.
 * @returns {{ base: string, destino: string, aplicar: boolean }}
 */
export function lerArgumentos(argv) {
  const r = { base: '', destino: '', aplicar: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') r.base = argv[++i] || '';
    else if (argv[i] === '--destino') r.destino = argv[++i] || '';
    else if (argv[i] === '--aplicar') r.aplicar = true;
    else throw new Error(`Argumento desconhecido: ${argv[i]}`);
  }
  if (!r.base || !r.destino) throw new Error('Informe --base <kit antigo extraído> e --destino <repositório do projeto>.');
  return { ...r, base: path.resolve(r.base), destino: path.resolve(r.destino) };
}

function principal(argv) {
  const args = lerArgumentos(argv);
  if (args.destino === ORIGEM || args.destino === args.base) throw new Error('O destino é uma cópia do kit. Aponte para o repositório do projeto.');
  const [de, para, atual] = [args.base, ORIGEM, args.destino].map(versaoDoKit);
  if (!de) throw new Error(`--base não é uma cópia do kit: ${args.base}`);
  if (atual !== de) throw new Error(`O projeto está na ${atual || 'versão desconhecida'}, e --base é a ${de}. Aponte --base para a mesma versão que o projeto usa.`);
  if (de === para) throw new Error(`--base já é a ${para}. Aponte para a versão que o projeto usa hoje.`);

  const acoes = planejarAtualizacao(args.base, ORIGEM, args.destino);
  const texto = formatarPlano(acoes, de, para);
  console.log(texto);
  if (!args.aplicar) {
    console.log('Plano apenas — nada foi alterado. Para executar, no seu terminal: o mesmo comando com --aplicar.');
    return 0;
  }
  const motivos = condicoesDeGit(args.destino, process.env, `chore/kit-${para}`);
  if (motivos.length) {
    console.error(`Atualização não aplicada:\n- ${motivos.join('\n- ')}`);
    return 1;
  }
  aplicarAtualizacao(ORIGEM, args.destino, acoes);
  const pendentes = acoes.filter((a) => a.tipo === 'conflito' || a.tipo === 'manter');
  if (pendentes.length) {
    fs.mkdirSync(path.join(args.destino, PASTA_ATUALIZACAO), { recursive: true });
    fs.writeFileSync(path.join(args.destino, PASTA_ATUALIZACAO, 'RELATORIO.md'), texto, 'utf8');
  }
  for (const script of ['gerar-ponteiros.mjs', 'instalar-githooks.mjs', 'verificar-kit.mjs']) {
    const r = spawnSync(process.execPath, [`.agents/scripts/${script}`], { cwd: args.destino, encoding: 'utf8' });
    console.log(`\n${script}:\n${`${r.stdout}${r.stderr}`.trim()}`);
  }
  console.log(pendentes.length
    ? `\nAtualização aplicada, com ${pendentes.length} arquivo(s) para resolver à mão: veja ${PASTA_ATUALIZACAO}/RELATORIO.md. Apague a pasta depois; não a commite.`
    : '\nAtualização aplicada, sem pendências. Revise o git diff e commite.');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
