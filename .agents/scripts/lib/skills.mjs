/**
 * Leitura das skills canônicas do kit (`.agents/skills/<nome>/SKILL.md`) e geração
 * dos arquivos de cada ferramenta que apontam para elas.
 *
 * A fonte única é `.agents/skills`. Os arquivos gerados só registram a skill ou o
 * subagente no formato de cada ferramenta e mandam seguir a fonte; não copiam o
 * procedimento, para que uma mudança aconteça em um só lugar.
 *
 * @module skills
 */
import fs from 'node:fs';
import path from 'node:path';

export const MARCA_GERADO = 'GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`.';

/** Esforço aceito pelo Codex em `model_reasoning_effort`. */
const ESFORCO_CODEX = { low: 'low', medium: 'medium', high: 'high', xhigh: 'high', max: 'high' };

/**
 * Lê um valor escalar de YAML no subconjunto usado pelo kit: texto simples ou
 * string entre aspas duplas no padrão JSON.
 *
 * @param {string} bruto Valor depois dos dois-pontos.
 * @returns {string} Valor interpretado.
 */
function valorEscalar(bruto) {
  const v = bruto.trim();
  return v.startsWith('"') ? JSON.parse(v) : v;
}

/**
 * Interpreta o frontmatter de uma skill canônica: chaves de primeiro nível e o
 * mapa `metadata` com dois espaços de recuo.
 *
 * @param {string} texto Conteúdo do SKILL.md.
 * @param {string} origem Caminho, para mensagens de erro.
 * @returns {{ name: string, description: string, metadata: Record<string,string> }}
 */
export function lerFrontmatter(texto, origem) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(texto);
  if (!m) throw new Error(`${origem}: frontmatter ausente`);
  const dados = { metadata: {} };
  let emMetadata = false;
  for (const linha of m[1].split(/\r?\n/)) {
    if (!linha.trim()) continue;
    const sub = /^ {2}([\w-]+):\s*(.*)$/.exec(linha);
    if (emMetadata && sub) {
      dados.metadata[sub[1]] = valorEscalar(sub[2]);
      continue;
    }
    const topo = /^([\w-]+):\s*(.*)$/.exec(linha);
    if (!topo) throw new Error(`${origem}: linha de frontmatter não reconhecida: ${linha}`);
    emMetadata = topo[1] === 'metadata' && topo[2] === '';
    if (!emMetadata) dados[topo[1]] = valorEscalar(topo[2]);
  }
  for (const campo of ['name', 'description']) {
    if (!dados[campo]) throw new Error(`${origem}: campo obrigatório "${campo}" ausente`);
  }
  return dados;
}

/**
 * Lista as skills canônicas com o frontmatter já interpretado.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {Array<{ nome: string, fonte: string, name: string, description: string, metadata: Record<string,string> }>}
 */
export function listarSkills(raiz) {
  const base = path.join(raiz, '.agents', 'skills');
  return fs.readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((nome) => {
      const fonte = path.posix.join('.agents', 'skills', nome, 'SKILL.md');
      const fm = lerFrontmatter(fs.readFileSync(path.join(raiz, fonte), 'utf8'), fonte);
      return { nome, fonte, ...fm };
    });
}

/**
 * Texto da instrução que todo arquivo gerado carrega.
 *
 * @param {string} fonte Caminho da skill canônica.
 * @returns {string} Instrução de leitura da fonte.
 */
function instrucao(fonte) {
  return `Leia e siga integralmente \`${fonte}\`. Esse arquivo é o procedimento canônico do kit, ` +
    'compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. ' +
    'Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.';
}

/**
 * Formata um frontmatter YAML a partir de pares chave/valor. Strings vão entre
 * aspas no padrão JSON (válido em YAML); listas viram sequências em bloco.
 *
 * @param {Array<[string, string|boolean|string[]]>} pares Pares em ordem.
 * @returns {string} Bloco `---`.
 */
function frontmatter(pares) {
  const linhas = ['---'];
  for (const [chave, valor] of pares) {
    if (Array.isArray(valor)) {
      linhas.push(`${chave}:`);
      for (const item of valor) linhas.push(`  - ${JSON.stringify(item)}`);
    } else if (typeof valor === 'boolean') {
      linhas.push(`${chave}: ${valor}`);
    } else {
      linhas.push(`${chave}: ${/^[\w.-]+$/.test(valor) ? valor : JSON.stringify(valor)}`);
    }
  }
  linhas.push('---');
  return linhas.join('\n');
}

/**
 * Gera o conteúdo de todos os arquivos derivados, por caminho relativo à raiz.
 * Skills (`kit-tipo: skill`) ganham ponteiro no Claude Code; procedimentos
 * isolados (`kit-tipo: agente`) ganham subagente nas quatro ferramentas.
 *
 * @param {ReturnType<typeof listarSkills>} skills Skills canônicas.
 * @returns {Map<string, string>} Caminho → conteúdo.
 */
export function gerarArquivos(skills) {
  const arquivos = new Map();
  for (const s of skills) {
    const meta = s.metadata;
    const tipo = meta['kit-tipo'];
    const corpo = `<!-- ${MARCA_GERADO} -->\n\n${instrucao(s.fonte)}\n`;
    if (tipo === 'skill') {
      arquivos.set(`.claude/skills/${s.nome}/SKILL.md`, frontmatter([
        ['name', s.name],
        ['description', s.description],
        ['model', meta['claude-model']],
        ['effort', meta['claude-effort']],
      ]) + '\n' + corpo);
      continue;
    }
    if (tipo !== 'agente') throw new Error(`${s.fonte}: metadata.kit-tipo deve ser "skill" ou "agente"`);
    const somenteLeitura = meta['somente-leitura'] === 'true';

    arquivos.set(`.claude/agents/${s.nome}.md`, frontmatter([
      ['name', s.name],
      ['description', s.description],
      ['tools', meta['claude-tools']],
      ['model', meta['claude-model']],
      ['effort', meta['claude-effort']],
    ]) + '\n' + corpo);

    arquivos.set(`.cursor/agents/${s.nome}.md`, frontmatter([
      ['name', s.name],
      ['description', s.description],
      ['model', 'inherit'],
      ['readonly', somenteLeitura],
    ]) + '\n' + corpo);

    arquivos.set(`.agents/agents/${s.nome}.md`, frontmatter([
      ['name', s.name],
      ['description', s.description],
      // Antigravity não tem ferramenta de busca nomeável aqui: a busca usa run_command,
      // que roda em sandbox; a proibição de escrita vale pelas instruções e pelos guard-rails do kit.
      ['tools', ['read_file', 'run_command', 'send_message']],
      ['mainAgent', false],
      ['subagent', true],
      ['model', 'inherit'],
      ['commandExecutionPolicy', 'sandbox'],
      ['skills', [`//.agents/skills/${s.nome}`]],
    ]) + '\n' + corpo);

    const esforco = ESFORCO_CODEX[meta['claude-effort']] || 'medium';
    arquivos.set(`.codex/agents/${s.nome}.toml`, [
      `# ${MARCA_GERADO}`,
      `name = ${JSON.stringify(s.name)}`,
      `description = ${JSON.stringify(s.description)}`,
      `model_reasoning_effort = ${JSON.stringify(esforco)}`,
      `developer_instructions = ${JSON.stringify(instrucao(s.fonte) + (somenteLeitura
        ? ' Este subagente é somente-leitura: não crie, não edite e não apague arquivos.'
        : ' Não altere arquivos do repositório; a única escrita permitida é o comentário no PR descrito no procedimento.'))}`,
      '',
    ].join('\n'));
  }
  return arquivos;
}

/**
 * Pastas cujo conteúdo é inteiramente gerado; arquivo sobrando nelas é órfão.
 * `.claude/skills` e `.claude/agents` só recebem ponteiros do kit.
 */
export const PASTAS_GERADAS = ['.claude/skills', '.claude/agents', '.cursor/agents', '.agents/agents', '.codex/agents'];

/**
 * Lista, recursivamente, os arquivos das pastas geradas, separando os que têm a marca de
 * gerado dos que não têm (skill ou subagente que o projeto criou direto na pasta da ferramenta).
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {{ gerados: string[], proprios: string[] }} Caminhos relativos com `/`.
 */
export function arquivosDasPastasGeradas(raiz) {
  const gerados = [];
  const proprios = [];
  const visitar = (rel) => {
    const abs = path.join(raiz, rel);
    if (!fs.existsSync(abs)) return;
    for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
      const filho = path.posix.join(rel, d.name);
      if (d.isDirectory()) visitar(filho);
      else (fs.readFileSync(path.join(raiz, filho), 'utf8').includes(MARCA_GERADO) ? gerados : proprios).push(filho);
    }
  };
  PASTAS_GERADAS.forEach(visitar);
  return { gerados: gerados.sort(), proprios: proprios.sort() };
}

/**
 * Arquivos com a marca de gerado nas pastas geradas — os únicos que o gerador pode
 * reescrever ou apagar.
 *
 * @param {string} raiz Raiz do repositório.
 * @returns {string[]} Caminhos relativos com `/`.
 */
export function arquivosExistentesGerados(raiz) {
  return arquivosDasPastasGeradas(raiz).gerados;
}
