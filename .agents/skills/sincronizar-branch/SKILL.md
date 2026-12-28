---
name: sincronizar-branch
description: "Traz a branch base (staging, main ou a do épico) para a branch atual, prevendo conflitos antes de tocar em qualquer arquivo e resolvendo-os com aprovação do usuário. Use SEMPRE que o usuário pedir \"sincroniza minha branch\", \"puxa a staging\", \"traz a staging\", \"atualiza minha branch\", \"resolve os conflitos\", \"deu conflito de merge\" ou antes de abrir um PR com a branch atrás da base. Nunca commita, nunca faz push e nunca rebaseia — deixa o commit de merge para o usuário."
metadata:
  kit-tipo: "skill"
  claude-model: "opus"
  claude-effort: "high"
---

# Skill: Sincronizar Branch

Traz a base para a branch atual com o mínimo de surpresa: prevê o conflito antes de acontecer, sincroniza sem commitar, resolve o trivial e escala o semântico.

> **O risco que esta skill existe para evitar:** resolver conflito aceitando um lado inteiro e, com isso, descartar em silêncio o trabalho de outra pessoa. O build passa, os testes podem passar, e ninguém percebe até o bug aparecer. Toda regra abaixo decorre disso.

## Contexto obrigatório

`.agents/context/08-convencoes-git.md`: seções "Modelo de branches" e "Sincronização e conflitos" (merge vs rebase, migrações, arquivos de contenção). Se o conflito envolver código de domínio, consulte também as RNs do `02`: resolver um conflito semântico pode violar uma regra de negócio que nenhum dos dois lados violava sozinho.

## 1. Pré-condições

1. `git status --porcelain`: working tree limpa. Se houver alterações não commitadas, pare: o usuário precisa commitá-las (ou guardá-las com `git stash`) antes. Sincronizar por cima de trabalho não commitado mistura as duas coisas e torna o conflito irrecuperável.
2. Branch atual **não é `main` nem `staging`**; essas recebem mudanças só por PR.
3. Se houver merge ou rebase em andamento (`git status` indica), pare e pergunte: continuar a resolução existente ou abortar (`git merge --abort` / `git rebase --abort`).

## 2. Identificar a base

Pelo tipo da branch (`08`):
- **Branch de trabalho** (`feat/`, `fix/`, `refactor/`, `perf/`, `chore/`, `docs/`) → `staging`.
- **Sub-branch de épico** → a branch do épico. Leia a linha `**Base:**` no corpo da sub-issue (`gh issue view {N} --json body`); sem ela, pergunte.
- **`epic/*`** → `staging`.
- **`hotfix/*`** → `main`.

Na dúvida, **pergunte**; sincronizar com a base errada traz trabalho que não deveria estar na branch.

## 3. Prever (sem tocar em nada)

```bash
git fetch origin
git rev-list --left-right --count origin/<base>...HEAD      # atrás / à frente
git merge-tree --write-tree origin/<base> HEAD              # exit 0 = limpo; exit 1 = conflito
```

Se o `merge-tree` indicar conflito, levante o contexto de cada arquivo conflitante: quem mudou do outro lado e por quê:

```bash
git log origin/<base> --not HEAD --format='%h %an %s' -- <arquivo>
```

Verifique também os casos especiais que chegaram da base:
- **Migrações:** `git diff --name-only HEAD...origin/<base> -- <diretório de migrações>`.
- **Lockfile** e schema do banco.

**Apresente o diagnóstico antes de agir:** quantos commits atrás, quais arquivos conflitariam, quem alterou cada um do outro lado, e se há migração nova. Se estiver limpo, diga isso e siga. Se houver conflito, pergunte se o usuário quer prosseguir.

Git anterior a 2.38 não tem `merge-tree --write-tree`: avise e prossiga direto para a sincronização, sabendo que o `--abort` é a saída.

## 4. Sincronizar

```bash
git merge --no-commit --no-ff origin/<base>
```

`--no-commit` é obrigatório: traz as mudanças e deixa o commit de merge para o usuário (o hook bloqueia qualquer outra forma de merge). **Nunca use rebase**; em branch compartilhada ele quebra a cópia dos outros, e em branch pessoal é decisão manual do usuário.

**Saída sempre disponível:** `git merge --abort` devolve a branch exatamente ao estado anterior. Ofereça-a sempre que a resolução ficar arriscada.

## 5. Resolver

Liste os arquivos em conflito (`git diff --name-only --diff-filter=U`) e classifique cada um antes de resolver:

**Trivial. Resolva e mostre o resultado:**
- Os dois lados acrescentaram itens distintos (imports, entradas de lista, linhas de registro de rotas/módulos, chaves de i18n) sem alterar os mesmos itens → mantenha ambos, na ordem que o arquivo já usa.
- Um lado só reformatou e o outro alterou conteúdo → mantenha o conteúdo com a formatação vigente (o formatter decide o resto).

**Especial. Regra fixa:**
- **Lockfile:** nunca resolva à mão. `git checkout --theirs <lockfile>` e peça ao usuário para regenerar com o gerenciador de pacotes após o merge.
- **Migração:** se chegou migração nova da base e a branch tem migração própria ainda não mergeada, **não combine as duas**. Oriente o usuário a descartar a migração da branch e regerá-la sobre o schema atual (`08`). Nunca edite migração que já está na base.
- **Log de implementações:** não deve conflitar (um arquivo por branch). Se conflitar, alguém escreveu no arquivo errado; mantenha as entradas da base e mova as da branch para o arquivo dela.

**Semântico. Escale, não decida:**
Os dois lados alteraram a mesma lógica. Para cada um, mostre:
1. O trecho de cada lado e a intenção de cada um (mensagem do commit, issue referenciada).
2. O que se perde se cada lado prevalecer.
3. Uma proposta de combinação que preserve as duas intenções, ou, se forem incompatíveis, diga isso: incompatibilidade é decisão de produto, não sua.
4. Espere a aprovação deste conflito antes de aplicar. Não agrupe conflitos semânticos numa única aprovação.

**Nunca**, sem aprovação explícita: `git checkout --ours`/`--theirs` em código, apagar um dos lados inteiro, ou "resolver" removendo os marcadores sem integrar o conteúdo.

## 6. Verificar

Após resolver tudo (`git add <arquivos>`):
1. `git diff --name-only --diff-filter=U` vazio e nenhum `<<<<<<<` restante (`git grep -n '^<<<<<<<'`).
2. **Testes ligados à mudança** (`08`, seção "Verificação durante o trabalho"): os que cobrem os arquivos com conflito e os que os dois lados alteraram. Conflito semântico mal resolvido costuma passar no merge textual e quebrar aqui: cada lado funcionava sozinho, os dois juntos não. **Não rode o CI local**: a verificação completa acontece na `preparar-pr` ou no CI do GitHub; diga isso na entrega.
3. Se falhar, mostre o erro e trate como parte da resolução; não entregue merge com teste quebrado.

## 7. Entregar

Resumo da sincronização:

| Arquivo | Classe | Decisão | Aprovado por |
|---|---|---|---|

Seguido de:
- O que ficou pendente para o usuário (regenerar lockfile, regerar migração).
- **Pendências fora do escopo** que a sincronização revelou (por exemplo, a base trouxe um teste quebrado de outra área): siga o protocolo do `08`. Corrija só o que for pequeno, na área da branch e testável, em commit próprio; o resto vira sugestão de issue.
- **O próximo passo é dele:** revisar `git diff --cached` e concluir com o commit; texto sugerido: `chore: sincroniza com <base>`.
- Se o `rerere` não estiver ativo (`git config rerere.enabled`), sugira ativá-lo **uma vez**: `git config rerere.enabled true`.

**Não commite, não faça push.** O hook bloqueia, mas a regra vale antes dele.

## Ao concluir

Sincronização não gera entrada no log de implementações, porque não é trabalho novo.
