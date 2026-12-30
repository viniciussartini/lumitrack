#!/usr/bin/env node
/**
 * Migra um repositório da v23 do kit (tudo em `.claude/`) para a v24 (fonte única em `.agents/`).
 *
 * Roda a partir da cópia extraída da v24, apontando para o repositório do projeto:
 *   node <kit-v24>/.agents/scripts/migrar-v23-v24.mjs --destino <repo>                 plano, sem alterar nada
 *   node <kit-v24>/.agents/scripts/migrar-v23-v24.mjs --destino <repo> --aplicar       executa (no SEU terminal)
 *   node <kit-v24>/.agents/scripts/migrar-v23-v24.mjs --destino <repo> --issues        rascunho da correção das issues
 *   node <kit-v24>/.agents/scripts/migrar-v23-v24.mjs --destino <repo> --issues --aplicar --numeros 3,7,9
 *
 * O que é do projeto fica: contexto `01`–`04` e `07`, laudos, ADRs, roadmap, log, design e o
 * `dependabot.yml` personalizado — movidos para o lugar novo, com os caminhos antigos reescritos.
 * O que é do kit é substituído pela v24. Arquivo do kit que o projeto alterou (o hash não bate
 * com o da v23 original, em `migrar-v23-manifesto.json`) ganha cópia em `.agents/migracao-v23/`
 * e entra na lista de revisão. Arquivo que o kit não conhece não é tocado.
 *
 * `--aplicar` exige a árvore limpa (tudo revisável com `git diff` e reversível com `git restore`
 * e `git clean`), branch que não seja `main` nem `staging`, e é recusado quando vem de um agente:
 * a migração reescreve hooks e configurações de agente, que só o usuário altera (`11`, §5).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectarAgente } from '../githooks/bloquear-agente.mjs';
import { lerLinhaPrioridade, prioridadeDasLabels } from './lib/github-projeto.mjs';

const ORIGEM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PASTA_BACKUP = '.agents/migracao-v23';

/** Prefixos da v23 e o lugar novo de cada um. A ordem importa: o mais específico primeiro. */
export const CAMINHOS = [
  ['.claude/project_context/', '.agents/context/'],
  ['.claude/docs/', '.agents/docs/'],
  ['.claude/design/', '.agents/design/'],
  ['.claude/log/', '.agents/log/'],
];

/** Contexto que o projeto preenche; os demais arquivos de contexto são do kit. */
const CONTEXTO_DO_PROJETO = /^\.agents\/context\/0[12347]-[^/]+\.md$/;

/** Arquivos da v24 que, se o projeto já tem uma versão própria, ficam com a do projeto. */
const MODELOS_DO_PROJETO = new Set(['.agents/log/CHANGELOG.md', '.github/dependabot.yml', '.gitattributes']);

/** Raízes do repositório onde o kit tem arquivos; o resto do projeto não é percorrido. */
export const RAIZES_DO_KIT = ['.claude', '.agents', '.codex', '.cursor', '.githooks', '.github', 'AGENTS.md', 'CLAUDE.md', 'README-DO-KIT.md', '.gitattributes'];

/**
 * Hash do conteúdo com o fim de linha normalizado, para um checkout com CRLF (Windows)
 * não parecer personalizado.
 *
 * @param {string} arquivo Caminho absoluto.
 * @returns {string} sha256 em hexadecimal.
 */
export function hashDe(arquivo) {
  const texto = fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(texto).digest('hex');
}

/**
 * Converte um caminho da v23 para o da v24 (ou devolve o mesmo, se não mudou de lugar).
 *
 * @param {string} rel Caminho relativo com `/`.
 * @returns {string} Caminho novo.
 */
export function caminhoNovo(rel) {
  for (const [antigo, novo] of CAMINHOS) if (rel.startsWith(antigo)) return novo + rel.slice(antigo.length);
  return rel;
}

/**
 * Reescreve as referências aos caminhos da v23 num texto do projeto.
 *
 * @param {string} texto Conteúdo.
 * @returns {{ texto: string, trocas: number }} Conteúdo novo e quantidade de trocas.
 */
export function reescreverCaminhos(texto) {
  let trocas = 0;
  let novo = texto;
  for (const [antigo, destino] of CAMINHOS) {
    const partes = novo.split(antigo);
    trocas += partes.length - 1;
    novo = partes.join(destino);
  }
  return { texto: novo, trocas };
}

/**
 * Títulos de seção (`## `) de um Markdown, sem a numeração.
 *
 * @param {string} texto Conteúdo.
 * @returns {string[]} Títulos.
 */
export function secoes(texto) {
  return [...texto.matchAll(/^## +(.+?)\s*$/gm)].map((m) => m[1].replace(/^\d+(\.\d+)*\.?\s+/, '').trim());
}

/**
 * Lista os arquivos de um diretório, recursivamente, como caminhos relativos à raiz com `/`.
 *
 * @param {string} raiz Raiz do repositório.
 * @param {string[]} entradas Arquivos ou pastas, relativos à raiz.
 * @returns {string[]} Caminhos.
 */
export function listar(raiz, entradas) {
  const lista = [];
  const visitar = (rel) => {
    const abs = path.join(raiz, rel);
    if (!fs.existsSync(abs)) return;
    const info = fs.statSync(abs);
    if (info.isFile()) {
      lista.push(rel);
      return;
    }
    for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
      if (d.name === 'node_modules' || d.name === '.git') continue;
      visitar(`${rel}/${d.name}`);
    }
  };
  entradas.forEach(visitar);
  return lista.sort();
}

/** Caminhos da v23 que, citados num arquivo do projeto, deixam de existir depois da migração. */
const CITACAO_V23 = /\.claude[\\/](?:project_context|docs|design|log|hooks)[\\/]/;

/** Pastas que não são do projeto em si e não precisam de revisão. */
const PASTAS_IGNORADAS = new Set(['.git', 'node_modules', 'dist', 'build', 'out', 'target', 'bin', 'obj', 'coverage', '.next', '.nuxt', '.svelte-kit', 'vendor']);

/**
 * Arquivos de texto do projeto que citam caminhos da v23 (código, documentação, CODEOWNERS,
 * outros workflows) — a migração não os reescreve sozinha: entram na revisão.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {string[]} Caminhos relativos com `/`.
 */
export function arquivosQueCitamV23(raiz) {
  const lista = [];
  const visitar = (rel) => {
    for (const d of fs.readdirSync(path.join(raiz, rel || '.'), { withFileTypes: true })) {
      if (PASTAS_IGNORADAS.has(d.name)) continue;
      const filho = rel ? `${rel}/${d.name}` : d.name;
      if (filho === PASTA_BACKUP) continue;
      if (d.isDirectory()) visitar(filho);
      else if (/\.(?:md|mdx|txt|json|jsonc|ya?ml|toml|xml|properties|js|cjs|mjs|ts|tsx|java|kt|cs|csproj|sh|ps1|cmd)$|^(?:CODEOWNERS|Makefile|Dockerfile)$/.test(d.name)) {
        const abs = path.join(raiz, filho);
        if (fs.statSync(abs).size < 1024 * 1024 && CITACAO_V23.test(fs.readFileSync(abs, 'utf8'))) lista.push(filho);
      }
    }
  };
  visitar('');
  return lista.sort();
}

/**
 * Monta o plano de migração sem alterar nada.
 *
 * Ações: `mover` (do projeto, para o lugar novo), `copiar` (arquivo do kit v24), `backup`
 * (cópia do que o projeto personalizou), `remover` (arquivo da v23 que saiu do kit) e `manter`
 * (do projeto, fica como está). `revisar` lista o que exige decisão humana.
 *
 * @param {string} origem Raiz da v24 extraída.
 * @param {string} destino Raiz do repositório do projeto.
 * @param {Record<string, string>} manifesto Caminho da v23 → hash original.
 * @returns {{ acoes: Array<object>, revisar: string[], avisos: string[] }}
 */
export function planejarMigracao(origem, destino, manifesto) {
  const acoes = [];
  const revisar = [];
  const avisos = [];
  const ocupados = new Set();
  const doDestino = new Set(listar(destino, RAIZES_DO_KIT));
  const daOrigem = listar(origem, RAIZES_DO_KIT).filter((rel) => !rel.startsWith(`${PASTA_BACKUP}/`) && !/^\.agents\/config\/(github-project|ci-local)\.json$/.test(rel));
  const personalizado = (rel) => manifesto[rel] !== undefined && hashDe(path.join(destino, rel)) !== manifesto[rel];

  for (const rel of doDestino) {
    const novo = caminhoNovo(rel);
    const moveu = novo !== rel;
    const conhecido = manifesto[rel] !== undefined;

    if (moveu) {
      const modeloDoProjeto = CONTEXTO_DO_PROJETO.test(novo) || novo === '.agents/log/CHANGELOG.md';
      if (!conhecido || (modeloDoProjeto && personalizado(rel))) {
        acoes.push({ tipo: 'mover', de: rel, para: novo });
        ocupados.add(novo);
        continue;
      }
      if (personalizado(rel)) {
        acoes.push({ tipo: 'backup', de: rel, para: `${PASTA_BACKUP}/${rel}` });
        revisar.push(`${rel}: arquivo do kit alterado no projeto — a v24 substitui (em ${novo}); a sua versão está em ${PASTA_BACKUP}/${rel}. Leve para a v24 só o que for do projeto.`);
      }
      acoes.push({ tipo: 'remover', de: rel });
      continue;
    }

    if (rel.startsWith('.claude/') && !conhecido) {
      if (rel.startsWith('.claude/skills/')) {
        revisar.push(`${rel}: skill fora do kit — mova para .agents/skills/ e rode gerar-ponteiros para ela valer em todas as ferramentas.`);
      }
      acoes.push({ tipo: 'manter', de: rel });
      continue;
    }

    if (conhecido) {
      const continuaNoKit = daOrigem.includes(rel);
      if (MODELOS_DO_PROJETO.has(rel) && personalizado(rel)) {
        acoes.push({ tipo: 'manter', de: rel });
        ocupados.add(rel);
        if (rel === '.github/dependabot.yml') revisar.push('.github/dependabot.yml: mantido o do projeto. Compare com o da v24 (um bloco por ecossistema do perfil, cooldown de 3 dias, bloco github-actions para atualizar os SHAs das actions).');
        continue;
      }
      if (personalizado(rel)) {
        acoes.push({ tipo: 'backup', de: rel, para: `${PASTA_BACKUP}/${rel}` });
        revisar.push(`${rel}: arquivo do kit alterado no projeto — ${continuaNoKit ? 'substituído pela v24' : 'saiu do kit'}; a sua versão está em ${PASTA_BACKUP}/${rel}.`);
      }
      if (!continuaNoKit) acoes.push({ tipo: 'remover', de: rel });
    }
  }

  for (const rel of daOrigem) {
    if (ocupados.has(rel)) continue;
    const abs = path.join(destino, rel);
    const existe = doDestino.has(rel);
    if (existe && manifesto[rel] === undefined) {
      if (hashDe(abs) === hashDe(path.join(origem, rel))) continue;
      if (MODELOS_DO_PROJETO.has(rel)) {
        acoes.push({ tipo: 'manter', de: rel });
        if (rel === '.gitattributes') revisar.push('.gitattributes: mantido o do projeto. Acrescente as linhas do kit (".githooks/* text eol=lf", "*.mjs text eol=lf", "*.sh text eol=lf") — sem elas, os hooks de git quebram no Windows.');
        continue;
      }
      acoes.push({ tipo: 'backup', de: rel, para: `${PASTA_BACKUP}/${rel}` });
      revisar.push(rel === '.github/workflows/ci.yml'
        ? `.github/workflows/ci.yml: o workflow do projeto foi substituído pelo do kit, que chama o ci-local.mjs. O antigo está em ${PASTA_BACKUP}/${rel}: os comandos dele vão para .agents/config/ci-local.json (skill configurar-kit), e jobs que não sejam de verificação (deploy, release) voltam como workflow próprio.`
        : `${rel}: o projeto já tinha este arquivo — substituído pela v24; o anterior está em ${PASTA_BACKUP}/${rel}.`);
    }
    acoes.push({ tipo: 'copiar', de: rel, para: rel });
  }

  for (const a of acoes.filter((x) => x.tipo === 'mover' && CONTEXTO_DO_PROJETO.test(x.para))) {
    const modelo = path.join(origem, a.para);
    if (!fs.existsSync(modelo)) continue;
    const doProjeto = new Set(secoes(fs.readFileSync(path.join(destino, a.de), 'utf8')));
    const faltando = secoes(fs.readFileSync(modelo, 'utf8')).filter((s) => !doProjeto.has(s));
    if (faltando.length) revisar.push(`${a.para}: seções do modelo v24 que o seu arquivo não tem — ${faltando.map((s) => `"${s}"`).join(', ')}. Compare com o modelo em ${a.para} da v24 extraída.`);
  }

  const tocados = new Set(acoes.filter((a) => a.tipo !== 'manter').map((a) => a.de));
  const citando = arquivosQueCitamV23(destino).filter((rel) => !tocados.has(rel));
  for (const rel of citando.slice(0, 40)) revisar.push(`${rel}: ainda cita caminho da v23 (.claude/project_context/, docs/, design/, log/ ou hooks/) — troque pelo da v24 (.agents/...).`);
  if (citando.length > 40) revisar.push(`... e mais ${citando.length - 40} arquivo(s) citando caminhos da v23.`);

  if (!doDestino.has('.claude/project_context/01-descricao.md')) avisos.push('Não encontrei .claude/project_context/01-descricao.md: o destino não parece ter a v23 completa.');
  return { acoes, revisar, avisos };
}

/**
 * Executa o plano no destino.
 *
 * @param {string} origem Raiz da v24.
 * @param {string} destino Raiz do projeto.
 * @param {ReturnType<typeof planejarMigracao>} plano Plano.
 * @returns {{ trocas: Array<{ arquivo: string, trocas: number }> }} Reescritas de caminho feitas.
 */
export function aplicarMigracao(origem, destino, plano) {
  const trocas = [];
  const escrever = (rel, conteudo) => {
    const abs = path.join(destino, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, conteudo);
  };
  const ordem = ['backup', 'mover', 'copiar', 'remover'];
  for (const tipo of ordem) {
    for (const a of plano.acoes.filter((x) => x.tipo === tipo)) {
      if (tipo === 'backup') escrever(a.para, fs.readFileSync(path.join(destino, a.de)));
      if (tipo === 'mover') {
        const bruto = fs.readFileSync(path.join(destino, a.de));
        const texto = /\.(md|ya?ml|json|txt)$/.test(a.de) ? reescreverCaminhos(bruto.toString('utf8')) : null;
        escrever(a.para, texto ? texto.texto : bruto);
        if (texto && texto.trocas) trocas.push({ arquivo: a.para, trocas: texto.trocas });
        fs.rmSync(path.join(destino, a.de));
      }
      if (tipo === 'copiar') {
        escrever(a.para, fs.readFileSync(path.join(origem, a.de)));
        fs.chmodSync(path.join(destino, a.para), fs.statSync(path.join(origem, a.de)).mode);
      }
      if (tipo === 'remover' && fs.existsSync(path.join(destino, a.de))) fs.rmSync(path.join(destino, a.de));
    }
  }
  for (const pasta of ['.claude/project_context', '.claude/hooks', '.claude/docs', '.claude/design', '.claude/log']) removerPastasVazias(path.join(destino, pasta));
  return { trocas };
}

/** Remove a pasta e as subpastas que ficaram vazias, de baixo para cima. */
function removerPastasVazias(abs) {
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) return;
  for (const d of fs.readdirSync(abs)) removerPastasVazias(path.join(abs, d));
  if (fs.readdirSync(abs).length === 0) fs.rmdirSync(abs);
}

/**
 * Formata o plano para leitura.
 *
 * @param {ReturnType<typeof planejarMigracao>} plano Plano.
 * @returns {string} Texto em Markdown.
 */
export function formatarPlano(plano) {
  const titulos = {
    mover: 'Mover (do projeto, para o lugar novo, com os caminhos reescritos)',
    copiar: 'Copiar da v24',
    backup: `Cópia de segurança em ${PASTA_BACKUP}/ (o projeto tinha alterado)`,
    remover: 'Remover (saiu do kit ou foi substituído)',
    manter: 'Manter como está (do projeto)',
  };
  const linhas = ['# Migração do kit v23 → v24', ''];
  for (const aviso of plano.avisos) linhas.push(`> **Atenção:** ${aviso}`, '');
  for (const [tipo, titulo] of Object.entries(titulos)) {
    const itens = plano.acoes.filter((a) => a.tipo === tipo);
    if (!itens.length) continue;
    linhas.push(`## ${titulo} — ${itens.length}`, '');
    if (tipo === 'copiar' && itens.length > 15) {
      const pastas = new Map();
      for (const a of itens) {
        const chave = a.para.split('/').slice(0, 2).join('/');
        pastas.set(chave, (pastas.get(chave) || 0) + 1);
      }
      for (const [p, n] of pastas) linhas.push(`- \`${p}\` — ${n} arquivo(s)`);
    } else {
      for (const a of itens) linhas.push(a.para && a.para !== a.de ? `- \`${a.de}\` → \`${a.para}\`` : `- \`${a.de}\``);
    }
    linhas.push('');
  }
  linhas.push(`## Revisar à mão — ${plano.revisar.length}`, '');
  linhas.push(...(plano.revisar.length ? plano.revisar.map((r) => `- ${r}`) : ['- Nada.']), '');
  return linhas.join('\n');
}

/** Executa git no destino e devolve a saída. */
function git(destino, ...args) {
  return execFileSync('git', args, { cwd: destino, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/**
 * Confere as condições para um script do kit alterar o repositório: chamado pelo usuário,
 * em branch de trabalho e com a árvore limpa.
 *
 * @param {string} destino Raiz do projeto.
 * @param {Record<string, string|undefined>} env Ambiente.
 * @param {string} branchSugerida Nome sugerido para a branch de trabalho.
 * @returns {string[]} Motivos para recusar (vazio = pode seguir).
 */
export function condicoesDeGit(destino, env, branchSugerida) {
  const motivos = [];
  const agente = detectarAgente(env);
  if (agente) motivos.push(`a operação reescreve hooks e configuração de agente, e está sendo chamada por um agente (${agente.ferramenta}). Rode no seu terminal.`);
  try {
    const branch = git(destino, 'rev-parse', '--abbrev-ref', 'HEAD');
    if (branch === 'main' || branch === 'staging') motivos.push(`a branch atual é ${branch}. Crie uma de trabalho a partir da staging (git switch -c ${branchSugerida} staging).`);
    if (git(destino, 'status', '--porcelain') !== '') motivos.push('há alterações não commitadas. Commite ou guarde antes, para a mudança ficar isolada no git diff.');
  } catch {
    motivos.push('o destino não é um repositório git.');
  }
  return motivos;
}

/**
 * Confere as condições para migrar o destino da v23.
 *
 * @param {string} destino Raiz do projeto.
 * @param {Record<string, string|undefined>} env Ambiente.
 * @returns {string[]} Motivos para recusar (vazio = pode seguir).
 */
export function condicoesParaAplicar(destino, env) {
  const motivos = condicoesDeGit(destino, env, 'chore/kit-v24');
  if (fs.existsSync(path.join(destino, '.agents', 'context'))) motivos.push('o destino já tem .agents/context/ — parece já migrado.');
  return motivos;
}

/**
 * Prioridade esperada no corpo a partir da label, e a proposta de correção de cada issue.
 * Na v23, achado ALTA virava P0, MÉDIA virava P1 e BAIXA, P2; na v24 a correspondência é
 * um para um (P0 crítica, P1 alta, P2 média, P3 baixa) e a label é a que vale.
 *
 * @param {Array<{ number: number, title: string, body: string, labels: Array<{name: string}> }>} issues Issues abertas.
 * @returns {{ corrigir: Array<object>, semLinha: Array<object> }}
 */
export function propostasDeIssues(issues) {
  const corrigir = [];
  const semLinha = [];
  for (const issue of issues) {
    const esperado = prioridadeDasLabels((issue.labels || []).map((l) => l.name));
    if (!esperado) continue;
    const atual = lerLinhaPrioridade(issue.body).prioridade;
    if (!atual) {
      semLinha.push({ numero: issue.number, titulo: issue.title, esperado });
      continue;
    }
    if (atual !== esperado) {
      const corpo = issue.body.replace(/(\*\*Priority:\*\*\s*)P[0-3]\b/i, `$1${esperado}`);
      corrigir.push({ numero: issue.number, titulo: issue.title, label: (issue.labels.find((l) => /^prioridade:/i.test(l.name)) || {}).name, de: atual, para: esperado, corpo });
    }
  }
  return { corrigir, semLinha };
}

/**
 * Rascunho da correção, para aprovação.
 *
 * @param {ReturnType<typeof propostasDeIssues>} propostas Propostas.
 * @returns {string} Markdown.
 */
export function formatarIssues(propostas) {
  const linhas = ['# Correção da prioridade das issues abertas (v23 → v24)', ''];
  if (!propostas.corrigir.length) linhas.push('Nenhuma issue com a prioridade do corpo diferente da label.');
  else {
    linhas.push('| Issue | Título | Label | Corpo hoje | Corpo depois |', '|---|---|---|---|---|');
    for (const p of propostas.corrigir) linhas.push(`| #${p.numero} | ${p.titulo.replace(/\|/g, '\\|')} | \`${p.label}\` | ${p.de} | **${p.para}** |`);
    linhas.push('', 'Só a linha `**Priority:**` muda; o resto do corpo fica igual.',
      `Para aplicar o lote aprovado: \`--issues --aplicar --numeros ${propostas.corrigir.map((p) => p.numero).join(',')}\` (tire os números que não quiser).`);
  }
  if (propostas.semLinha.length) {
    linhas.push('', 'Sem a linha `**Priority:** · **Size:**` no corpo (não serão alteradas; acrescente à mão ou pela `criar-issues`):');
    for (const p of propostas.semLinha) linhas.push(`- #${p.numero} ${p.titulo} — pela label, seria ${p.esperado}`);
  }
  return linhas.join('\n');
}

/** Executor padrão do GitHub CLI no diretório do projeto. */
function ghPadrao(destino, args, entrada) {
  return execFileSync('gh', args, { cwd: destino, encoding: 'utf8', input: entrada, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Modo `--issues`: rascunho ou aplicação.
 *
 * @param {string} destino Raiz do projeto.
 * @param {{ aplicar: boolean, numeros: number[] }} opcoes Opções; `numeros` é o lote aprovado, copiado do rascunho.
 * @param {{ gh?: (destino: string, args: string[], entrada?: string) => string, log?: (m: string) => void }} injetar Para testes.
 * @returns {number} Código de saída.
 */
export function executarIssues(destino, opcoes, injetar = {}) {
  const gh = injetar.gh || ghPadrao;
  const log = injetar.log || ((m) => process.stdout.write(m + '\n'));
  const issues = JSON.parse(gh(destino, ['issue', 'list', '--state', 'open', '--limit', '1000', '--json', 'number,title,body,labels']));
  const propostas = propostasDeIssues(issues);
  if (!opcoes.aplicar) {
    log(formatarIssues(propostas));
    if (propostas.corrigir.length) log('\nRascunho apenas — nada foi alterado.');
    return 0;
  }
  if (!opcoes.numeros.length) {
    log('--aplicar exige --numeros com o lote aprovado, copiado do rascunho (rode sem --aplicar para vê-lo).');
    return 1;
  }
  const porNumero = new Map(propostas.corrigir.map((p) => [p.numero, p]));
  const fora = opcoes.numeros.filter((n) => !porNumero.has(n));
  if (fora.length) log(`Ignoradas — não estão (mais) no rascunho: ${fora.map((n) => '#' + n).join(', ')}. Gere o rascunho de novo se a issue mudou.`);
  const temProject = fs.existsSync(path.join(destino, '.agents', 'config', 'github-project.json'));
  for (const p of opcoes.numeros.filter((n) => porNumero.has(n)).map((n) => porNumero.get(n))) {
    gh(destino, ['issue', 'edit', String(p.numero), '--body-file', '-'], p.corpo);
    log(`#${p.numero}: Priority ${p.de} → ${p.para}`);
    if (temProject) {
      const r = spawnSync(process.execPath, ['.agents/scripts/projeto.mjs', 'item', String(p.numero)], { cwd: destino, stdio: 'inherit' });
      if (r.status !== 0) log(`#${p.numero}: corpo corrigido, mas o Project não foi atualizado — rode node .agents/scripts/projeto.mjs item ${p.numero}.`);
    }
  }
  if (!temProject) log('\nSem Project configurado: quando a configurar-kit criar o Project, os itens entram já com a prioridade corrigida.');
  return 0;
}

/**
 * Interpreta os argumentos.
 *
 * @param {string[]} argv Argumentos.
 * @returns {{ destino: string, aplicar: boolean, issues: boolean, numeros: number[] }}
 */
export function lerArgumentos(argv) {
  const r = { destino: '', aplicar: false, issues: false, numeros: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--destino') r.destino = argv[++i] || '';
    else if (a === '--aplicar') r.aplicar = true;
    else if (a === '--issues') r.issues = true;
    else if (a === '--numeros') r.numeros = String(argv[++i] || '').split(',').map((n) => Number(n.trim().replace(/^#/, ''))).filter((n) => Number.isInteger(n) && n > 0);
    else throw new Error(`Argumento desconhecido: ${a}`);
  }
  if (!r.destino) throw new Error('Informe o repositório do projeto: --destino <caminho>.');
  r.destino = path.resolve(r.destino);
  return r;
}

function principal(argv) {
  const args = lerArgumentos(argv);
  if (!fs.existsSync(args.destino)) throw new Error(`Destino não existe: ${args.destino}`);
  if (path.resolve(args.destino) === ORIGEM) throw new Error('O destino é a própria cópia da v24. Aponte para o repositório do projeto.');
  if (args.issues) return executarIssues(args.destino, args);

  const manifesto = JSON.parse(fs.readFileSync(path.join(ORIGEM, '.agents', 'scripts', 'migrar-v23-manifesto.json'), 'utf8')).arquivos;
  const plano = planejarMigracao(ORIGEM, args.destino, manifesto);
  const texto = formatarPlano(plano);
  console.log(texto);
  if (!args.aplicar) {
    console.log('Plano apenas — nada foi alterado. Para executar, no seu terminal: o mesmo comando com --aplicar.');
    return 0;
  }
  const motivos = condicoesParaAplicar(args.destino, process.env);
  if (motivos.length) {
    console.error(`Migração não aplicada:\n- ${motivos.join('\n- ')}`);
    return 1;
  }
  const { trocas } = aplicarMigracao(ORIGEM, args.destino, plano);
  const relatorio = [texto, '## Caminhos reescritos', '', ...(trocas.length ? trocas.map((t) => `- \`${t.arquivo}\`: ${t.trocas}`) : ['- Nenhum.']), ''].join('\n');
  fs.mkdirSync(path.join(args.destino, PASTA_BACKUP), { recursive: true });
  fs.writeFileSync(path.join(args.destino, PASTA_BACKUP, 'RELATORIO.md'), relatorio, 'utf8');

  const passo = (script, ...extra) => spawnSync(process.execPath, [`.agents/scripts/${script}`, ...extra], { cwd: args.destino, encoding: 'utf8' });
  const ponteiros = passo('gerar-ponteiros.mjs');
  const verificacao = passo('verificar-kit.mjs');
  console.log(`\nPonteiros: ${(ponteiros.stdout || ponteiros.stderr).trim().split('\n').pop()}`);
  console.log(`verificar-kit:\n${(verificacao.stdout + verificacao.stderr).trim()}`);
  console.log([
    '',
    `Migração aplicada. Relatório e cópias em ${PASTA_BACKUP}/ (${os.platform() === 'win32' ? 'apague a pasta' : 'rm -rf ' + PASTA_BACKUP} depois de revisar; não a commite).`,
    'Próximos passos: revise o git diff, resolva a lista "Revisar à mão", rode a correção das issues (--issues) e peça ao agente "configura o kit".',
  ].join('\n'));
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
