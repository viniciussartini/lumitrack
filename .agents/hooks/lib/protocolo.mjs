/**
 * Protocolo de entrada e saída dos hooks do kit para cada ferramenta suportada.
 *
 * Cada ferramenta entrega o evento em um JSON diferente no stdin e espera a decisão
 * em um formato diferente. Este módulo isola essas diferenças: os guard-rails só
 * trabalham com {@link Evento} e chamam {@link negar}, {@link permitir} ou
 * {@link adicionarContexto}, sem saber quem os chamou.
 *
 * Ferramentas e formatos:
 * - `claude`: PreToolUse/UserPromptSubmit; nega com exit 2 + motivo no stderr.
 * - `codex`: PreToolUse/UserPromptSubmit; nega com JSON `hookSpecificOutput` (exit 0),
 *   porque exit 2 já foi tratado como falha do hook (e liberado) no Windows.
 * - `cursor`: beforeShellExecution/beforeReadFile/preToolUse; responde sempre JSON
 *   com `permission`, pois saída vazia ou inválida em hook de permissão bloqueia.
 * - `antigravity`: PreToolUse com `toolCall`; responde sempre JSON com `decision`
 *   e exit 0, porque falha do hook é ignorada e a ferramenta seguiria.
 *
 * @module protocolo
 */

/** Ferramentas aceitas como primeiro argumento do hook. */
export const FERRAMENTAS = ['claude', 'codex', 'cursor', 'antigravity'];

/**
 * Evento normalizado, independente da ferramenta.
 *
 * @typedef {object} Evento
 * @property {string} ferramenta  Uma de {@link FERRAMENTAS}.
 * @property {string} comando     Comando de shell que será executado ('' se não houver).
 * @property {string[]} caminhos  Caminhos de arquivo que a ação vai ler ou alterar.
 * @property {string[]} globs     Filtros de arquivo de uma busca (`glob`/`include` do Grep).
 * @property {boolean} escrita    A ação cria, altera ou apaga arquivo (false para leitura e busca).
 * @property {string} prompt      Texto do prompt do usuário ('' fora de eventos de prompt).
 * @property {object} bruto       JSON original recebido, para regras específicas.
 */

/**
 * Lê o primeiro argumento da linha de comando e valida a ferramenta.
 * Sem argumento, assume `claude`, o formato original do kit.
 *
 * @param {string[]} argv Argumentos do processo (`process.argv`).
 * @returns {string} Nome da ferramenta.
 */
export function ferramentaDosArgumentos(argv) {
  const nome = (argv[2] || 'claude').toLowerCase();
  return FERRAMENTAS.includes(nome) ? nome : 'claude';
}

/**
 * Lê todo o stdin como texto.
 *
 * @returns {Promise<string>} Conteúdo recebido.
 */
export function lerStdin() {
  return new Promise((resolve) => {
    let dados = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (parte) => { dados += parte; });
    process.stdin.on('end', () => resolve(dados));
    process.stdin.on('error', () => resolve(dados));
  });
}

/**
 * Extrai os caminhos de arquivo de um patch no formato do `apply_patch` do Codex
 * (linhas `*** Add File:`, `*** Update File:`, `*** Delete File:` e `*** Move to:`).
 *
 * @param {string} patch Texto do patch.
 * @returns {string[]} Caminhos encontrados.
 */
export function caminhosDoPatch(patch) {
  const caminhos = [];
  const re = /^\*\*\* (?:Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/gm;
  let m;
  while ((m = re.exec(patch || '')) !== null) caminhos.push(m[1]);
  return caminhos;
}

/**
 * Coleta caminhos nos campos usuais de argumentos de ferramenta de arquivo.
 *
 * @param {object} entrada Objeto de argumentos da ferramenta.
 * @returns {string[]} Caminhos não vazios.
 */
function caminhosDosCampos(entrada) {
  return valoresDosCampos(entrada, ['file_path', 'path', 'target_file', 'notebook_path', 'Path']);
}

/**
 * Coleta os filtros de arquivo de uma busca (`glob` e `include` do Grep).
 *
 * @param {object} entrada Objeto de argumentos da ferramenta.
 * @returns {string[]} Padrões não vazios.
 */
function globsDosCampos(entrada) {
  return valoresDosCampos(entrada, ['glob', 'include', 'Includes']);
}

/** Valores de texto não vazios dos campos indicados (arrays de texto também contam). */
function valoresDosCampos(entrada, campos) {
  if (!entrada || typeof entrada !== 'object') return [];
  return campos.flatMap((campo) => (Array.isArray(entrada[campo]) ? entrada[campo] : [entrada[campo]]))
    .filter((valor) => typeof valor === 'string' && valor.length > 0);
}

/**
 * Converte o JSON recebido de uma ferramenta em {@link Evento}.
 *
 * @param {string} ferramenta Uma de {@link FERRAMENTAS}.
 * @param {object} j JSON já interpretado.
 * @returns {Evento} Evento normalizado.
 */
export function normalizar(ferramenta, j) {
  const evento = { ferramenta, comando: '', caminhos: [], globs: [], prompt: '', escrita: false, bruto: j };
  if (ferramenta === 'antigravity') {
    const args = (j.toolCall && j.toolCall.args) || {};
    evento.escrita = ['write_file', 'edit_file'].includes(j.toolCall && j.toolCall.name);
    evento.comando = typeof args.CommandLine === 'string' ? args.CommandLine : '';
    evento.caminhos = caminhosDosCampos(args);
    evento.globs = globsDosCampos(args);
    evento.prompt = typeof j.prompt === 'string' ? j.prompt : '';
    return evento;
  }
  if (ferramenta === 'cursor') {
    const entrada = j.tool_input || {};
    evento.comando = typeof j.command === 'string' ? j.command
      : (typeof entrada.command === 'string' ? entrada.command : '');
    evento.caminhos = [
      ...(typeof j.file_path === 'string' && j.file_path ? [j.file_path] : []),
      ...caminhosDosCampos(entrada),
    ];
    evento.globs = globsDosCampos(entrada);
    evento.prompt = typeof j.prompt === 'string' ? j.prompt : '';
    // beforeReadFile não traz tool_name; no preToolUse, Read é leitura e Write/Delete são escrita.
    evento.escrita = typeof j.tool_name === 'string' && !['Read', 'Grep'].includes(j.tool_name);
    return evento;
  }
  const entrada = j.tool_input || {};
  evento.escrita = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch'].includes(j.tool_name);
  if (ferramenta === 'codex' && j.tool_name === 'apply_patch') {
    evento.caminhos = caminhosDoPatch(entrada.command);
  } else {
    evento.comando = typeof entrada.command === 'string' ? entrada.command : '';
    evento.caminhos = caminhosDosCampos(entrada);
    evento.globs = globsDosCampos(entrada);
  }
  evento.prompt = typeof j.prompt === 'string' ? j.prompt : '';
  return evento;
}

/**
 * Escreve a decisão de negar no formato da ferramenta e define o código de saída.
 * Não chama `process.exit`: em pipes do Windows a escrita é assíncrona e sairia
 * truncada; o processo termina sozinho depois de esvaziar o stdout.
 *
 * @param {string} ferramenta Uma de {@link FERRAMENTAS}.
 * @param {string} motivo Mensagem para o agente e para o usuário.
 * @returns {void}
 */
export function negar(ferramenta, motivo) {
  if (ferramenta === 'claude') {
    process.stderr.write(motivo + '\n');
    process.exitCode = 2;
    return;
  }
  if (ferramenta === 'codex') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: motivo,
      },
    }));
    process.stderr.write(motivo + '\n');
    process.exitCode = 0;
    return;
  }
  if (ferramenta === 'cursor') {
    process.stdout.write(JSON.stringify({ permission: 'deny', user_message: motivo, agent_message: motivo }));
    process.exitCode = 0;
    return;
  }
  process.stdout.write(JSON.stringify({ decision: 'deny', reason: motivo }));
  process.exitCode = 0;
}

/**
 * Libera a ação no formato da ferramenta. No Cursor e no Antigravity a liberação
 * precisa ser explícita: saída vazia não é aceita como "pode".
 *
 * @param {string} ferramenta Uma de {@link FERRAMENTAS}.
 * @returns {void}
 */
export function permitir(ferramenta) {
  if (ferramenta === 'cursor') process.stdout.write(JSON.stringify({ permission: 'allow' }));
  if (ferramenta === 'antigravity') process.stdout.write(JSON.stringify({ decision: 'allow' }));
  process.exitCode = 0;
}

/**
 * Acrescenta texto ao contexto do agente em eventos de prompt (Claude Code e Codex
 * aceitam texto puro no stdout com exit 0). Nas demais ferramentas não faz nada.
 *
 * @param {string} ferramenta Uma de {@link FERRAMENTAS}.
 * @param {string} texto Instrução a injetar.
 * @returns {void}
 */
export function adicionarContexto(ferramenta, texto) {
  if ((ferramenta === 'claude' || ferramenta === 'codex') && texto) process.stdout.write(texto + '\n');
  process.exitCode = 0;
}

/**
 * Executa um guard-rail de permissão: lê o evento, aplica a regra e responde.
 * JSON inválido nega a ação com uma mensagem clara, para que uma mudança de formato
 * da ferramenta apareça como erro visível em vez de desligar a proteção em silêncio.
 *
 * @param {(evento: Evento) => (string|null)} regra Retorna o motivo para negar, ou null para liberar.
 * @returns {Promise<void>}
 */
export async function executarGuarda(regra) {
  const ferramenta = ferramentaDosArgumentos(process.argv);
  const texto = await lerStdin();
  let j;
  try {
    j = JSON.parse(texto);
  } catch {
    negar(ferramenta, 'Guard-rail do kit: a entrada do hook não é um JSON válido para "' + ferramenta +
      '". A ação foi bloqueada por segurança. Confira o registro do hook e rode `node --test ".agents/**/*.test.mjs"`.');
    return;
  }
  let motivo = null;
  try {
    motivo = regra(normalizar(ferramenta, j));
  } catch (erro) {
    negar(ferramenta, 'Guard-rail do kit: erro interno ao avaliar a ação (' + (erro && erro.message) + '). Ação bloqueada por segurança.');
    return;
  }
  if (motivo) negar(ferramenta, motivo);
  else permitir(ferramenta);
}
