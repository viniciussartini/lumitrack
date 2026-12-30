#!/usr/bin/env node
/**
 * Confere a documentação de um projeto contra os arquivos do repositório.
 *
 *   node verificar-docs.mjs [raiz] [--requisitos caminho] [--json]
 *   node verificar-docs.mjs [raiz] --carimbar docs/a.md docs/b.md
 *
 * Saída: 0 sem erros, 1 com erros, 2 em uso incorreto.
 * Requer Node 18 ou superior, sem dependências. Só --carimbar altera arquivos.
 * O README-DO-KIT.md, do claude-kit, não é documentação do projeto e fica de fora.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const PASTAS_IGNORADAS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'target', 'out', 'bin', 'obj',
  'coverage', '.next', '.venv', 'vendor',
]);
const EXTENSAO_CONHECIDA =
  /\.(?:[cm]?[jt]sx?|java|kt|cs|csproj|sln|py|go|rs|rb|php|sql|prisma|graphql|json|ya?ml|toml|xml|properties|gradle|md|html|s?css|sh|ps1|tf|env|example|lock)$/i;
const BINARIO =
  /\.(?:png|jpe?g|gif|webp|avif|ico|svg|pdf|docx?|xlsx?|pptx?|zip|gz|jar|class|dll|exe|woff2?|ttf|otf|mp[34]|wasm|lock)$/i;
const TAMANHO_MAXIMO = 1024 * 1024;
const ID_REQUISITO = /\b(RF|RNF|RN|FNC)-?(\d{1,4})\b/g;
const VARIAVEL = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const CARIMBO = /<!--\s*doc:\s*([^>]*?)\s*-->/;

const barra = (caminho) => caminho.split(path.sep).join('/');
const normalizarId = (tipo, numero) => `${tipo}${Number(numero)}`;

// ---------------------------------------------------------------- arquivos

function listarArquivos(raiz) {
  const git = spawnSync(
    'git',
    ['-C', raiz, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: 64 * TAMANHO_MAXIMO },
  );
  if (git.status === 0) {
    return [...new Set(git.stdout.split('\0').filter(Boolean))]
      .filter((a) => existsSync(path.join(raiz, a)))
      .sort();
  }
  const achados = [];
  const visitar = (pasta) => {
    for (const item of readdirSync(pasta, { withFileTypes: true })) {
      const completo = path.join(pasta, item.name);
      if (item.isDirectory()) {
        if (!PASTAS_IGNORADAS.has(item.name)) visitar(completo);
      } else if (item.isFile()) {
        achados.push(barra(path.relative(raiz, completo)));
      }
    }
  };
  visitar(raiz);
  return achados.sort();
}

function globParaRegex(glob) {
  const fonte = glob
    .replace(/^\.\//, '')
    .replace(/\/$/, '/**')
    .split(/(\*\*\/|\*\*|\*|\?)/)
    .map((parte) => {
      if (parte === '**/') return '(?:.*/)?';
      if (parte === '**') return '.*';
      if (parte === '*') return '[^/]*';
      if (parte === '?') return '[^/]';
      return parte.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return new RegExp(`^${fonte}$`);
}

const ehDocumento = (a) =>
  /\.md$/i.test(a) &&
  a !== 'README-DO-KIT.md' &&
  !/^\.(?:claude|agents|cursor|codex|github)\//.test(a) &&
  (/^docs\//.test(a) ||
    /(?:^|\/)readme[^/]*\.md$/i.test(a) ||
    /^(?:contributing|changelog|security|contribuindo)[^/]*\.md$/i.test(a));

// Registros históricos citam arquivos e comandos que podem já não existir.
const ehHistorico = (a) => /(?:^|\/)(?:adr\/|changelog)/i.test(a);

// ---------------------------------------------------------------- markdown

const apagar = (trecho) => trecho.replace(/[^\n]/g, ' ');
const CERCA = /^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)(?:^[ \t]*\2[`~]*[ \t]*$|(?![\s\S]))/gm;

/** Separa blocos de código, código em linha e texto, mantendo as posições. */
function decompor(conteudo) {
  const blocos = [];
  let texto = conteudo.replace(/<!--[\s\S]*?-->/g, apagar);
  texto = texto.replace(CERCA, (tudo, _recuo, _cerca, info, corpo, posicao) => {
    const inicio = posicao + tudo.indexOf('\n') + 1;
    blocos.push({ linguagem: info.trim().split(/\s+/)[0].toLowerCase(), corpo, inicio });
    return apagar(tudo);
  });
  const emLinha = [];
  texto = texto.replace(/(`+)([^`\n]+)\1(?!`)/g, (tudo, _c, codigo, posicao) => {
    emLinha.push({ codigo: codigo.trim(), inicio: posicao });
    return apagar(tudo);
  });
  return { texto, blocos, emLinha };
}

function ancoras(conteudo) {
  const { blocos } = decompor(conteudo);
  let limpo = conteudo;
  for (const b of blocos) limpo = limpo.replace(b.corpo, () => apagar(b.corpo));
  const vistas = new Map();
  const resultado = new Set();
  for (const [, titulo] of limpo.matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/gm)) {
    const base = titulo
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
      .trim()
      .replace(/ /g, '-');
    const repeticao = vistas.get(base) ?? 0;
    vistas.set(base, repeticao + 1);
    resultado.add(repeticao ? `${base}-${repeticao}` : base);
  }
  for (const [, id] of limpo.matchAll(/<[^>]+\b(?:id|name)=["']([^"']+)["']/g)) resultado.add(id);
  return resultado;
}

// ---------------------------------------------------------------- carimbo

function lerCarimbo(conteudo) {
  const achado = conteudo.match(CARIMBO);
  if (!achado) return null;
  const campos = Object.fromEntries(
    achado[1].split(/\s+/).map((par) => {
      const corte = par.indexOf('=');
      return corte < 0 ? [par, ''] : [par.slice(0, corte), par.slice(corte + 1)];
    }),
  );
  const fontes = (campos.fontes ?? '').split(',').filter(Boolean);
  return { fontes, hash: campos.hash, verificado: campos.verificado };
}

function resumirFontes(raiz, arquivos, fontes) {
  const semArquivo = [];
  const escolhidos = new Set();
  for (const fonte of fontes) {
    const regra = globParaRegex(fonte);
    const achados = arquivos.filter((a) => regra.test(a));
    if (!achados.length) semArquivo.push(fonte);
    achados.forEach((a) => escolhidos.add(a));
  }
  const resumo = createHash('sha256');
  for (const arquivo of [...escolhidos].sort()) {
    let bytes = readFileSync(path.join(raiz, arquivo));
    if (!BINARIO.test(arquivo)) {
      // Ignora a diferença de fim de linha entre Windows e Linux, e o carimbo
      // do próprio arquivo quando a fonte é outro documento.
      bytes = bytes.toString('utf8').replace(/\r\n/g, '\n').replace(CARIMBO, '');
    }
    resumo.update(arquivo).update('\0').update(bytes).update('\0');
  }
  return { hash: resumo.digest('hex').slice(0, 12), semArquivo };
}

function carimbar(raiz, arquivos, documentos) {
  let falhas = 0;
  for (const documento of documentos) {
    const completo = path.resolve(raiz, documento);
    if (!existsSync(completo)) {
      console.error(`${documento}: arquivo não encontrado`);
      falhas++;
      continue;
    }
    const conteudo = readFileSync(completo, 'utf8');
    const carimbo = lerCarimbo(conteudo);
    if (!carimbo?.fontes.length) {
      console.error(`${documento}: falta a linha <!-- doc: fontes=caminho,outro/** -->`);
      falhas++;
      continue;
    }
    const { hash, semArquivo } = resumirFontes(raiz, arquivos, carimbo.fontes);
    if (semArquivo.length) {
      console.error(`${documento}: fonte sem arquivo correspondente: ${semArquivo.join(', ')}`);
      falhas++;
      continue;
    }
    const agora = new Date();
    const data = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-');
    const linha = `<!-- doc: fontes=${carimbo.fontes.join(',')} verificado=${data} hash=${hash} -->`;
    writeFileSync(completo, conteudo.replace(CARIMBO, () => linha));
    console.log(`${documento}: carimbado em ${data}`);
  }
  return falhas ? 1 : 0;
}

// ---------------------------------------------------------------- projeto

function lerProjeto(raiz, arquivos) {
  const scripts = new Set();
  const alvosMake = new Set();
  const variaveisExemplo = new Set();
  const palavras = new Set();
  let temPacote = false;
  let temMake = false;
  for (const arquivo of arquivos) {
    if (BINARIO.test(arquivo) || /\.md$/i.test(arquivo)) continue;
    const completo = path.join(raiz, arquivo);
    const nome = path.posix.basename(arquivo);
    // Um .env real pode conter segredo; só os arquivos de exemplo são lidos.
    const exemplo = /^\.env\.(?:example|sample|template|exemplo)$|^env\.example$/i.test(nome);
    if (/^\.env/.test(nome) && !exemplo) continue;
    const dados = statSync(completo);
    if (!dados.isFile() || dados.size > TAMANHO_MAXIMO) continue;
    const conteudo = readFileSync(completo, 'utf8');
    for (const [palavra] of conteudo.matchAll(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g)) palavras.add(palavra);
    if (exemplo) {
      for (const [, v] of conteudo.matchAll(/^\s*#?\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)) variaveisExemplo.add(v);
    }
    if (nome === 'package.json') {
      temPacote = true;
      try {
        Object.keys(JSON.parse(conteudo).scripts ?? {}).forEach((s) => scripts.add(s));
      } catch {
        console.error(`${arquivo}: JSON inválido, comandos deste pacote não conferidos`);
      }
    }
    if (/^makefile$/i.test(nome)) {
      temMake = true;
      for (const [, alvo] of conteudo.matchAll(/^([\w.-]+)\s*:(?!=)/gm)) alvosMake.add(alvo);
    }
  }
  return { scripts, alvosMake, variaveisExemplo, palavras, temPacote, temMake };
}

function acharRequisitos(raiz, arquivos, informado) {
  if (informado) {
    const relativo = barra(path.relative(raiz, path.resolve(raiz, informado)));
    if (!existsSync(path.join(raiz, relativo))) throw new Error(`requisitos não encontrados: ${informado}`);
    return relativo;
  }
  return (
    ['.agents/context/02-requisitos.md', '.claude/project_context/02-requisitos.md'].find((a) =>
      existsSync(path.join(raiz, a)),
    ) ?? arquivos.find((a) => /(?:^|\/)[^/]*(?:requisitos|requirements)\.md$/i.test(a))
  );
}

// ---------------------------------------------------------------- análise

function analisar(raiz, arquivos, requisitosInformado) {
  const erros = [];
  const avisos = [];
  const projeto = lerProjeto(raiz, arquivos);
  const requisitos = acharRequisitos(raiz, arquivos, requisitosInformado);
  const documentos = arquivos.filter((a) => ehDocumento(a) || a === requisitos);
  const pastas = new Set(arquivos.flatMap((a) => a.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/'))));
  const cacheAncoras = new Map();
  const ignoradosPeloGit = new Map();
  const documentadas = new Set();
  const cobertos = new Set();
  const citados = new Map();
  const definidos = new Map();

  const existe = (relativo) => arquivos.includes(relativo) || pastas.has(relativo);
  const ignorado = (relativo) => {
    if (!ignoradosPeloGit.has(relativo)) {
      const r = spawnSync('git', ['-C', raiz, 'check-ignore', '-q', '--', relativo]);
      ignoradosPeloGit.set(relativo, r.status === 0);
    }
    return ignoradosPeloGit.get(relativo);
  };
  const obterAncoras = (relativo) => {
    if (!cacheAncoras.has(relativo)) {
      cacheAncoras.set(relativo, ancoras(readFileSync(path.join(raiz, relativo), 'utf8')));
    }
    return cacheAncoras.get(relativo);
  };

  for (const documento of documentos) {
    const conteudo = readFileSync(path.join(raiz, documento), 'utf8').replace(/\r\n/g, '\n');
    const pasta = path.posix.dirname(documento);
    const { texto, blocos, emLinha } = decompor(conteudo);
    const linha = (posicao) => conteudo.slice(0, posicao).split('\n').length;
    const erro = (posicao, msg) => erros.push(`${documento}:${linha(posicao)}: ${msg}`);
    const aviso = (posicao, msg) => avisos.push(`${documento}:${linha(posicao)}: ${msg}`);

    // Marcadores, inclusive dentro de blocos de código; menções em linha não contam.
    let paraMarcadores = conteudo;
    for (const { codigo, inicio } of emLinha) {
      const fim = inicio + codigo.length + 2;
      paraMarcadores = paraMarcadores.slice(0, inicio) + apagar(paraMarcadores.slice(inicio, fim)) + paraMarcadores.slice(fim);
    }
    for (const m of paraMarcadores.matchAll(/\[(?:PREENCHER|VERIFICAR|DIVERG[ÊE]NCIA|CAPTURA)\b[^\]]*\]/g)) {
      erro(m.index, `marcador aberto: ${m[0]}`);
    }

    // Links e imagens
    const conferirLink = (posicao, bruto) => {
      let destino = bruto.trim().replace(/^<|>$/g, '');
      if (!destino || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(destino)) return;
      try {
        destino = decodeURIComponent(destino);
      } catch {
        // Mantém o texto original quando a codificação do link é inválida.
      }
      const [semAncora, ancora] = destino.split('#');
      const arquivo = semAncora.split('?')[0];
      const alvo = !arquivo
        ? documento
        : path.posix.normalize(arquivo.startsWith('/') ? arquivo.slice(1) : path.posix.join(pasta, arquivo)).replace(/\/$/, '');
      if (alvo.startsWith('..')) return aviso(posicao, `link para fora do projeto: ${bruto}`);
      if (alvo !== '.' && !existe(alvo) && !existsSync(path.join(raiz, alvo))) {
        return erro(posicao, `link quebrado: ${bruto}`);
      }
      if (ancora && /\.md$/i.test(alvo) && !obterAncoras(alvo).has(ancora) && !obterAncoras(alvo).has(ancora.toLowerCase())) {
        erro(posicao, `âncora inexistente: ${bruto}`);
      }
    };
    for (const m of texto.matchAll(/(!?)\[([^\]]*)\]\(\s*(<[^>]+>|(?:[^()\s]|\([^()]*\))+)(?:\s+["'(][^)]*)?\s*\)/g)) {
      if (m[1] && !m[2].trim()) aviso(m.index, `imagem sem texto alternativo: ${m[3]}`);
      conferirLink(m.index, m[3]);
    }
    for (const m of texto.matchAll(/^[ \t]*\[(?!\^)[^\]]+\]:[ \t]*(\S+)/gm)) conferirLink(m.index, m[1]);

    // Requisitos
    for (const m of conteudo.matchAll(ID_REQUISITO)) {
      const id = normalizarId(m[1], m[2]);
      if (documento === requisitos) {
        // Exemplo do guia de preenchimento (citação) e modelo ainda vazio não definem requisito.
        const daLinha = conteudo.slice(conteudo.lastIndexOf('\n', m.index) + 1).split('\n', 1)[0];
        if (/^\s*>|\[PREENCHER/.test(daLinha)) continue;
        if (!definidos.has(id)) definidos.set(id, m[0]);
      } else {
        cobertos.add(id);
        if (!citados.has(id)) citados.set(id, { texto: m[0], onde: `${documento}:${linha(m.index)}` });
      }
    }

    // Variáveis documentadas contam mesmo em registro histórico ou bloco de código.
    for (const [v] of conteudo.matchAll(/\b[A-Z][A-Z0-9_]*\b/g)) documentadas.add(v);
    if (ehHistorico(documento)) continue;

    // Comandos
    const comandos = [
      ...blocos
        .filter((b) => ['bash', 'sh', 'shell', 'console', 'zsh', 'powershell', 'ps1'].includes(b.linguagem))
        .map((b) => ({ codigo: b.corpo.replace(/(^|\s)#.*$/gm, apagar), inicio: b.inicio })),
      ...emLinha,
    ];
    for (const { codigo, inicio } of comandos) {
      if (projeto.temPacote) {
        const exec = /\b(?:npm|pnpm|yarn|bun)(?:[ \t]+--?[\w-]+(?:[= \t]+(?!run\b)[^\s]+)?)*[ \t]+run[ \t]+(?:--?[\w-]+[ \t]+)*([\w:.-]+)/g;
        for (const m of codigo.matchAll(exec)) {
          if (!projeto.scripts.has(m[1])) erro(inicio + m.index, `comando inexistente no package.json: ${m[0]}`);
        }
      }
      if (projeto.temMake) {
        for (const m of codigo.matchAll(/^[ \t$]*make[ \t]+([a-z][\w.-]*)/gm)) {
          if (!projeto.alvosMake.has(m[1])) erro(inicio + m.index, `alvo inexistente no Makefile: ${m[0].trim()}`);
        }
      }
    }

    // Caminhos e variáveis citados entre crases
    for (const { codigo, inicio } of emLinha) {
      if (VARIAVEL.test(codigo) && !projeto.palavras.has(codigo)) {
        aviso(inicio, `variável ou constante não encontrada no projeto: ${codigo}`);
      }
      if (!/^(?:\.\/)?[\w.@()[\]-]+(?:\/[\w.@()[\]-]+)+\/?$/.test(codigo)) continue;
      const alvo = codigo.replace(/^\.\//, '').replace(/\/$/, '');
      const primeira = alvo.split('/')[0];
      if (primeira === '..' || PASTAS_IGNORADAS.has(primeira)) continue;
      // Sem extensão nem pasta conhecida, pode ser "application/json" ou "origin/main".
      if (!EXTENSAO_CONHECIDA.test(alvo) && !pastas.has(primeira)) continue;
      const achou =
        existe(alvo) ||
        existe(path.posix.normalize(path.posix.join(pasta, alvo))) ||
        arquivos.some((a) => a.endsWith(`/${alvo}`)) ||
        [...pastas].some((p) => p.endsWith(`/${alvo}`));
      if (!achou && !ignorado(alvo)) erro(inicio, `arquivo ou pasta não encontrado: ${codigo}`);
    }

    // Validade em relação às fontes
    const carimbo = lerCarimbo(conteudo);
    if (carimbo?.fontes.length) {
      const { hash, semArquivo } = resumirFontes(raiz, arquivos, carimbo.fontes);
      if (semArquivo.length) {
        erros.push(`${documento}: fonte declarada sem arquivo correspondente: ${semArquivo.join(', ')}`);
      } else if (!carimbo.hash) {
        avisos.push(`${documento}: fontes declaradas, mas o documento nunca foi carimbado`);
      } else if (carimbo.hash !== hash) {
        avisos.push(`${documento}: as fontes mudaram desde ${carimbo.verificado ?? 'a última conferência'}: ${carimbo.fontes.join(', ')}`);
      }
    }
  }

  if (requisitos) {
    for (const [id, { texto, onde }] of citados) {
      if (!definidos.has(id)) erros.push(`${onde}: requisito citado, mas ausente de ${requisitos}: ${texto}`);
    }
    const semCobertura = [...definidos].filter(([id]) => !cobertos.has(id)).map(([, t]) => t);
    if (semCobertura.length) {
      avisos.push(`requisitos que nenhum documento menciona (${semCobertura.length} de ${definidos.size}): ${semCobertura.join(', ')}`);
    }
  }
  const semDocumentacao = [...projeto.variaveisExemplo].filter((v) => !documentadas.has(v));
  if (documentos.length && semDocumentacao.length) {
    avisos.push(`variáveis do arquivo de exemplo sem documentação: ${semDocumentacao.join(', ')}`);
  }
  return { documentos: documentos.length, requisitos: requisitos ?? null, erros, avisos };
}

// ---------------------------------------------------------------- principal

function principal() {
  let opcoes;
  try {
    opcoes = parseArgs({
      allowPositionals: true,
      options: {
        carimbar: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        requisitos: { type: 'string' },
      },
    });
  } catch (falha) {
    console.error(falha.message);
    return 2;
  }
  const { values, positionals } = opcoes;
  const raiz = path.resolve(positionals[0] ?? '.');
  if (!existsSync(raiz) || !statSync(raiz).isDirectory()) {
    console.error(`Pasta não encontrada: ${raiz}. Informe a raiz do projeto como primeiro argumento.`);
    return 2;
  }
  const arquivos = listarArquivos(raiz);
  if (values.carimbar) {
    if (positionals.length < 2) {
      console.error('Informe a raiz e ao menos um documento: verificar-docs.mjs . --carimbar docs/a.md');
      return 2;
    }
    return carimbar(raiz, arquivos, positionals.slice(1));
  }

  let resultado;
  try {
    resultado = analisar(raiz, arquivos, values.requisitos);
  } catch (falha) {
    console.error(`Não foi possível analisar: ${falha.message}`);
    return 2;
  }
  if (values.json) {
    console.log(JSON.stringify(resultado, null, 2));
  } else {
    console.log(`Documentos: ${resultado.documentos} | requisitos: ${resultado.requisitos ?? 'não localizados'}`);
    for (const [titulo, itens] of [['ERROS', resultado.erros], ['AVISOS', resultado.avisos]]) {
      if (itens.length) console.log(`\n${titulo} (${itens.length})\n${itens.map((i) => `  - ${i}`).join('\n')}`);
    }
    if (!resultado.documentos) console.log('\nNenhum documento encontrado em docs/ nem README.');
    else if (!resultado.erros.length && !resultado.avisos.length) console.log('\nNenhum problema encontrado.');
  }
  return resultado.erros.length ? 1 : 0;
}

process.exitCode = principal();
