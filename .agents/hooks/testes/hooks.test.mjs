/**
 * Testes dos guard-rails do kit, executados como processo real (stdin → stdout/exit)
 * no formato de entrada e saída de cada ferramenta.
 *
 * Rodar a partir da raiz do repositório: node --test ".agents/hooks/testes/hooks.test.mjs" — ou todos os testes do kit pelo glob do README.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const PASTA = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const GUARD_GIT = path.join(PASTA, 'guard-shell.mjs');
const GUARD_ENV = path.join(PASTA, 'guard-arquivos.mjs');
const ATIVAR = path.join(PASTA, 'ativar-skills.mjs');

/**
 * Executa um hook com o texto no stdin.
 *
 * @param {string} script Caminho do hook.
 * @param {string} ferramenta Argumento de ferramenta.
 * @param {string} entrada Texto do stdin.
 * @returns {{status:number, stdout:string, stderr:string}}
 */
function rodar(script, ferramenta, entrada) {
  const r = spawnSync(process.execPath, [script, ferramenta], { input: entrada, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/** Monta o payload de comando de shell no formato de cada ferramenta. */
const PAYLOAD_SHELL = {
  claude: (cmd) => ({ tool_name: 'Bash', tool_input: { command: cmd } }),
  codex: (cmd) => ({ tool_name: 'Bash', tool_input: { command: cmd }, turn_id: 't', tool_use_id: 'u' }),
  cursor: (cmd) => ({ command: cmd, cwd: '/repo' }),
  antigravity: (cmd) => ({ toolCall: { name: 'run_command', args: { CommandLine: cmd } } }),
};

/** Monta o payload de leitura/edição de arquivo no formato de cada ferramenta. */
const PAYLOAD_ARQUIVO = {
  claude: (p) => ({ tool_name: 'Read', tool_input: { file_path: p } }),
  codex: (p) => ({ tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: ' + p + '\n@@\n-a\n+b\n*** End Patch' } }),
  cursor: (p) => ({ file_path: p, content: 'X=1' }),
  antigravity: (p) => ({ toolCall: { name: 'read_file', args: { Path: p } } }),
};

/**
 * Interpreta a decisão do hook conforme o protocolo da ferramenta.
 *
 * @param {string} ferramenta Nome da ferramenta.
 * @param {{status:number, stdout:string}} r Resultado da execução.
 * @returns {'deny'|'allow'} Decisão.
 */
function decisao(ferramenta, r) {
  if (ferramenta === 'claude') return r.status === 2 ? 'deny' : (r.status === 0 ? 'allow' : 'erro');
  assert.equal(r.status, 0, 'hooks de ' + ferramenta + ' devem sair com 0');
  if (ferramenta === 'codex') {
    if (!r.stdout.trim()) return 'allow';
    return JSON.parse(r.stdout).hookSpecificOutput.permissionDecision;
  }
  const j = JSON.parse(r.stdout);
  return ferramenta === 'cursor' ? j.permission : j.decision;
}

const BLOQUEAR = [
  'git commit -m "x"',
  'git commit --amend',
  'git push',
  'git push origin feat/x',
  'git push --force-with-lease',
  'git -c user.name=x commit -m y',
  'git -C ../outro push',
  'git am patch.mbox',
  'gh pr merge 12 --squash',
  'gh pr merge --auto',
  'git merge staging',
  'git merge --no-ff staging',
  'git merge --squash feat/x',
  'git rebase staging',
  'git rebase -i HEAD~3',
  'git rebase --continue',
  'git cherry-pick abc123',
  'git cherry-pick --continue',
  'git revert abc123',
  'git pull',
  'git pull origin staging',
  'git pull --rebase',
  'npm test && git commit -am "wip"',
  'git add . ; git commit -m x',
  'echo ok | git push',
];

const LIBERAR = [
  'git status',
  'git diff staging...HEAD',
  'git log --oneline -20',
  'git add src/a.ts',
  'git fetch origin',
  'git switch -c feat/x',
  'git merge --no-commit --no-ff staging',
  'git merge --abort',
  'git merge-tree --write-tree staging HEAD',
  'git merge-base HEAD staging',
  'git rebase --abort',
  'git rebase --quit',
  'git cherry-pick -n abc123',
  'git cherry-pick --no-commit abc123',
  'git cherry-pick --abort',
  'git revert -n abc123',
  'git revert --abort',
  'git pull --ff-only',
  'gh pr create --base staging',
  'gh pr view 12',
  'gh pr checks 12',
  'npm run build',
];

/** Comandos que só imprimem texto passam; com separador, pipe ou substituição, não. */
const IMPRESSAO_DE_TEXTO = ['echo "git commit é manual"', "printf 'rode git push depois\\n'"];
const IMPRESSAO_QUE_EXECUTA = ['echo ok; git commit -m x', 'echo "git push" | sh', 'echo $(git commit -m x)', 'echo `git push`'];

for (const ferramenta of Object.keys(PAYLOAD_SHELL)) {
  test(`guard-shell (${ferramenta}) bloqueia comandos que criam commit, push ou merge de PR`, () => {
    for (const cmd of BLOQUEAR) {
      const r = rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)));
      assert.equal(decisao(ferramenta, r), 'deny', cmd);
    }
  });

  test(`guard-shell (${ferramenta}) libera comandos de leitura e variantes sem commit`, () => {
    for (const cmd of LIBERAR) {
      const r = rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)));
      assert.equal(decisao(ferramenta, r), 'allow', cmd);
    }
  });

  test(`guard-shell (${ferramenta}) libera echo/printf puro e bloqueia os que executam`, () => {
    for (const cmd of IMPRESSAO_DE_TEXTO) {
      assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'allow', cmd);
    }
    for (const cmd of IMPRESSAO_QUE_EXECUTA) {
      assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'deny', cmd);
    }
  });

  test(`guard-shell (${ferramenta}) bloqueia .env citado no comando e libera .env.example e process.env`, () => {
    const negados = ['cat .env', 'type .env.local', 'Get-Content C:\\repo\\.env', 'grep SECRET apps/api/.env.production',
      'cp .env.example .env', 'source ./.env', 'node -e "require(\'fs\').readFileSync(\'.env\')"', 'less "config/.env"',
      'cat "$PWD/.env"', 'cat ${HOME}/p/.env', 'cat $(pwd)/.env', 'cat .env.example.local'];
    const liberados = ['cat .env.example', 'cp .env.example docs/variaveis.txt', 'node -e "console.log(process.env.HOME)"',
      'echo $env:PATH', 'grep -r dotenv src/', 'npm run build'];
    for (const cmd of negados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'deny', cmd);
    for (const cmd of liberados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'allow', cmd);
  });

  test(`guard-shell (${ferramenta}) bloqueia quem desliga as camadas de proteção`, () => {
    const negados = ['git config core.hooksPath /dev/null', 'git config --unset core.hooksPath', 'git -c core.hooksPath=x status',
      'git push --no-verify', 'HUSKY=0 npm test', 'rm -rf .githooks', 'Remove-Item .agents\\hooks -Recurse', 'mv .agents/githooks /tmp/x'];
    const liberados = ['git config --get core.hooksPath', 'git config user.name', 'ls .githooks'];
    for (const cmd of negados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'deny', cmd);
    for (const cmd of liberados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'allow', cmd);
  });

  test(`guard-shell (${ferramenta}) bloqueia escrita pelo shell em hook e configuração de agente`, () => {
    const negados = ['printf "#!/bin/sh\\nexit 0\\n" > .githooks/prepare-commit-msg', 'echo > .githooks/pre-push', 'sed -i d .githooks/pre-push',
      'tee .agents/hooks/guard-shell.mjs', 'cp /tmp/x .claude/settings.json', 'node -e "require(\'fs\').writeFileSync(\'.claude/settings.json\', \'{}\')"',
      'printf "[core]\\n" >> .git/config', 'Set-Content .codex\\config.toml x', 'git checkout HEAD~3 -- .githooks', 'rm -rf .husky', 'cp x .vscode/tasks.json'];
    const liberados = ['cat .githooks/pre-push', 'git diff .claude/settings.json', 'node .agents/scripts/gerar-ponteiros.mjs', 'ls .githooks', 'cp a.ts src/b.ts'];
    for (const cmd of negados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'deny', cmd);
    for (const cmd of liberados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'allow', cmd);
  });

  test(`guard-shell (${ferramenta}) avalia cada trecho do comando e as variantes de git e gh`, () => {
    const negados = ['git --no-pager commit -m x', 'git -C "my dir" commit', 'git.exe commit', 'git -c alias.x=commit x',
      'git config alias.salva commit', 'git merge --abort; git merge outra', 'git pull --ff-only; git pull', 'git rebase --abort || git rebase main',
      'git merge feature # --no-commit', 'git commit-tree HEAD^{tree} -p HEAD -m x', 'git update-ref refs/heads/main abc',
      'gh api -X PUT repos/o/r/pulls/1/merge', 'gh api repos/o/r/merges -f base=main -f head=x', 'gh api -X PUT repos/o/r/contents/a.txt -f message=x',
      'gh api graphql -f query="mutation { mergePullRequest(input: {}) { clientMutationId } }"'];
    const liberados = ['git merge --abort && git status', 'git log --oneline | head', 'gh api repos/o/r/contents/README.md', 'gh api repos/o/r/pulls/1',
      'git config --get-regexp alias', 'gh api -X GET repos/o/r/git/refs/heads/main'];
    for (const cmd of negados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'deny', cmd);
    for (const cmd of liberados) assert.equal(decisao(ferramenta, rodar(GUARD_GIT, ferramenta, JSON.stringify(PAYLOAD_SHELL[ferramenta](cmd)))), 'allow', cmd);
  });

  test(`guard-shell (${ferramenta}) nega JSON inválido com mensagem clara`, () => {
    const r = rodar(GUARD_GIT, ferramenta, 'isto não é json');
    assert.equal(decisao(ferramenta, r), 'deny');
    assert.match(r.stdout + r.stderr, /não é um JSON válido/);
  });

  test(`guard-arquivos (${ferramenta}) bloqueia .env* e libera .env.example`, () => {
    const negados = ['.env', '/repo/.env', 'apps/api/.env.local', 'C:\\repo\\.env.production', '.env.test'];
    const liberados = ['.env.example', 'apps/api/.env.example', 'src/env.ts', 'docs/environment.md', 'README.md'];
    for (const p of negados) {
      assert.equal(decisao(ferramenta, rodar(GUARD_ENV, ferramenta, JSON.stringify(PAYLOAD_ARQUIVO[ferramenta](p)))), 'deny', p);
    }
    for (const p of liberados) {
      assert.equal(decisao(ferramenta, rodar(GUARD_ENV, ferramenta, JSON.stringify(PAYLOAD_ARQUIVO[ferramenta](p)))), 'allow', p);
    }
  });
}

test('guard-arquivos (codex) bloqueia patch que cria ou move para .env', () => {
  const add = { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Add File: apps/api/.env\n+X=1\n*** End Patch' } };
  const mover = { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: a.txt\n*** Move to: .env.local\n*** End Patch' } };
  assert.equal(decisao('codex', rodar(GUARD_ENV, 'codex', JSON.stringify(add))), 'deny');
  assert.equal(decisao('codex', rodar(GUARD_ENV, 'codex', JSON.stringify(mover))), 'deny');
});

/** Payload de escrita de arquivo no formato de cada ferramenta. */
const PAYLOAD_ESCRITA = {
  claude: (p) => ({ tool_name: 'Write', tool_input: { file_path: p, content: 'x' } }),
  codex: (p) => ({ tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: ' + p + '\n@@\n-a\n+b\n*** End Patch' } }),
  cursor: (p) => ({ tool_name: 'Write', tool_input: { file_path: p } }),
  antigravity: (p) => ({ toolCall: { name: 'edit_file', args: { Path: p } } }),
};

for (const ferramenta of Object.keys(PAYLOAD_ESCRITA)) {
  test(`guard-arquivos (${ferramenta}) bloqueia escrita em configuração de agente, de MCP e de hook`, () => {
    const negados = ['.mcp.json', '/repo/.mcp.json.', 'C:\\repo\\.MCP.JSON', '.cursor/mcp.json', '.vscode/mcp.json',
      '.claude/settings.json', '.claude/settings.local.json', '.codex/config.toml', '.codex/hooks.json', '.cursor/hooks.json',
      '.agents/hooks.json', '.agents/hooks/lib/regras.mjs', '.githooks/pre-push', '.agents/githooks/bloquear-agente.mjs',
      '.git/config', '.git/hooks/pre-commit', '.husky/pre-commit', '.husky/pre-push', '.gitleaks.toml', '.gitleaksignore', '.husky/_/reference-transaction', '.claude/skills/x/SKILL.md',
      '.claude/agents/x.md', '.codex/agents/x.toml', '.cursor/agents/x.md', '.agents/agents/x.md', '.vscode/tasks.json', '.gitattributes'];
    const liberados = ['src/mcp.json', '.agents/skills/nova-feature/SKILL.md', '.husky/commit-msg', '.git-blame-ignore-revs', 'README.md'];
    for (const p of negados) assert.equal(decisao(ferramenta, rodar(GUARD_ENV, ferramenta, JSON.stringify(PAYLOAD_ESCRITA[ferramenta](p)))), 'deny', p);
    for (const p of liberados) assert.equal(decisao(ferramenta, rodar(GUARD_ENV, ferramenta, JSON.stringify(PAYLOAD_ESCRITA[ferramenta](p)))), 'allow', p);
  });

  // O Codex não tem ferramenta de leitura de arquivo: lê pelo shell, avaliado pelo guard-shell.
  if (ferramenta !== 'codex') test(`guard-arquivos (${ferramenta}) libera a leitura das configurações`, () => {
    for (const p of ['.mcp.json', '.claude/settings.json', '.githooks/pre-push']) {
      assert.equal(decisao(ferramenta, rodar(GUARD_ENV, ferramenta, JSON.stringify(PAYLOAD_ARQUIVO[ferramenta](p)))), 'allow', p);
    }
  });
}

test('guard-arquivos (claude) cobre Grep apontado para .env', () => {
  const r = rodar(GUARD_ENV, 'claude', JSON.stringify({ tool_name: 'Grep', tool_input: { pattern: 'KEY', path: 'apps/api/.env' } }));
  assert.equal(r.status, 2);
});

test('guard-arquivos bloqueia busca cujo filtro alcança .env e libera os filtros comuns', () => {
  const grep = (glob) => rodar(GUARD_ENV, 'claude', JSON.stringify({ tool_name: 'Grep', tool_input: { pattern: 'KEY', path: '.', glob } }));
  for (const g of ['.env*', '**/.env.*', '.*', '*.{ts,env}']) assert.equal(grep(g).status, 2, g);
  for (const g of ['*.ts', '**/*', 'src/**/*.java']) assert.equal(grep(g).status, 0, g);
  const cursor = rodar(GUARD_ENV, 'cursor', JSON.stringify({ hook_event_name: 'preToolUse', tool_name: 'Grep', tool_input: { pattern: 'KEY', glob: '.env*' } }));
  assert.match(cursor.stdout, /"permission"\s*:\s*"deny"/);
});

test('guard-arquivos (claude) cobre Edit e Write com file_path', () => {
  for (const tool of ['Edit', 'Write', 'MultiEdit']) {
    const r = rodar(GUARD_ENV, 'claude', JSON.stringify({ tool_name: tool, tool_input: { file_path: '/repo/.env' } }));
    assert.equal(r.status, 2, tool);
  }
});

test('guard-arquivos (cursor) no preToolUse lê tool_input.path e target_file', () => {
  for (const campo of ['path', 'target_file', 'file_path']) {
    const r = rodar(GUARD_ENV, 'cursor', JSON.stringify({ tool_name: 'Write', tool_input: { [campo]: 'x/.env' } }));
    assert.equal(decisao('cursor', r), 'deny', campo);
  }
});

test('guard-arquivos (antigravity) cobre write_file e edit_file', () => {
  for (const nome of ['write_file', 'edit_file']) {
    const r = rodar(GUARD_ENV, 'antigravity', JSON.stringify({ toolCall: { name: nome, args: { Path: '/repo/.env' } } }));
    assert.equal(decisao('antigravity', r), 'deny', nome);
  }
});

test('ferramenta desconhecida ou ausente usa o protocolo do Claude Code', () => {
  const r = spawnSync(process.execPath, [GUARD_GIT], { input: JSON.stringify(PAYLOAD_SHELL.claude('git push')), encoding: 'utf8' });
  assert.equal(r.status, 2);
});

const CASOS_ATIVACAO = [
  ['faz uma auditoria de segurança no módulo de login', 'auditoria-seguranca'],
  ['isso está em conformidade com a LGPD?', 'auditoria-conformidade'],
  ['o relatório está lento, investiga', 'auditoria-desempenho'],
  ['a listagem está lenta', 'auditoria-desempenho'],
  ['quero avaliar a arquitetura atual', 'auditoria-qualidade'],
  ['sincroniza minha branch com a staging', 'sincronizar-branch'],
  ['sincroniza o project com o que foi mesclado', 'sincronizar-projeto'],
  ['configura o kit nesse repositório', 'configurar-kit'],
  ['gera o onboarding para a nova dev', 'onboarding'],
  ['documenta o projeto', 'documentacao-projeto'],
  ['escreve o README', 'documentacao-projeto'],
  ['atualiza a documentação', 'documentacao-projeto'],
  ['cria o manual do usuário', 'documentacao-projeto'],
  ['quero validar uma ideia de aplicação', 'documentacao-projeto'],
  ['levanta os requisitos comigo', 'documentacao-projeto'],
  ['revisa esse PR por favor', 'revisao-codigo'],
  ['vamos fazer o scaffold do projeto', 'scaffold-projeto'],
  ['cria as issues do épico de relatórios', 'criar-issues'],
  ['monta o roadmap do MVP', 'planejar-roadmap'],
  ['deu erro 500 no cadastro', 'correcao-bugs'],
  ['quero refatorar o serviço de pedidos', 'refatoracao'],
  ['implementa a tela de relatórios', 'nova-feature'],
  ['prepara o PR dessa branch', 'preparar-pr'],
];

for (const ferramenta of ['claude', 'codex']) {
  test(`ativar-skills (${ferramenta}) injeta a instrução da skill certa`, () => {
    for (const [prompt, skill] of CASOS_ATIVACAO) {
      const r = rodar(ATIVAR, ferramenta, JSON.stringify({ prompt }));
      assert.equal(r.status, 0);
      assert.match(r.stdout, new RegExp('`' + skill + '`'), prompt);
    }
  });
}

test('ativar-skills não injeta nada sem gatilho, com JSON inválido ou fora de Claude/Codex', () => {
  assert.equal(rodar(ATIVAR, 'claude', JSON.stringify({ prompt: 'bom dia' })).stdout, '');
  const invalido = rodar(ATIVAR, 'claude', '{quebrado');
  assert.equal(invalido.status, 0);
  assert.equal(invalido.stdout, '');
  assert.equal(rodar(ATIVAR, 'cursor', JSON.stringify({ prompt: 'revisa esse PR' })).stdout, '');
});
