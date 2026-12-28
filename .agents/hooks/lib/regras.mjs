/**
 * Regras dos guard-rails do kit, independentes de ferramenta.
 *
 * Política (ver `.agents/context/08-convencoes-git.md` e `11-seguranca-infraestrutura.md`, §5):
 * - todo commit, push e merge de PR é feito manualmente pelo usuário — inclusive os commits
 *   que merge, rebase, cherry-pick, revert, pull e am criam implicitamente;
 * - arquivos `.env*` (exceto `.env.example`) não passam pelo agente, nem por ferramenta de
 *   arquivo nem por comando de shell;
 * - o agente não desliga as camadas de proteção (hooks de git, `core.hooksPath`, `--no-verify`);
 * - configuração de agente, de MCP e de hook só é escrita por mão humana — nem por ferramenta
 *   de arquivo nem por comando de shell.
 *
 * As regras de shell são textuais: reconhecem o comando como foi escrito. Truques de shell
 * (aspas partidas, `$IFS`, `$()`, `base64 | sh`) podem escapar delas — por isso existem os
 * hooks de git (`.githooks/`) e a proteção do servidor como camadas seguintes.
 *
 * @module regras
 */

/**
 * `git` (ou `git.exe`), com as opções globais que podem vir antes do subcomando:
 * `-c chave=valor`, `-C dir` (inclusive entre aspas) e `--opcao[=valor]` (`--no-pager`, `--git-dir=...`).
 */
const GIT = String.raw`\bgit(?:\.exe)?(?:\s+(?:-[cC]\s+(?:"[^"]*"|'[^']*'|\S+)|--[\w-]+(?:=\S+)?))*\s+`;

/**
 * Monta a expressão de um subcomando do git. O `(?![\w-])` impede que `merge`
 * case com `merge-tree`/`merge-base`, que são somente leitura e permitidos.
 *
 * @param {string} alternativas Subcomandos separados por `|`.
 * @returns {RegExp} Expressão do subcomando.
 */
function subcomando(alternativas) {
  return new RegExp(GIT + '(?:' + alternativas + ')(?![\\w-])');
}

/**
 * Pares [padrão que bloqueia, exceção que libera]. A exceção cobre as variantes
 * que não criam commit (`--no-commit`, `--ff-only`, `-n`) ou que desfazem (`--abort`, `--quit`).
 */
const REGRAS_GIT = [
  [subcomando('commit|push|am|commit-tree|update-ref|fast-import|send-pack|http-push'), null],
  [/\bgh\s+pr\s+merge\b/, null],
  [/\bgh\s+api\b.*(?:\/pulls\/[^/\s]+\/merge\b|\/merges\b|\/git\/(?:commits|refs|trees|blobs)\b)/i, /(?:-X|--method)[\s=]*['"]?GET\b/i],
  [/\bgh\s+api\b.*\/contents\//i, /^(?!.*(?:(?:-X|--method)[\s=]*['"]?(?:PUT|POST|PATCH|DELETE)\b|\s(?:-f|-F|--field|--raw-field|--input)\b))/i],
  [/\bgh\s+api\s+graphql\b.*\b(?:mergePullRequest|enablePullRequestAutoMerge|createCommitOnBranch|mergeBranch|updateRef|updateRefs|createRef)\b/i, null],
  [/\balias\.[\w-]+=/i, null],
  [new RegExp(GIT + String.raw`config\b(?!.*--(?:get|list)\b).*\balias\.`, 'i'), null],
  [subcomando('merge'), /--no-commit\b|--abort\b/],
  [subcomando('rebase'), /--abort\b|--quit\b/],
  [subcomando('cherry-pick|revert'), /(?:^|\s)-n\b|--no-commit\b|--abort\b|--quit\b/],
  [subcomando('pull'), /--ff-only\b/],
];

/** Tentativas de desligar as camadas de proteção do kit. */
const REGRAS_DESLIGAR_GUARDAS = [
  /core\.hookspath/i,
  /\bhookspath\s*=/i,
  /(?:^|\s)--no-verify\b/,
  /\bHUSKY\s*=\s*0\b/,
  /\b(?:rm|rmdir|del|erase|Remove-Item|mv|move|Move-Item|Rename-Item)\b[^;&|\n]*(?:\.githooks|\.husky|\.git[\\/]hooks|\.agents[\\/](?:hooks|githooks))/i,
];

/**
 * Sinais de que um comando escreve em arquivo: redirecionamento, cópia, edição no lugar,
 * criação, alteração de permissão e as funções de escrita de Node, Python e PowerShell.
 * Só são avaliados quando o comando cita um caminho protegido.
 */
const ESCRITA_NO_COMANDO = new RegExp([
  String.raw`(?<![-=<2&])>`,
  String.raw`\b(?:tee|cp|copy|xcopy|robocopy|mv|move|rm|del|erase|rmdir|truncate|touch|ln|install|chmod|chown|dd|rsync|patch|unzip|tar)\b`,
  String.raw`\bsed\b[^;&|\n]*\s-[a-zA-Z]*i`,
  String.raw`\bperl\b[^;&|\n]*\s-[a-zA-Z]*i`,
  String.raw`\b(?:Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Remove-Item|Rename-Item|Clear-Content)\b`,
  String.raw`\b(?:writeFile|appendFile|createWriteStream|copyFile|rename|unlink|rmSync|rm|cpSync|symlink|truncate|WriteAllText|WriteAllBytes)\w*\s*\(`,
  String.raw`\bopen\s*\([^)]*,\s*['"][^'"]*[wax+]`,
  String.raw`\bgit\s+(?:checkout|restore|config|apply|stash\s+(?:pop|apply))\b`,
].join('|'), 'i');

/** Leitura do valor de `core.hooksPath` é permitida — não altera nada. */
const LEITURA_HOOKSPATH = /\bgit\s+config\s+(?:--show-origin\s+)?--get(?:-all)?\s+core\.hookspath\s*$/i;

/**
 * Caminho de arquivo `.env*` citado num comando. O caractere anterior precisa ser um
 * separador (início, espaço, aspas, redirecionamento, `=`, `:` de unidade do Windows...),
 * para que `process.env.X` ou `$env:X` não casem.
 */
const CAMINHO_ENV_NO_COMANDO = /(?:^|[\s'"=<>|;&(:,`$})])((?:[\w.~-]*[\\/])*\.env[\w.-]*)(?=$|[\s'"|;&)<>,`])/g;

/** Configurações e hooks que as ferramentas executam sozinhas (caminho relativo, minúsculo). */
const CONFIGURACOES_DE_AGENTE = [
  /(?:^|\/)\.mcp\.json$/,
  /(?:^|\/)\.(?:cursor|vscode|gemini|windsurf|kiro|amazonq)\/mcp\.json$/,
  /(?:^|\/)\.claude\/settings(?:\.local)?\.json$/,
  /(?:^|\/)\.codex\/(?:config\.toml|hooks\.json)$/,
  /(?:^|\/)\.cursor\/(?:hooks\.json|cli\.json)$/,
  /(?:^|\/)\.gemini\/settings\.json$/,
  /(?:^|\/)\.agents\/hooks\.json$/,
  /(?:^|\/)\.agents\/hooks\//,
  /(?:^|\/)\.agents\/githooks\//,
  /(?:^|\/)\.githooks\//,
  /(?:^|\/)\.git\/(?:config|hooks\/)/,
  /(?:^|\/)\.husky\/(?:_\/|pre-commit$|prepare-commit-msg$|pre-applypatch$|pre-push$|reference-transaction$)/,
  /(?:^|\/)\.(?:claude|cursor|codex|agents)\/agents\//,
  /(?:^|\/)\.claude\/skills\//,
  /(?:^|\/)\.vscode\/(?:tasks|settings|launch)\.json$/,
  /(?:^|\/)\.gitattributes$/,
  /(?:^|\/)\.gitleaks(?:\.toml|ignore)$/,
];

export const MOTIVO_GIT =
  'Política do kit (.agents/context/08-convencoes-git.md): todo commit, push e merge de PR é feito MANUALMENTE pelo usuário — ' +
  'incluindo os commits que merge, rebase, cherry-pick, revert e pull criam implicitamente.\n' +
  'Use no lugar: `git merge --no-commit --no-ff <ref>` (traz as mudanças e deixa o commit ao usuário), `git pull --ff-only`, ' +
  '`git merge-tree --write-tree` (simula sem tocar em nada), e `--abort` para desfazer. ' +
  'Rebase é operação manual do usuário, e só em branch pessoal. Gere o texto do commit em vez de executar.';

export const MOTIVO_ENV =
  'Bloqueado pelo kit: arquivos .env contêm segredos e não devem ser lidos nem editados pelo agente ' +
  '(ver A04 em .agents/context/05-security-standards.md). Use .env.example para documentar variáveis.';

export const MOTIVO_ENV_SHELL =
  'Bloqueado pelo kit: o comando cita um arquivo .env, que contém segredos e não passa pelo agente — nem por leitura, ' +
  'cópia, busca ou execução (ver A04 em .agents/context/05-security-standards.md). Use .env.example; se precisar de um ' +
  'valor, peça ao usuário que o informe sem colar o segredo.';

export const MOTIVO_GUARDAS =
  'Bloqueado pelo kit: o comando desliga uma camada de proteção (core.hooksPath, --no-verify, HUSKY=0, alias de git ou remoção dos hooks). ' +
  'Desligar guard-rail é decisão do usuário, registrada em ADR (.agents/context/11-seguranca-infraestrutura.md, §5).';

export const MOTIVO_CONFIG =
  'Bloqueado pelo kit: configuração de agente, de MCP ou de hook só é alterada pelo usuário — injeção de prompt que reescreve ' +
  'esses arquivos é a forma mais comum de tomar controle de um agente (.agents/context/11-seguranca-infraestrutura.md, §5). ' +
  'Descreva a mudança para o usuário aplicar e revisar no PR. Registros gerados (.claude/skills, .claude/agents...) mudam ' +
  'pelo gerador: node .agents/scripts/gerar-ponteiros.mjs.';

/**
 * Diz se o comando só imprime texto: começa com `echo`/`printf` e não tem separador,
 * pipe, redirecionamento nem substituição de comando — nada do que está nele executa.
 *
 * @param {string} comando Comando completo.
 * @returns {boolean} true se o comando é só impressão de texto.
 */
export function apenasImprimeTexto(comando) {
  const cmd = comando || '';
  return /^\s*(?:echo|printf)\b/.test(cmd) && !/[;&|`<>\n]|\$\(/.test(cmd);
}

/**
 * Diz se o comando de shell cria commit, publica ou mescla PR.
 *
 * @param {string} comando Comando completo.
 * @returns {boolean} true se deve ser bloqueado.
 */
export function comandoCriaCommit(comando) {
  const cmd = comando || '';
  if (TEXTO_EXECUTADO.test(cmd) && REGRAS_GIT.some(([padrao]) => padrao.test(cmd))) return true;
  return segmentos(cmd).some((seg) => !apenasImprimeTexto(seg)
    && REGRAS_GIT.some(([padrao, excecao]) => padrao.test(seg) && !(excecao && excecao.test(seg))));
}

/** Texto impresso e entregue a um interpretador (`echo "git push" | sh`): o texto vira comando. */
const TEXTO_EXECUTADO = /\|\s*(?:sh|bash|zsh|dash|ksh|pwsh|powershell|cmd|iex|Invoke-Expression)\b/i;

/**
 * Divide o comando nos trechos que o shell executa separadamente (`;`, `&&`, `||`, `|`, `&`
 * e quebra de linha) e tira o comentário `# ...` de cada um. Avaliar regra e exceção por
 * trecho impede que `git merge --abort; git merge x` passe pela exceção do primeiro.
 * Separador dentro de aspas também divide: o erro fica do lado de bloquear.
 *
 * @param {string} comando Comando completo.
 * @returns {string[]} Trechos não vazios.
 */
export function segmentos(comando) {
  return String(comando || '')
    .split(/\r?\n|;|&&|\|\||\||&/)
    .map((seg) => seg.replace(/(?:^|\s)#.*$/, '').trim())
    .filter(Boolean);
}

/**
 * Caminhos citados num comando, um por palavra (aspas, redirecionamentos e separadores
 * contam como fronteira).
 *
 * @param {string} comando Comando completo.
 * @returns {string[]} Palavras que parecem caminho.
 */
function palavrasDoComando(comando) {
  return String(comando || '').split(/[\s'"`=<>|;&(),]+/).filter((p) => /[./\\]/.test(p));
}

/**
 * Diz se o comando escreve em configuração de agente, de MCP ou de hook — a mesma lista
 * que o `guard-arquivos` protege nas ferramentas de arquivo. Pasta protegida citada sem a
 * barra final (`.githooks`, `.agents/hooks`) também conta.
 *
 * @param {string} comando Comando completo.
 * @returns {boolean} true se deve ser bloqueado.
 */
export function comandoEscreveConfiguracao(comando) {
  const cmd = comando || '';
  if (apenasImprimeTexto(cmd)) return false;
  const citaProtegido = palavrasDoComando(cmd).some((p) => caminhoDeConfiguracaoDeAgente(p) || caminhoDeConfiguracaoDeAgente(`${p}/`));
  return citaProtegido && ESCRITA_NO_COMANDO.test(cmd);
}

/**
 * Diz se o comando tenta desligar uma camada de proteção do kit.
 *
 * @param {string} comando Comando completo.
 * @returns {boolean} true se deve ser bloqueado.
 */
export function comandoDesligaGuardas(comando) {
  const cmd = comando || '';
  if (apenasImprimeTexto(cmd) || LEITURA_HOOKSPATH.test(cmd.trim())) return false;
  return REGRAS_DESLIGAR_GUARDAS.some((re) => re.test(cmd));
}

/**
 * Diz se o caminho aponta para um arquivo de segredos `.env*`, exceto `.env.example`.
 *
 * @param {string} caminho Caminho absoluto ou relativo, com `/` ou `\`.
 * @returns {boolean} true se o acesso deve ser bloqueado.
 */
export function caminhoDeSegredo(caminho) {
  const nome = normalizarCaminho(caminho).split('/').pop() || '';
  return nome.startsWith('.env') && nome !== '.env.example';
}

/** Nomes de arquivo de segredo usados para testar se um glob os alcança. */
const NOMES_DE_SEGREDO = ['.env', '.env.local', '.env.production', '.env.development'];

/**
 * Diz se um glob de busca (o `glob` do Grep, por exemplo) alcança arquivos `.env*`.
 *
 * @param {string} glob Padrão como `.env*`, `**\/.env.*` ou `*.{ts,env}`.
 * @returns {boolean} true se a busca deve ser bloqueada.
 */
export function globAlcancaSegredo(glob) {
  const ultimo = normalizarCaminho(glob).split('/').pop() || '';
  // Busca não entra em arquivo oculto por padrão: só glob que mira ponto inicial ou "env" chega ao .env.
  if (!ultimo || !(ultimo.startsWith('.') || ultimo.includes('env'))) return false;
  let re = '';
  for (let i = 0; i < ultimo.length; i++) {
    const c = ultimo[i];
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (c === '{') {
      const fim = ultimo.indexOf('}', i);
      if (fim < 0) { re += '\\{'; continue; }
      re += `(?:${ultimo.slice(i + 1, fim).split(',').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*')).join('|')})`;
      i = fim;
    } else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  const regex = new RegExp(`^${re}$`);
  return NOMES_DE_SEGREDO.some((n) => regex.test(n));
}

/**
 * Diz se o comando de shell cita um arquivo `.env*` (exceto `.env.example`).
 *
 * @param {string} comando Comando completo.
 * @returns {boolean} true se deve ser bloqueado.
 */
export function comandoTocaSegredo(comando) {
  const cmd = comando || '';
  if (apenasImprimeTexto(cmd)) return false;
  for (const m of cmd.matchAll(CAMINHO_ENV_NO_COMANDO)) {
    if (caminhoDeSegredo(m[1])) return true;
  }
  return false;
}

/**
 * Normaliza um caminho para comparação: barras para `/`, minúsculas, sem prefixo
 * `\\?\` e sem pontos e espaços no fim de cada segmento — o Windows os descarta ao
 * abrir o arquivo, e foi assim que a proteção de `.mcp.json` do Copilot caiu
 * (CVE-2026-103572).
 *
 * @param {string} caminho Caminho bruto.
 * @returns {string} Caminho normalizado.
 */
export function normalizarCaminho(caminho) {
  return String(caminho || '')
    .replace(/^\\\\\?\\/, '')
    .replace(/\\/g, '/')
    .split('/')
    .map((parte) => (parte === '.' || parte === '..' ? parte : parte.replace(/[. ]+$/, '')))
    .join('/')
    .toLowerCase();
}

/**
 * Diz se o caminho é configuração de agente, de MCP ou de hook — arquivos que as
 * ferramentas executam sozinhas e que só o usuário pode alterar.
 *
 * @param {string} caminho Caminho absoluto ou relativo.
 * @returns {boolean} true se a escrita deve ser bloqueada.
 */
export function caminhoDeConfiguracaoDeAgente(caminho) {
  const normalizado = normalizarCaminho(caminho);
  return CONFIGURACOES_DE_AGENTE.some((re) => re.test(normalizado));
}
