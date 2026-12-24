#!/usr/bin/env node
/**
 * Hook de git do kit: recusa commit, merge, rebase, cherry-pick, revert, am e push
 * quando o processo vem de um agente de IA. No `pre-push` do usuário, roda em seguida
 * a etapa rápida do CI local (`.agents/scripts/ci-local.mjs rapida`).
 *
 * O `reference-transaction` fecha o que os demais não veem: `git commit-tree` + `update-ref`,
 * `git am --no-verify` e qualquer outro caminho que grave numa branch um commit que nenhuma
 * referência alcançava. Nenhuma opção de linha de comando pula esse hook.
 *
 * É a segunda camada dos guard-rails (`.agents/context/11-seguranca-infraestrutura.md`, §5).
 * A primeira (hooks de cada ferramenta) lê o comando como texto e pode ser enganada por
 * truques de shell; aqui quem chama é o próprio git, depois que o shell já expandiu tudo.
 * O `prepare-commit-msg` roda até com `--no-verify`, e cobre commit, merge, rebase,
 * cherry-pick, revert e `--amend`. O `pre-push` e o `pre-applypatch` são pulados por
 * `--no-verify`; o `reference-transaction` cobre o `am`, mas o push só o servidor barra.
 *
 * Uso (pelos scripts de `.githooks/`): node .agents/githooks/bloquear-agente.mjs <hook>
 *
 * O commit do usuário, no terminal dele, passa normalmente: nenhum sinal de agente
 * está presente nesse ambiente.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Sinais de que o processo foi aberto por um agente: [variável, teste, ferramenta].
 * `KIT_AGENTE` é definida pelo próprio kit na configuração de cada ferramenta que permite;
 * as demais são definidas pelas ferramentas.
 */
export const SINAIS_DE_AGENTE = [
  ['KIT_AGENTE', (v) => Boolean(v), (v) => v],
  ['CLAUDECODE', (v) => v === '1', () => 'Claude Code'],
  ['CURSOR_AGENT', (v) => v === '1', () => 'Cursor'],
  ['CODEX_SANDBOX', (v) => Boolean(v), () => 'Codex'],
  ['CODEX_SANDBOX_NETWORK_DISABLED', (v) => v === '1', () => 'Codex'],
];

/**
 * Procura sinal de agente no ambiente.
 *
 * @param {Record<string, string|undefined>} env Variáveis de ambiente.
 * @returns {{ variavel: string, ferramenta: string } | null} Sinal encontrado, ou null.
 */
export function detectarAgente(env) {
  for (const [variavel, ativo, nome] of SINAIS_DE_AGENTE) {
    const valor = env[variavel];
    if (valor !== undefined && ativo(valor)) return { variavel, ferramenta: nome(valor) };
  }
  return null;
}

/** Operação bloqueada por hook, para a mensagem. */
const OPERACAO = {
  'prepare-commit-msg': 'commit (inclui merge, rebase, cherry-pick, revert e --amend)',
  'pre-applypatch': 'git am',
  'pre-push': 'push',
  'reference-transaction': 'gravação de commit novo numa branch',
};

/** SHA nulo: referência criada (no antigo) ou apagada (no novo). */
const SHA_ZERO = /^0+$/;

/**
 * Referências que o `reference-transaction` vai atualizar e que precisam ser conferidas:
 * branches locais e `HEAD` (commit em HEAD destacado), com valor novo não nulo.
 *
 * @param {string} entrada Linhas `<antigo> <novo> <referência>` que o git envia.
 * @returns {Array<{ novo: string, referencia: string }>} Atualizações a conferir.
 */
export function atualizacoesDeBranch(entrada) {
  return String(entrada || '').split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((p) => p.length === 3)
    .map(([, novo, referencia]) => ({ novo, referencia }))
        .filter(({ novo, referencia }) => !SHA_ZERO.test(novo) && !novo.startsWith('ref:') && (referencia === 'HEAD' || referencia.startsWith('refs/heads/')));
}

/**
 * Commits que a transação traria para as branches sem que nenhuma referência existente os
 * alcançasse — ou seja, criados agora. Criar branch, avançar com `pull --ff-only`, trocar de
 * branch e `reset` para um commit conhecido não aparecem aqui.
 *
 * @param {Array<{ novo: string, referencia: string }>} atualizacoes Atualizações de branch.
 * @param {(args: string[]) => string} git Executor de git (saída de texto).
 * @returns {Array<{ novo: string, referencia: string }>} Atualizações com commit novo.
 */
export function commitsNovos(atualizacoes, git) {
  return atualizacoes.filter(({ novo }) => git(['rev-list', '-n', '1', novo, '--not', '--all']).trim() !== '');
}

/**
 * Executa o `reference-transaction` no estado `prepared`: devolve 1 (aborta a transação)
 * se o agente estiver gravando commit novo numa branch.
 *
 * @param {string} estado Primeiro argumento do hook (`prepared`, `committed`, `aborted`).
 * @param {string} entrada Linhas recebidas no stdin.
 * @param {Record<string, string|undefined>} env Variáveis de ambiente.
 * @param {(args: string[]) => string} git Executor de git.
 * @returns {number} Código de saída.
 */
export function executarReferencias(estado, entrada, env, git) {
  if (estado !== 'prepared') return 0;
  const sinal = detectarAgente(env);
  if (!sinal) return 0;
  const novos = commitsNovos(atualizacoesDeBranch(entrada), git);
  if (novos.length === 0) return 0;
  process.stderr.write(
    `Bloqueado pelo kit (hook de git reference-transaction): o agente (${sinal.ferramenta}, detectado por ${sinal.variavel}) ` +
    `tentou gravar commit novo em ${novos.map((n) => n.referencia).join(', ')}.\n` +
    'Commit é feito MANUALMENTE pelo usuário, no terminal dele (.agents/context/08-convencoes-git.md). Gere o texto do commit e devolva ao usuário.\n',
  );
  return 1;
}

/**
 * Executa o hook: devolve o código de saída (0 libera, 1 recusa).
 *
 * @param {string} hook Nome do hook de git.
 * @param {Record<string, string|undefined>} env Variáveis de ambiente.
 * @returns {number} Código de saída.
 */
export function executar(hook, env) {
  const sinal = detectarAgente(env);
  if (!sinal) return 0;
  process.stderr.write(
    `Bloqueado pelo kit (hook de git ${hook}): ${OPERACAO[hook] || hook} feito por agente de IA ` +
    `(${sinal.ferramenta}, detectado por ${sinal.variavel}).\n` +
    'Commit, push e merge são feitos MANUALMENTE pelo usuário, no terminal dele (.agents/context/08-convencoes-git.md). ' +
    'Gere o texto do commit e devolva ao usuário.\n',
  );
  return 1;
}

/** SHA nulo: no `pre-push`, indica que a referência está sendo apagada no remoto. */
const SHA_NULO = /^0+$/;

/**
 * Decide se o push do usuário passa pela etapa rápida do CI local.
 * Não passa quando o usuário pediu para pular (`KIT_PULAR_CI_LOCAL=1`), quando o push só
 * apaga referências remotas ou quando o repositório não tem o script.
 *
 * @param {string} entrada Linhas que o git envia ao `pre-push`: `<ref local> <sha local> <ref remota> <sha remoto>`.
 * @param {Record<string, string|undefined>} env Variáveis de ambiente.
 * @param {boolean} temScript Se `.agents/scripts/ci-local.mjs` existe.
 * @returns {boolean} true para rodar.
 */
export function deveRodarCiNoPush(entrada, env, temScript) {
  if (!temScript || env.KIT_PULAR_CI_LOCAL === '1') return false;
  const linhas = entrada.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (linhas.length === 0) return true;
  return linhas.some((l) => !SHA_NULO.test(l.split(/\s+/)[1] || ''));
}

/**
 * Roda a etapa rápida do CI local no diretório atual (a raiz do repositório, onde o git executa os hooks).
 *
 * @returns {number} Código de saída do CI local.
 */
function rodarCiRapida() {
  process.stderr.write('kit: rodando o CI local (etapa rápida) antes do push. Para pular uma vez: KIT_PULAR_CI_LOCAL=1 git push ...\n');
  const r = spawnSync(process.execPath, ['.agents/scripts/ci-local.mjs', 'rapida'], { stdio: 'inherit' });
  if (r.status !== 0) process.stderr.write('kit: push recusado — a etapa rápida do CI local falhou (detalhes acima).\n');
  return r.status === null ? 1 : r.status;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const hook = process.argv[2] || '';
  if (hook === 'reference-transaction') {
    const entrada = process.stdin.isTTY ? '' : fs.readFileSync(0, 'utf8');
    const git = (args) => {
      const r = spawnSync('git', args, { encoding: 'utf8' });
      return r.status === 0 ? r.stdout : 'erro';
    };
    process.exitCode = executarReferencias(process.argv[3] || '', entrada, process.env, git);
  } else {
    let codigo = executar(hook, process.env);
    if (codigo === 0 && hook === 'pre-push') {
      const entrada = process.stdin.isTTY ? '' : fs.readFileSync(0, 'utf8');
      if (deveRodarCiNoPush(entrada, process.env, fs.existsSync(path.join('.agents', 'scripts', 'ci-local.mjs')))) codigo = rodarCiRapida();
    }
    process.exitCode = codigo;
  }
}
