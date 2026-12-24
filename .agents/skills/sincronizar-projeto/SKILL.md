---
name: sincronizar-projeto
description: "Reconcilia o GitHub Project com o estado real do repositório: issues fechadas fora de Done, PR aberto com a issue fora de In Review, issue ou PR fora do Project, campos Priority/Size/Type divergentes do corpo e das labels, e itens promovidos à main que ainda estão em In Review. Propõe as correções e aplica só depois da aprovação. Use SEMPRE que o usuário pedir \"sincroniza o project\", \"atualiza o board\", \"o project está desatualizado\", \"arruma os status\" ou depois de mesclar a promoção staging → main."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "medium"
---

# Skill: Sincronizar o GitHub Project

O Project é **espelho** do repositório (`08`, seção "GitHub Project"): o roadmap e o corpo das issues são a fonte de verdade, e o fluxo de status é aplicado pelas outras skills. Esta skill encontra o que escapou — trabalho feito fora do kit, issue criada à mão, promoção mesclada — e propõe o acerto.

## Pré-condições

1. `gh auth status` — se não autenticado, pare e informe (`gh auth login`).
2. `node .agents/scripts/projeto.mjs verificar` — se falhar, pare e sugira a skill `configurar-kit`.
3. `git fetch origin` — para saber o que já está na `main`.

## 1. Levantar o estado (só leitura)

Grave as três listas na pasta temporária do sistema, fora do repositório (`<temporário>`: `$TMPDIR` ou `/tmp` no Linux e no macOS, `$env:TEMP` no Windows):

```bash
node .agents/scripts/projeto.mjs listar > <temporário>/projeto-itens.json
gh issue list --state all --limit 500 --json number,title,state,stateReason,labels,body,milestone > <temporário>/issues.json
gh pr list --state all --limit 300 --json number,title,state,mergedAt,mergeCommit,baseRefName,headRefName,closingIssuesReferences > <temporário>/prs.json
```

Para saber se um PR mesclado na `staging` já chegou à `main`: `git merge-base --is-ancestor {mergeCommit} origin/main` (sai com 0 se chegou).

## 2. Encontrar as divergências

| Situação | Correção proposta |
|---|---|
| Issue aberta que não está no Project | Adicionar — Backlog, ou o status do fluxo se já houver branch ou PR |
| PR (aberto ou mesclado) que não está no Project | Adicionar, herdando Type/Priority/Size da issue — In Review se aberto, Done se mesclado |
| Issue **fechada como concluída** fora de Done | Done |
| Issue **fechada como "not planned"** | Perguntar: Done ou retirar do Project |
| PR mesclado fora de Done | Done |
| PR aberto e a issue individual ou o épico dele fora de In Review | In Review |
| Issue individual ou épico em In Review cujo PR mesclado **já está na `main`** | Done |
| Branch `{tipo}/{N}-...` com commits além da base e a issue em Backlog/Ready | In Progress |
| Priority, Size ou Type diferente da linha `**Priority:** · **Size:**` do corpo ou da label `tipo:` | Alinhar ao corpo — **pergunte** se a mudança no board foi proposital (aí o corpo é que deve mudar) |
| Milestone com todas as issues fechadas e a última fase da entrega concluída no roadmap | Propor fechar a milestone (regra da `planejar-roadmap`) |

Sub-issue **aberta** em Done é o estado normal (concluída na implementação, aguardando a `main` para fechar): não é divergência.

## 3. Propor (checkpoint obrigatório)

Apresente uma tabela — item, situação encontrada, status/campo atual, correção proposta — agrupada por tipo de correção, e **pergunte** se pode aplicar (total ou parcial). Nada muda antes do "ok".

## 4. Aplicar

Para cada correção aprovada:

```bash
node .agents/scripts/projeto.mjs status {N} "{Status}"
node .agents/scripts/projeto.mjs item {N} --prioridade {P} --tamanho {S} --tipo {tipo}   # campos
node .agents/scripts/projeto.mjs item {P} --status Done --da-issue {N}                     # PR ausente
```

Milestone: `gh api -X PATCH repos/{owner}/{repo}/milestones/{n} -f state=closed`, só se aprovado.

## Ao concluir

Liste o que mudou e o que ficou de fora (e por quê). Não há entrada de log nem commit — a skill só altera o Project e as milestones no GitHub, nada no repositório.
