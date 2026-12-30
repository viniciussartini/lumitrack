#!/usr/bin/env node
/**
 * CI local do kit: roda, na máquina, as mesmas verificações que o CI do GitHub, antes de o PR
 * ser aberto (skill `preparar-pr`). Nenhum hook de git o chama. O workflow do GitHub usa este
 * mesmo script, então uma falha aparece aqui antes de gastar minutos lá.
 *
 * Só é obrigatório em repositório **privado**, em que o GitHub Actions consome a cota da conta.
 * Em repositório público, com `--para-pr`, é dispensado: o CI do GitHub é gratuito e faz tudo.
 * A visibilidade vem do campo `visibilidade` da configuração (`auto`, `privado` ou `publico`);
 * em `auto`, o padrão, é consultada no GitHub.
 *
 * Uso, na raiz do repositório:
 *   node .agents/scripts/ci-local.mjs rapida                       formatação, lint, tipagem, kit
 *   node .agents/scripts/ci-local.mjs completa                     tudo, inclusive testes, dependências e build
 *   node .agents/scripts/ci-local.mjs completa --relatorio arq.md  grava a evidência para o corpo do PR
 *   node .agents/scripts/ci-local.mjs completa --para-pr --relatorio arq.md  idem, dispensado se o repositório é público
 *   node .agents/scripts/ci-local.mjs documentacao                 só a documentação do projeto (README e docs/)
 *   node .agents/scripts/ci-local.mjs visibilidade                 diz se o repositório é privado ou público
 *   node .agents/scripts/ci-local.mjs completa --instalar          instala as dependências antes (uso no CI)
 *   node .agents/scripts/ci-local.mjs classificar --arquivos -     (no GitHub) lê os arquivos alterados e diz o que o CI remoto precisa rodar
 *   ... --modulo <nome>                                            só um módulo
 *   ... --parar-na-falha | --continuar                             muda o padrão (rapida para na 1ª falha; completa roda tudo)
 *
 * Configuração em `.agents/config/ci-local.json` (gerada pela skill `configurar-kit` a partir
 * do `04` e dos comandos de verificação do perfil de cada módulo no `13`). Sem ela, só as
 * verificações do próprio kit rodam.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ARQUIVO_CONFIG = path.join('.agents', 'config', 'ci-local.json');

/** Categorias que o kit executa por conta própria, em qualquer projeto. */
export const CATEGORIAS_DO_KIT = {
  kit: 'node .agents/scripts/verificar-kit.mjs',
  comentarios: 'node .agents/scripts/verificar-comentarios.mjs',
  documentacao: 'node .agents/skills/documentacao-projeto/scripts/verificar-docs.mjs .',
  'kit-testes': 'node --test ".agents/**/*.test.mjs"',
  actions: 'node .agents/scripts/fixar-actions.mjs --verificar',
};

/** Todas as categorias conhecidas, na ordem em que rodam. */
export const CATEGORIAS = ['instalacao', 'kit', 'comentarios', 'documentacao', 'actions', 'formatacao', 'lint', 'tipagem', 'arquitetura', 'testes', 'kit-testes', 'dependencias', 'build'];

/** Etapas padrão, quando a configuração não define as suas. */
export const ETAPAS_PADRAO = {
  rapida: ['kit', 'comentarios', 'formatacao', 'lint', 'tipagem'],
  completa: ['kit', 'comentarios', 'documentacao', 'actions', 'formatacao', 'lint', 'tipagem', 'arquitetura', 'testes', 'kit-testes', 'dependencias', 'build'],
  documentacao: ['documentacao'],
};

/** Valores aceitos no campo `visibilidade`. */
export const VISIBILIDADES = ['auto', 'privado', 'publico'];

/**
 * Lê e valida a configuração.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {{ config: object|null, erros: string[] }}
 */
export function lerConfig(raiz) {
  const arq = path.join(raiz, ARQUIVO_CONFIG);
  if (!fs.existsSync(arq)) return { config: null, erros: [] };
  let config;
  try {
    config = JSON.parse(fs.readFileSync(arq, 'utf8'));
  } catch (e) {
    return { config: null, erros: [`${ARQUIVO_CONFIG}: JSON inválido (${e.message})`] };
  }
  return { config, erros: validarConfig(config) };
}

/**
 * Confere a forma da configuração: módulos com nome e diretório, categorias conhecidas,
 * comandos como texto ou `{ padrao, windows }`.
 *
 * @param {object} config Configuração.
 * @returns {string[]} Problemas encontrados.
 */
export function validarConfig(config) {
  const erros = [];
  if (config.visibilidade !== undefined && !VISIBILIDADES.includes(config.visibilidade)) {
    erros.push(`"visibilidade" deve ser ${VISIBILIDADES.map((v) => `"${v}"`).join(', ')}`);
  }
  const etapas = config.etapas || {};
  for (const [nome, lista] of Object.entries(etapas)) {
    if (!Array.isArray(lista)) erros.push(`etapa "${nome}" deve ser uma lista de categorias`);
    else for (const c of lista) if (!CATEGORIAS.includes(c)) erros.push(`etapa "${nome}": categoria desconhecida "${c}"`);
  }
  const nomes = new Set();
  for (const [i, m] of (config.modulos || []).entries()) {
    if (!m.nome) erros.push(`módulo ${i}: sem "nome"`);
    if (nomes.has(m.nome)) erros.push(`módulo "${m.nome}" repetido`);
    nomes.add(m.nome);
    if (typeof m.diretorio !== 'string') erros.push(`módulo "${m.nome}": sem "diretorio"`);
    for (const [cat, cmd] of Object.entries(m.comandos || {})) {
      if (!CATEGORIAS.includes(cat) || CATEGORIAS_DO_KIT[cat]) erros.push(`módulo "${m.nome}": categoria "${cat}" não é de módulo`);
      const ok = cmd === false || typeof cmd === 'string' || (cmd && typeof cmd.padrao === 'string');
      if (!ok) erros.push(`módulo "${m.nome}", ${cat}: comando deve ser texto, { "padrao": ..., "windows": ... } ou false (não se aplica)`);
    }
  }
  return erros;
}

/** Consulta a visibilidade no GitHub pelo `gh`: `PUBLIC`, `PRIVATE` ou `INTERNAL`. */
function consultarGh(raiz) {
  return execFileSync('gh', ['repo', 'view', '--json', 'visibility', '--jq', '.visibility'], {
    cwd: raiz, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

/**
 * Descobre se o repositório é privado ou público. O valor fixado na configuração vence; em
 * `auto`, pergunta ao GitHub. Sem resposta, assume privado: rodar o CI local sem necessidade
 * custa tempo, e deixar de rodá-lo abriria o PR sem verificação.
 *
 * @param {string} raiz Raiz do repositório.
 * @param {object|null} config Configuração.
 * @param {(raiz: string) => string} consultar Consulta ao GitHub (injetável nos testes).
 * @returns {{ valor: 'privado'|'publico', origem: string }} Visibilidade e de onde ela veio.
 */
export function descobrirVisibilidade(raiz, config, consultar = consultarGh) {
  const fixada = config && config.visibilidade;
  if (fixada === 'privado' || fixada === 'publico') return { valor: fixada, origem: `fixado em ${ARQUIVO_CONFIG}` };
  try {
    const v = consultar(raiz).toUpperCase();
    if (v === 'PUBLIC') return { valor: 'publico', origem: 'consultado no GitHub' };
    if (v === 'PRIVATE' || v === 'INTERNAL') return { valor: 'privado', origem: 'consultado no GitHub' };
  } catch {
    // Sem gh, sem login ou sem rede: segue para o padrão seguro.
  }
  return { valor: 'privado', origem: 'padrão seguro — não foi possível consultar o GitHub' };
}

/**
 * Escolhe o comando para o sistema atual.
 *
 * @param {string|{padrao:string, windows?:string}} comando Comando configurado.
 * @param {string} plataforma `process.platform`.
 * @returns {string} Linha de comando.
 */
export function comandoParaPlataforma(comando, plataforma) {
  if (typeof comando === 'string') return comando;
  return plataforma === 'win32' && comando.windows ? comando.windows : comando.padrao;
}

/**
 * Monta a lista de tarefas da etapa.
 *
 * @param {string} etapa `rapida` ou `completa`.
 * @param {object|null} config Configuração (null: só o kit).
 * @param {{ modulo?: string, instalar?: boolean, plataforma?: string }} opcoes Filtros.
 * @returns {Array<{ modulo: string, categoria: string, comando: string|null, diretorio: string }>}
 */
export function planejar(etapa, config, opcoes = {}) {
  const etapas = { ...ETAPAS_PADRAO, ...((config && config.etapas) || {}) };
  if (!etapas[etapa]) throw new Error(`Etapa desconhecida: "${etapa}". Use: ${Object.keys(etapas).join(', ')}.`);
  const categorias = CATEGORIAS.filter((c) => etapas[etapa].includes(c) || (c === 'instalacao' && opcoes.instalar));
  const modulos = ((config && config.modulos) || []).filter((m) => !opcoes.modulo || m.nome === opcoes.modulo);
  if (opcoes.modulo && modulos.length === 0) throw new Error(`Módulo "${opcoes.modulo}" não existe em ${ARQUIVO_CONFIG}.`);
  const plataforma = opcoes.plataforma || process.platform;
  const tarefas = [];
  for (const categoria of categorias) {
    if (CATEGORIAS_DO_KIT[categoria]) {
      if (!opcoes.modulo) tarefas.push({ modulo: 'kit', categoria, comando: CATEGORIAS_DO_KIT[categoria], diretorio: '.' });
      continue;
    }
    for (const m of modulos) {
      const cmd = m.comandos ? m.comandos[categoria] : undefined;
      if (cmd === false) continue;
      tarefas.push({ modulo: m.nome, categoria, comando: cmd ? comandoParaPlataforma(cmd, plataforma) : null, diretorio: m.diretorio });
    }
  }
  return tarefas;
}

/**
 * Executor padrão: roda a linha de comando no shell do sistema, no diretório do módulo.
 *
 * @param {string} comando Linha de comando.
 * @param {string} cwd Diretório absoluto.
 * @param {boolean} silencioso Captura a saída em vez de mostrá-la.
 * @returns {{ ok: boolean, saida: string }}
 */
export function executorPadrao(comando, cwd, silencioso) {
  const r = spawnSync(comando, {
    cwd, shell: true, encoding: 'utf8',
    stdio: silencioso ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    env: { ...process.env, CI_LOCAL: '1' },
  });
  return { ok: r.status === 0, saida: silencioso ? `${r.stdout || ''}${r.stderr || ''}` : '' };
}

/**
 * Executa as tarefas e mede o tempo de cada uma.
 *
 * @param {ReturnType<typeof planejar>} tarefas Tarefas.
 * @param {{ raiz: string, pararNaFalha: boolean, executor?: Function, silencioso?: boolean, log?: (m: string) => void }} opcoes
 * @returns {Array<object>} Resultados: `ok`, `falhou`, `nao-configurado` ou `nao-executado`.
 */
export function executar(tarefas, opcoes) {
  const executor = opcoes.executor || executorPadrao;
  const log = opcoes.log || ((m) => process.stdout.write(m + '\n'));
  const resultados = [];
  let parar = false;
  for (const t of tarefas) {
    if (!t.comando) {
      resultados.push({ ...t, situacao: 'nao-configurado', segundos: 0 });
      continue;
    }
    if (parar) {
      resultados.push({ ...t, situacao: 'nao-executado', segundos: 0 });
      continue;
    }
    log(`\n▶ ${t.modulo} · ${t.categoria} — ${t.comando}`);
    const inicio = Date.now();
    const r = executor(t.comando, path.resolve(opcoes.raiz, t.diretorio), Boolean(opcoes.silencioso));
    const segundos = (Date.now() - inicio) / 1000;
    resultados.push({ ...t, situacao: r.ok ? 'ok' : 'falhou', segundos, saida: r.saida });
    if (!r.ok && opcoes.pararNaFalha) parar = true;
  }
  return resultados;
}

/** Símbolo e texto de cada situação. */
const SITUACAO = {
  ok: ['✔', 'ok'], falhou: ['✖', 'falhou'], 'nao-configurado': ['–', 'não configurado'], 'nao-executado': ['·', 'não executado'],
};

/**
 * Estado do git para a evidência: commit atual e se há alteração não commitada.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {{ commit: string, limpa: boolean }}
 */
export function estadoGit(raiz) {
  try {
    const commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const sujo = execFileSync('git', ['status', '--porcelain'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { commit, limpa: sujo === '' };
  } catch {
    return { commit: 'sem-git', limpa: false };
  }
}

/**
 * Formata o resumo para o terminal.
 *
 * @param {string} etapa Etapa.
 * @param {Array<object>} resultados Resultados.
 * @param {{ commit: string, limpa: boolean }} git Estado do git.
 * @returns {string} Texto.
 */
export function resumoTerminal(etapa, resultados, git) {
  const linhas = [`\nCI local — etapa ${etapa} · commit ${git.commit}${git.limpa ? '' : ' (com alterações não commitadas)'}`];
  for (const r of resultados) {
    const [simbolo, texto] = SITUACAO[r.situacao];
    const tempo = r.situacao === 'ok' || r.situacao === 'falhou' ? `${r.segundos.toFixed(1).replace('.', ',')} s` : texto;
    linhas.push(`${simbolo} ${`${r.modulo} · ${r.categoria}`.padEnd(32)} ${tempo.padEnd(16)} ${r.comando || ''}`);
  }
  const falhas = resultados.filter((r) => r.situacao === 'falhou').length;
  const naoConfig = resultados.filter((r) => r.situacao === 'nao-configurado').length;
  linhas.push(falhas ? `Resultado: ${falhas} falha(s).` : 'Resultado: tudo passou.');
  if (naoConfig) linhas.push(`${naoConfig} verificação(ões) sem comando no módulo — complete ${ARQUIVO_CONFIG} (skill configurar-kit).`);
  return linhas.join('\n');
}

/**
 * Evidência em Markdown para a seção "Verificação local" do PR.
 *
 * @param {string} etapa Etapa.
 * @param {Array<object>} resultados Resultados.
 * @param {{ commit: string, limpa: boolean }} git Estado do git.
 * @param {string} sistema Descrição do sistema operacional.
 * @returns {string} Markdown.
 */
export function relatorioMarkdown(etapa, resultados, git, sistema) {
  const falhas = resultados.filter((r) => r.situacao === 'falhou');
  const linhas = [
    `**CI local (\`${etapa}\`)** — commit \`${git.commit}\`${git.limpa ? '' : ' **com alterações não commitadas — a evidência não corresponde ao PR**'} · ${sistema}`,
    '',
    '| Módulo | Verificação | Resultado | Comando |',
    '|---|---|---|---|',
    ...resultados.map((r) => `| ${r.modulo} | ${r.categoria} | ${SITUACAO[r.situacao][0]} ${SITUACAO[r.situacao][1]}${r.situacao === 'ok' || r.situacao === 'falhou' ? ` (${r.segundos.toFixed(1).replace('.', ',')} s)` : ''} | ${r.comando ? '`' + r.comando.replace(/\|/g, '\\|') + '`' : '—'} |`),
    '',
    falhas.length ? `**${falhas.length} falha(s).**` : '**Tudo passou.**',
  ];
  return linhas.join('\n');
}

/**
 * Texto da seção "Verificação local" do PR em repositório público.
 *
 * @param {{ commit: string }} git Estado do git.
 * @param {string} origem De onde veio a visibilidade.
 * @returns {string} Markdown.
 */
export function relatorioDispensado(git, origem) {
  return `**CI local dispensado** — repositório público (${origem}) · commit \`${git.commit}\`.\n\n` +
    'A verificação completa é a do CI do GitHub, no check `CI` deste PR.';
}

/** Caminhos que só contêm documentação: mudança só neles não roda o CI pesado no PR. */
export const DOCUMENTACAO_PADRAO = ['**/*.md', 'docs/**', '.agents/docs/**', '.agents/log/**', 'LICENSE', '.gitignore'];

/** Exceções: arquivos Markdown que o kit verifica e que, portanto, contam como código. */
export const NAO_DOCUMENTACAO_PADRAO = ['AGENTS.md', 'CLAUDE.md', '.agents/context/**', '.agents/skills/**', '.github/**'];

/**
 * Converte um padrão glob simples em expressão regular: `**` cruza pastas, `*` não.
 *
 * @param {string} padrao Padrão relativo à raiz, com `/`.
 * @returns {RegExp} Expressão equivalente.
 */
export function globParaRegex(padrao) {
  let re = '';
  for (let i = 0; i < padrao.length; i++) {
    const c = padrao[i];
    if (c === '*' && padrao[i + 1] === '*') {
      const barra = padrao[i + 2] === '/';
      re += barra ? '(?:.*/)?' : '.*';
      i += barra ? 2 : 1;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/**
 * Decide se a mudança exige o CI completo: basta um arquivo que não seja só documentação.
 *
 * @param {string[]} arquivos Caminhos alterados, relativos à raiz.
 * @param {object|null} config Configuração (campos opcionais `documentacao` e `naoDocumentacao`).
 * @returns {boolean} true quando há código (ou lista vazia, por segurança).
 */
export function exigeCi(arquivos, config) {
  const doc = ((config && config.documentacao) || DOCUMENTACAO_PADRAO).map(globParaRegex);
  const naoDoc = ((config && config.naoDocumentacao) || NAO_DOCUMENTACAO_PADRAO).map(globParaRegex);
  const lista = arquivos.map((a) => a.trim().replace(/\\/g, '/')).filter(Boolean);
  if (lista.length === 0) return true;
  return lista.some((a) => naoDoc.some((r) => r.test(a)) || !doc.some((r) => r.test(a)));
}

/**
 * Decide se a etapa completa roda no GitHub.
 *
 * Público: sempre — é gratuito e é a única verificação. Privado: só onde o CI local não basta,
 * isto é, em PR para a `main` (máquina limpa antes da produção), em execução pedida à mão e em
 * PR aberto por bot, que não passa pela `preparar-pr`. PR para a `staging` e o push do merge
 * não repetem o que já foi verificado. O valor real do GitHub vence um `privado` fixado na
 * configuração, para que um PR em repositório público não consiga desligar o próprio CI.
 *
 * @param {{ privado?: boolean, evento?: string, base?: string, bot?: boolean }} contexto Evento do workflow.
 * @param {object|null} config Configuração.
 * @returns {boolean} true para rodar.
 */
export function exigeCompletaRemota(contexto, config) {
  if (!contexto.privado || (config && config.visibilidade === 'publico')) return true;
  if (contexto.evento === 'pull_request') return contexto.base === 'main' || Boolean(contexto.bot);
  return contexto.evento !== 'push';
}

/**
 * Saída do subcomando `classificar`, no formato `chave=valor` do `GITHUB_OUTPUT`.
 *
 * @param {string[]} arquivos Caminhos alterados.
 * @param {object|null} config Configuração.
 * @param {{ privado?: boolean, evento?: string, base?: string, bot?: boolean }} contexto Evento do workflow.
 * @returns {string} Linhas `codigo=...`, `completa=...` e `codeql=...`.
 */
export function classificar(arquivos, config, contexto = {}) {
  const codeql = (config && Array.isArray(config.codeql)) ? config.codeql : [];
  const codigo = exigeCi(arquivos, config);
  return `codigo=${codigo}\ncompleta=${codigo && exigeCompletaRemota(contexto, config)}\ncodeql=${JSON.stringify(codeql)}\n`;
}

/**
 * Interpreta os argumentos.
 *
 * @param {string[]} argv Argumentos.
 * @returns {{ etapa: string, modulo?: string, relatorio?: string, instalar: boolean, paraPr?: boolean, pararNaFalha?: boolean }}
 */
export function lerArgumentos(argv) {
  const r = { etapa: argv[0], instalar: false };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--modulo') r.modulo = argv[++i];
    else if (a === '--relatorio') r.relatorio = argv[++i];
    else if (a === '--instalar') r.instalar = true;
    else if (a === '--para-pr') r.paraPr = true;
    else if (a === '--parar-na-falha') r.pararNaFalha = true;
    else if (a === '--continuar') r.pararNaFalha = false;
    else if (a === '--arquivos') r.arquivos = argv[++i];
    else throw new Error(`Argumento desconhecido: ${a}`);
  }
  return r;
}

function principal(argv) {
  const args = lerArgumentos(argv);
  if (!args.etapa) throw new Error('Informe a etapa: rapida, completa ou documentacao (ou visibilidade, ou classificar --arquivos <arquivo|->).');
  const { config, erros } = lerConfig(RAIZ);
  if (erros.length) {
    console.error(`Configuração do CI local inválida:\n- ${erros.join('\n- ')}`);
    return 1;
  }
  if (args.etapa === 'classificar') {
    if (!args.arquivos) throw new Error('classificar exige --arquivos <arquivo|-> com um caminho por linha.');
    const texto = fs.readFileSync(args.arquivos === '-' ? 0 : args.arquivos, 'utf8');
    const saida = classificar(texto.split(/\r?\n/), config, {
      privado: process.env.REPO_PRIVADO === 'true',
      evento: process.env.GITHUB_EVENT_NAME,
      base: process.env.GITHUB_BASE_REF,
      bot: process.env.AUTOR_TIPO === 'Bot',
    });
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, saida, 'utf8');
    process.stdout.write(saida);
    return 0;
  }
  if (args.etapa === 'visibilidade') {
    const v = descobrirVisibilidade(RAIZ, config);
    console.log(`${v.valor} (${v.origem})`);
    return 0;
  }
  if (args.paraPr) {
    const v = descobrirVisibilidade(RAIZ, config);
    if (v.valor === 'publico') {
      console.log(`CI local dispensado: repositório público (${v.origem}). O CI do GitHub faz a verificação completa no PR.`);
      if (args.relatorio) fs.writeFileSync(args.relatorio, relatorioDispensado(estadoGit(RAIZ), v.origem) + '\n', 'utf8');
      return 0;
    }
    console.log(`Repositório privado (${v.origem}): rodando a etapa ${args.etapa} antes do PR.`);
  }
  if (args.etapa !== 'documentacao' && (!config || !(config.modulos || []).length)) {
    console.log(`Aviso: ${ARQUIVO_CONFIG} sem módulos — só as verificações do kit vão rodar. Configure com a skill configurar-kit.`);
  }
  const tarefas = planejar(args.etapa, config, { modulo: args.modulo, instalar: args.instalar });
  const pararNaFalha = args.pararNaFalha !== undefined ? args.pararNaFalha : args.etapa === 'rapida';
  const resultados = executar(tarefas, { raiz: RAIZ, pararNaFalha });
  const git = estadoGit(RAIZ);
  console.log(resumoTerminal(args.etapa, resultados, git));
  if (args.relatorio) {
    const sistema = `${process.platform === 'win32' ? 'Windows' : process.platform === 'darwin' ? 'macOS' : 'Linux'}, Node ${process.versions.node}`;
    fs.writeFileSync(args.relatorio, relatorioMarkdown(args.etapa, resultados, git, sistema) + '\n', 'utf8');
    console.log(`Evidência gravada em ${args.relatorio}.`);
  }
  return resultados.some((r) => r.situacao === 'falhou') ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
