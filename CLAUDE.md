# LumiTrack — Claude Code

> Carregado automaticamente em toda sessão do Claude Code. As regras do projeto vêm do `AGENTS.md` (importado abaixo), compartilhado com Codex, Cursor e Antigravity. Aqui fica só o que é específico do Claude Code.

@AGENTS.md

## Específico do Claude Code

- **Plan mode** é o modo de apresentar o plano das mudanças cross-cutting e aguardar aprovação.
- **Skills:** cada `.claude/skills/<nome>/SKILL.md` é um ponteiro gerado — registra nome, descrição, `model` e `effort` e manda seguir `.agents/skills/<nome>/SKILL.md`. Leia a fonte e siga-a por inteiro.
- **Subagentes:** `.claude/agents/<nome>.md` (gerados) restringem as ferramentas — auditorias só com Read/Grep/Glob; `revisao-codigo` com Bash para ler o diff e comentar no PR.
- **Hooks:** `.claude/settings.json` chama `node .agents/hooks/<hook>.mjs claude` — `PreToolUse` para shell (`Bash`, `PowerShell`) e arquivos (`Read`, `Grep`, `Edit`, `Write`…), `UserPromptSubmit` para a ativação de skills — e define `KIT_AGENTE=claude`, que os hooks de git usam junto com o `CLAUDECODE=1` da própria ferramenta.
- **Comandos com `!` no prompt** rodam no shell do Claude Code, com essas variáveis: commit e push feitos assim são recusados pelos hooks de git. Commite no seu terminal.

## Modelo e effort

Cada skill e subagente fixa `model` e `effort` (vindos de `metadata.claude-model` e `metadata.claude-effort` da skill canônica), sobrescrevendo o nível da sessão. Auditorias rodam em **opus/high** (nenhum detalhe pode escapar); `scaffold-projeto` e `planejar-roadmap` em **opus/xhigh** (decisões caras de reverter); implementação (`nova-feature`, `refatoracao`, `correcao-bugs`) em **sonnet/high**; `documentacao-projeto` em sonnet/high; `criar-issues`, `sincronizar-projeto` e `configurar-kit` em sonnet/medium e `preparar-pr` em sonnet/medium; `onboarding` em opus/xhigh; `revisao-codigo` e `sincronizar-branch` em opus/high (resolver conflito errado descarta trabalho alheio em silêncio). Tabela completa no `README-DO-KIT.md`.
