#!/usr/bin/env node
/**
 * Confere a integridade do kit. Roda localmente e no CI; sai com 1 se houver erro.
 *
 * Uso, na raiz do repositório:  node .agents/scripts/verificar-kit.mjs
 *
 * Verificações:
 * 1. Skills canônicas: `name` igual à pasta, descrição até 1024 caracteres,
 *    `metadata.kit-tipo`, `claude-model` e `claude-effort` válidos.
 * 2. Ponteiros gerados em dia e sem órfãos (mesma lógica de `gerar-ponteiros --check`).
 * 3. Registros de hooks das quatro ferramentas presentes, chamando `node` e
 *    apontando para scripts que existem.
 * 4. `AGENTS.md` existe e o `CLAUDE.md` o importa.
 * 4b. Camada de git: `.githooks/` com os hooks chamando o kit; `KIT_AGENTE` definido na
 *     configuração do Claude Code e do Codex; se o projeto usa Husky, os hooks dele chamam o kit.
 * 4c. CI: `.github/workflows/ci.yml` chama `ci-local.mjs completa`, e o `ci-local.json`, se existe, é válido.
 * 5. Nos arquivos do kit (não nos do projeto, nem no histórico), nenhum caminho da estrutura
 *    antiga (`.claude/project_context`, `.claude/docs`...)
 *    e nenhum caminho do kit citado nos documentos que não exista (a pasta de cópias da
 *    migração, `.agents/migracao-v23/`, fica de fora).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arquivosDasPastasGeradas, gerarArquivos, listarSkills } from './lib/skills.mjs';
import { lerConfig } from './ci-local.mjs';
import { SINAIS_DE_AGENTE } from '../githooks/bloquear-agente.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELOS = ['haiku', 'sonnet', 'opus', 'inherit'];
const ESFORCOS = ['low', 'medium', 'high', 'xhigh', 'max'];

/** Registros de hooks esperados: arquivo → scripts que precisam aparecer. */
const REGISTROS = {
  '.claude/settings.json': ['guard-shell.mjs', 'guard-arquivos.mjs', 'ativar-skills.mjs'],
  '.codex/hooks.json': ['guard-shell.mjs', 'guard-arquivos.mjs', 'ativar-skills.mjs'],
  '.cursor/hooks.json': ['guard-shell.mjs', 'guard-arquivos.mjs', 'sessao.mjs'],
  '.agents/hooks.json': ['guard-shell.mjs', 'guard-arquivos.mjs'],
};

/** Hooks de git do kit e a chamada que cada um precisa conter. */
const GITHOOKS = ['pre-commit', 'prepare-commit-msg', 'pre-applypatch', 'pre-push', 'reference-transaction'];
const MARCA_GITHOOK = 'bloquear-agente.mjs';

/** Caminhos da estrutura da v23 que não podem mais aparecer. */
const CAMINHOS_ANTIGOS = [
  /\.claude\/project_context/,
  /(?<![\w./])project_context\//,
  /\.claude\/(docs|design|log|hooks)\//,
  /block-git-commit-push\.sh|block-env-files\.sh|ativar-skills\.sh/,
  /guard-git\.mjs|guard-env\.mjs/,
];

/**
 * Caminhos citados que podem não existir no repositório do kit: artefatos criados
 * durante o uso (laudos, roadmap, onboarding, entradas de log) e arquivos de outra ferramenta.
 */
const CAMINHOS_DE_USO = [
  /^\.agents\/docs\/(?!README\.md$|adr\/0000)/,
  /^\.agents\/log\/entries\/(?!README\.md$)/,
  /^\.claude\/CLAUDE\.md$/,
  /^\.agents\/config\/(?:github-project|ci-local)\.json$/,
  /^\.agents\/(?:migracao-v23|atualizacao-kit)(?:\/|$)/,
  /^\.(?:claude|cursor|codex)\/(?:mcp\.json|settings\.local\.json|cli\.json)$/,
];

const erros = [];
const erro = (msg) => erros.push(msg);

/**
 * Lista os arquivos de texto versionados do kit (exclui node_modules e .git).
 *
 * @returns {string[]} Caminhos relativos com `/`.
 */
function arquivosDeTexto() {
  const lista = [];
  const visitar = (rel) => {
    for (const d of fs.readdirSync(path.join(RAIZ, rel || '.'), { withFileTypes: true })) {
      if (['.git', 'node_modules'].includes(d.name)) continue;
      const filho = rel ? `${rel}/${d.name}` : d.name;
      if (['.agents/migracao-v23', '.agents/atualizacao-kit'].includes(filho)) continue;
      if (d.isDirectory()) visitar(filho);
      else if (/\.(md|mdc|json|ya?ml|toml|mjs)$/.test(d.name) || filho.startsWith('.githooks/')) lista.push(filho);
    }
  };
  visitar('');
  return lista;
}

function verificarSkills() {
  let skills = [];
  try {
    skills = listarSkills(RAIZ);
  } catch (e) {
    erro(e.message);
    return [];
  }
  for (const s of skills) {
    const meta = s.metadata;
    if (s.name !== s.nome) erro(`${s.fonte}: name "${s.name}" difere da pasta "${s.nome}"`);
    if (s.description.length > 1024) erro(`${s.fonte}: description com ${s.description.length} caracteres (máx. 1024)`);
    if (!['skill', 'agente'].includes(meta['kit-tipo'])) erro(`${s.fonte}: metadata.kit-tipo deve ser "skill" ou "agente"`);
    if (!MODELOS.includes(meta['claude-model'])) erro(`${s.fonte}: metadata.claude-model inválido (${meta['claude-model']})`);
    if (!ESFORCOS.includes(meta['claude-effort'])) erro(`${s.fonte}: metadata.claude-effort inválido (${meta['claude-effort']})`);
    if (meta['kit-tipo'] === 'agente' && !meta['claude-tools']) erro(`${s.fonte}: agente sem metadata.claude-tools`);
  }
  return skills;
}

function verificarPonteiros(skills) {
  if (skills.length === 0) return;
  const esperados = gerarArquivos(skills);
  for (const [rel, conteudo] of esperados) {
    const abs = path.join(RAIZ, rel);
    const atual = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') : null;
    if (atual !== conteudo) erro(`ponteiro desatualizado: ${rel} (rode node .agents/scripts/gerar-ponteiros.mjs)`);
  }
  const { gerados, proprios } = arquivosDasPastasGeradas(RAIZ);
  for (const rel of gerados) {
    if (!esperados.has(rel)) erro(`arquivo órfão em pasta gerada: ${rel}`);
  }
  for (const rel of proprios) {
    if (!esperados.has(rel)) console.warn(`aviso: ${rel} não foi gerado pelo kit (skill ou subagente próprio) — a fonte única é .agents/skills/.`);
  }
}

function verificarRegistros() {
  for (const [rel, scripts] of Object.entries(REGISTROS)) {
    const abs = path.join(RAIZ, rel);
    if (!fs.existsSync(abs)) {
      erro(`registro de hooks ausente: ${rel}`);
      continue;
    }
    const texto = fs.readFileSync(abs, 'utf8');
    try {
      JSON.parse(texto);
    } catch (e) {
      erro(`${rel}: JSON inválido (${e.message})`);
      continue;
    }
    for (const script of scripts) {
      if (!texto.includes(script)) erro(`${rel}: não registra ${script}`);
      if (!fs.existsSync(path.join(RAIZ, '.agents', 'hooks', script))) erro(`script de hook ausente: .agents/hooks/${script}`);
    }
    for (const m of texto.matchAll(/"command"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
      if (!/^node\s/.test(JSON.parse(`"${m[1]}"`))) erro(`${rel}: hook não usa node (${m[1]}) — o kit precisa rodar no Windows sem Git Bash`);
    }
  }
}

function verificarInstrucoes() {
  if (!fs.existsSync(path.join(RAIZ, 'AGENTS.md'))) erro('AGENTS.md ausente na raiz');
  const claude = path.join(RAIZ, 'CLAUDE.md');
  if (!fs.existsSync(claude)) erro('CLAUDE.md ausente na raiz');
  else if (!/^@AGENTS\.md\s*$/m.test(fs.readFileSync(claude, 'utf8'))) erro('CLAUDE.md não importa @AGENTS.md');
}

function verificarCamadaGit() {
  for (const hook of GITHOOKS) {
    const arq = path.join(RAIZ, '.githooks', hook);
    if (!fs.existsSync(arq)) erro(`hook de git ausente: .githooks/${hook}`);
    else {
      const texto = fs.readFileSync(arq, 'utf8');
      if (!texto.includes(MARCA_GITHOOK)) erro(`.githooks/${hook} não chama ${MARCA_GITHOOK}`);
      if (texto.includes('\r')) erro(`.githooks/${hook} tem fim de linha CRLF — o sh recusa o script (rode node .agents/scripts/instalar-githooks.mjs)`);
    }
  }
  const atalho = path.join(RAIZ, '.githooks', 'reference-transaction');
  if (fs.existsSync(atalho)) {
    const texto = fs.readFileSync(atalho, 'utf8');
    for (const [variavel] of SINAIS_DE_AGENTE) {
      if (!texto.includes(`$${variavel}`)) erro(`.githooks/reference-transaction não testa ${variavel} (lista de SINAIS_DE_AGENTE)`);
    }
  }
  const atributos = path.join(RAIZ, '.gitattributes');
  if (!fs.existsSync(atributos) || !/^\.githooks\/\*\s.*\beol=lf\b/m.test(fs.readFileSync(atributos, 'utf8'))) {
    erro('.gitattributes sem ".githooks/* text eol=lf" — no Windows, os hooks de git quebram com CRLF');
  }
  for (const script of [MARCA_GITHOOK, 'verificar-segredos.mjs']) {
    if (!fs.existsSync(path.join(RAIZ, '.agents', 'githooks', script))) erro(`ausente: .agents/githooks/${script}`);
  }
  const marcas = { '.claude/settings.json': /"KIT_AGENTE"\s*:\s*"claude"/, '.codex/config.toml': /KIT_AGENTE\s*=\s*"codex"/ };
  for (const [rel, re] of Object.entries(marcas)) {
    const abs = path.join(RAIZ, rel);
    if (!fs.existsSync(abs) || !re.test(fs.readFileSync(abs, 'utf8'))) erro(`${rel}: não define KIT_AGENTE (marca do agente para os hooks de git)`);
  }
  if (fs.existsSync(path.join(RAIZ, '.husky'))) {
    for (const hook of GITHOOKS.filter((h) => h !== 'reference-transaction')) {
      const arq = path.join(RAIZ, '.husky', hook);
      if (!fs.existsSync(arq) || !fs.readFileSync(arq, 'utf8').includes(MARCA_GITHOOK)) {
        erro(`.husky/${hook} não chama o kit — rode node .agents/scripts/instalar-githooks.mjs`);
      }
    }
  }
}

function verificarCi() {
  const workflow = path.join(RAIZ, '.github', 'workflows', 'ci.yml');
  if (!fs.existsSync(workflow)) erro('ausente: .github/workflows/ci.yml (CI remoto do kit)');
  else if (!/node \.agents\/scripts\/ci-local\.mjs completa/.test(fs.readFileSync(workflow, 'utf8'))) {
    erro('.github/workflows/ci.yml não chama node .agents/scripts/ci-local.mjs completa — o CI remoto deve rodar o mesmo script do local');
  }
  for (const e of lerConfig(RAIZ).erros) erro(`.agents/config/ci-local.json: ${e}`);
}

/**
 * Diz se o arquivo é do kit — os únicos em que caminho antigo ou inexistente é defeito.
 * Contexto do projeto (`01`–`04`, `07`), laudos, ADRs, roadmap, log, design e os arquivos
 * do próprio projeto citam caminhos como histórico e ficam de fora, assim como as
 * configurações pessoais do Claude Code: não são versionadas e acumulam permissões
 * com os comandos de cada época.
 *
 * @param {string} rel Caminho relativo com `/`.
 * @returns {boolean} true se é arquivo do kit.
 */
function arquivoDoKit(rel) {
  if (rel === '.claude/settings.local.json') return false;
  if (['AGENTS.md', 'CLAUDE.md', 'README-DO-KIT.md', '.gitattributes'].includes(rel)) return true;
  if (/^\.agents\/context\/(?:0[5689]|1\d)-/.test(rel)) return true;
  if (/^\.agents\/(?:docs|design|log\/entries)\/README\.md$/.test(rel) || rel === '.agents/docs/adr/0000-template.md') return true;
  if (/^\.agents\/(?:skills|scripts|hooks|githooks|agents|config)\//.test(rel) || rel === '.agents/hooks.json') return true;
  if (/^\.(?:claude|codex|cursor|githooks)\//.test(rel)) return true;
  return /^\.github\/(?:ISSUE_TEMPLATE\/|PULL_REQUEST_TEMPLATE\.md$|workflows\/ci\.yml$)/.test(rel);
}

function verificarCaminhos() {
  const proprio = '.agents/scripts/verificar-kit.mjs';
  for (const rel of arquivosDeTexto().filter(arquivoDoKit)) {
    if (rel === proprio || rel.startsWith('.agents/scripts/migrar') || rel === '.agents/scripts/testes/migrar.test.mjs' || rel.startsWith('.agents/hooks/testes/')) continue;
    const linhas = fs.readFileSync(path.join(RAIZ, rel), 'utf8').split('\n');
    // O histórico de versões (bloco <details> do README) cita caminhos antigos de propósito.
    let noHistorico = false;
    linhas.forEach((linha, i) => {
      if (/^<details>/.test(linha)) noHistorico = true;
      if (/^<\/details>/.test(linha)) noHistorico = false;
      if (noHistorico) return;
      // A skill de documentação também atende projetos na v23 e cita os dois caminhos.
      const citaV23 = rel.startsWith('.agents/skills/documentacao-projeto/');
      for (const re of CAMINHOS_ANTIGOS) {
        if (!citaV23 && re.test(linha)) erro(`${rel}:${i + 1}: caminho da estrutura antiga: ${linha.trim().slice(0, 120)}`);
      }
      if (!/\.(md|ya?ml)$/.test(rel)) return;
      for (const m of linha.matchAll(/`(\.(?:agents|claude|codex|cursor|github)\/[^`\s]+)`/g)) {
        const alvo = m[1].replace(/[#:].*$/, '').replace(/[.,;)]+$/, '');
        if (/[{<*]/.test(alvo) || CAMINHOS_DE_USO.some((re) => re.test(alvo))) continue;
        if (fs.existsSync(path.join(RAIZ, alvo)) || (citaV23 && alvo.startsWith('.claude/'))) continue;
        const prefixo = /^(\.agents\/context\/)(\d\d)$/.exec(alvo);
        if (prefixo && fs.readdirSync(path.join(RAIZ, prefixo[1])).some((f) => f.startsWith(prefixo[2]))) continue;
        erro(`${rel}:${i + 1}: caminho citado não existe: ${alvo}`);
      }
    });
  }
}

const skills = verificarSkills();
verificarPonteiros(skills);
verificarRegistros();
verificarInstrucoes();
verificarCamadaGit();
verificarCi();
verificarCaminhos();

if (erros.length) {
  console.error(`verificar-kit: ${erros.length} problema(s)\n- ` + erros.join('\n- '));
  process.exitCode = 1;
} else {
  console.log(`verificar-kit: ok (${skills.length} skills, ${Object.keys(REGISTROS).length} registros de hooks).`);
}
