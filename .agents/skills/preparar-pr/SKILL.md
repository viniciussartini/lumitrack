---
name: preparar-pr
description: "Mapeia todas as alterações feitas em uma branch, em repositório privado roda a etapa completa do CI local (bloqueante: só segue com tudo passando ou com autorização explícita do usuário), monta a descrição do Pull Request nas convenções do kit e CRIA o PR no GitHub via gh pr create — ou ATUALIZA o que já existe, antes do merge. Use SEMPRE que o usuário pedir \"preparar o PR\", \"cria o PR\", \"abre o pull request\", \"atualiza o PR\", \"texto do pull request\", \"descrição do PR\", \"resumir a branch\" ou \"o que mudou nesta branch\". Exige a branch já publicada no remoto (o push continua manual). NÃO faz push nem merge — ambos bloqueados por hook."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "medium"
---

# Skill: Preparar e Criar Pull Request

Resume o trabalho de uma branch, monta a descrição no padrão do kit e cria o PR.

## Contexto obrigatório (leia ANTES de montar qualquer texto)

1. **`.github/PULL_REQUEST_TEMPLATE.md`**: a estrutura do corpo do PR. Preencha as seções deste arquivo; não invente seções nem omita as existentes. Se o arquivo não existir, avise e use a estrutura mínima: Resumo · Mudanças · Como testar · Issues relacionadas · Checklist.
2. **`.agents/context/08-convencoes-git.md`**: convenções de título (Conventional Commits derivado do prefixo da branch), base, `Closes #N`, labels, seção "Fora do escopo" e a seção "GitHub Project".
3. **Branch `epic/`:** `.agents/docs/roadmap.md`, porque o PR do épico leva a atualização do roadmap.

> **Por que ler o template explicitamente:** `gh pr create --body-file` ignora o `PULL_REQUEST_TEMPLATE.md` do repositório. Sem esta leitura, o PR sai sem os itens de LGPD, ADR e log do checklist.

## Pré-condições (verifique antes de montar o texto)

1. `gh auth status`: se não autenticado, pare e informe (o usuário roda `gh auth login`).
2. `git rev-parse --abbrev-ref HEAD`: a branch atual **não pode ser `main`**. Se for, pare: não há PR a criar.
3. **Branch publicada?** `git rev-parse --abbrev-ref --symbolic-full-name @{u}`. Se não houver upstream, ou se `git status -sb` indicar commits locais à frente, **pare e peça o push ao usuário**, entregando o comando:
   ```
   git push -u origin <branch>
   ```
   *Push é manual por política do kit (bloqueado por hook). Sem isso o `gh pr create` falha ou abre prompt interativo.*
4. **Branch atrás da base?** Depois de identificar a base (ver "Montar a descrição", passo 1):
   ```bash
   git fetch origin
   git rev-list --left-right --count origin/<base>...HEAD   # atrás / à frente
   git merge-tree --write-tree origin/<base> HEAD           # exit 1 = conflito previsto
   ```
   - **Conflito previsto** → **pare**. O PR abriria em conflito e o CI rodaria sobre um código que não é o que vai ser mergeado. Recomende a skill `sincronizar-branch` e só prossiga depois.
   - **Atrás, sem conflito** → prossiga, mas registre no PR que a branch está N commits atrás de `<base>` e sugira sincronizar antes do merge (o CI testou o código sem as mudanças mais recentes da base).
   - **Em dia** → siga.
5. **PR já existe?** `gh pr view --json number,url,state 2>/dev/null`. Se já houver PR aberto para esta branch, **não crie outro**: informe o link e siga por "Atualizar um PR aberto", no fim desta skill.
6. **Documentação em dia?** Antes do CI local, que é demorado, rode `node .agents/scripts/ci-local.mjs documentacao` (leva segundos):
   - **Erro** (link quebrado, comando inexistente, marcador aberto) → **pare** e mostre: ele também bloquearia a etapa completa.
   - **Aviso de fontes que mudaram** → liste os documentos envelhecidos por esta branch. Olhe também o diff: rota, tabela, variável de ambiente, comando ou tela alterados sem mudança em `docs/` ou no `README.md`, quando esses documentos existem.
   - Havendo o que atualizar, **pergunte** se o usuário quer fazer isso agora, pela skill `documentacao-projeto`, ou seguir. Não bloqueia: se ele seguir, registre no PR, na seção "Fora do escopo", quais documentos ficaram para depois.

## Verificação local (bloqueante em repositório privado)

Este é o único momento em que o CI local roda, e só em repositório privado, em que o GitHub Actions consome a cota da conta. Em público, o script percebe e se dispensa: o CI do GitHub é gratuito e verifica tudo. Quem decide é o script, pelo campo `visibilidade` do `ci-local.json` ou consultando o GitHub; não consulte você.

Rode depois das pré-condições; a branch já está publicada e sem commit local à frente, então o que é verificado é exatamente o que vai para o PR.

1. **Árvore limpa:** `git status --porcelain` precisa sair vazio. Com alteração não commitada, **pare**: a evidência não corresponderia ao PR. Peça ao usuário que commite (e faça push) ou descarte, e recomece.
2. Rode a etapa completa, gravando a evidência num arquivo temporário do sistema, fora do repositório:
   ```bash
   node .agents/scripts/ci-local.mjs completa --para-pr --relatorio <temporário>/ci-local.md
   ```
   Pode levar de 20 a 30 minutos: avise o usuário, rode uma vez e espere terminar (em segundo plano, se a ferramenta tiver limite de tempo por comando).
   **"CI local dispensado"** na saída → repositório público: siga direto para a descrição; o texto gravado vai para a seção "Verificação local".
3. **Tudo passou** → siga. Itens **não configurados** não bloqueiam, mas vão para o PR como estão no relatório e entram na saída final como lacuna do `ci-local.json` (skill `configurar-kit`).
4. **Alguma falha** → **pare** e mostre ao usuário as falhas (categoria, módulo e o trecho relevante da saída). Ofereça duas saídas e **espere a escolha**:
   - **Corrigir antes** (recomendado): a correção é trabalho na branch; siga a skill do tipo da branch, gere o texto de commit, e o usuário commita e faz push; depois rode esta skill de novo.
   - **Abrir mesmo assim:** só com autorização explícita do usuário nesta conversa, com o motivo dele. Silêncio, "tanto faz" ou pedido genérico de "cria o PR" não são autorização. Registre no PR, logo abaixo do relatório: `**Aberto com falha no CI local**, autorizado pelo usuário em AAAA-MM-DD: <motivo, nas palavras dele>.`
5. **Sem `ci-local.json`** → o script roda só as verificações do kit. Siga, mas registre no PR que os comandos do perfil não foram executados localmente e recomende a skill `configurar-kit`.

O relatório vai inteiro para a seção "Verificação local" do PR. Não o resuma nem reescreva: o revisor confere o commit e o resultado dele.

## Montar a descrição

1. Identifique a branch base pelo tipo da branch atual (`08`):
   - **Branch de trabalho** (`feat/`, `fix/`, `refactor/`, `perf/`, `chore/`, `docs/`, `epic/`) → base `staging`.
   - **`hotfix/*`** → base `main`. Inclua no corpo do PR o lembrete de back-merge para `staging` após o merge; sem isso a próxima promoção reverte a correção.
   - **Branch atual é `staging`** → é o PR de promoção para `main`. O corpo lista o que está sendo promovido, isto é, as entradas de log adicionadas desde a última promoção (`git diff --name-only --diff-filter=A origin/main...origin/staging -- .agents/log/entries/`), agrupadas por tipo, e confirma que os checks estão verdes; não repita a revisão linha a linha, que já aconteceu nos PRs de trabalho.
   - **Sub-branch de épico** → base é a branch do épico. Leia a linha `**Base:**` no corpo da sub-issue (`gh issue view {N} --json body`); sem ela, pergunte.
   Se ainda ficar ambíguo, **pergunte**; base errada é o erro mais caro aqui, porque só aparece no merge.
2. Levante as mudanças:
   - `git log <base>..HEAD --oneline`: commits
   - `git diff --stat <base>..HEAD`: arquivos tocados
3. Leia o arquivo de log desta branch em `.agents/log/entries/` (`*-$(git rev-parse --abbrev-ref HEAD | tr '/' '-').md`), inclusive o campo Pendências de cada entrada.
   - **Branch `epic/`:** confira se o `roadmap.md` já marca os itens do épico como entregues, aguardando a `main`. Se não, atualize o arquivo, gere o texto de commit (`docs(roadmap): registra a entrega do épico #N`) e **pare**: o usuário commita e faz push, e só então o PR é criado, para o roadmap chegar à `main` junto com o código.
4. **Preencha o template** (`.github/PULL_REQUEST_TEMPLATE.md`), seção por seção, removendo os comentários `<!-- -->` de instrução:
   - **Resumo:** o que a branch entrega e por quê (não a lista de commits).
   - **Mudanças:** agrupadas por tipo (feat / fix / refactor / perf / chore / docs), destacando impacto em segurança e breaking changes.
   - **Fora do escopo:** o que foi corrigido além da issue (commit e motivo) e as issues sugeridas para o resto, a partir do campo Pendências do log. Sem nada, escreva "Nenhum".
   - **Como testar:** passos e comandos reais do projeto.
   - **Verificação local:** o relatório do CI local, sem edição, e a linha de autorização quando houver falha autorizada.
   - **Issues relacionadas:** `Closes #N` conforme a regra abaixo.
   - **Checklist:** marque `[x]` apenas o que você verificou de fato (ex.: entrada de log registrada, ADR criado; dá para conferir nos arquivos; comandos de verificação, quando a etapa completa passou sem nenhuma categoria não configurada). Deixe `[ ]` o que depende de execução ou julgamento do usuário (verificação que falhou ou não foi configurada, cobertura de controles de segurança, base legal de dados pessoais). **Nunca marque item não verificado**; checklist falso é pior que checklist vazio.
5. **Título:** siga Conventional Commits, derivado do prefixo da branch (`feat/` → `feat: ...`), conforme o `08`.
6. **Referências de issue:**
   - Branch `epic/{N}-...` → `Closes #N` (o épico). As sub-issues têm `Closes #M` nos commits que as concluíram; elas e o épico fecham quando chegarem à `main` (o GitHub só fecha pela branch default).
   - Branch `{tipo}/{N}-...` → `Closes #N`.
   - Se a branch não citar issue, procure referências no log da branch e nos commits.

## Criar o PR

Escreva o corpo num arquivo temporário do sistema, fora do repositório (evita problemas de escape e quebras de linha; `/tmp` não existe no Windows fora do Git Bash) e crie:

```bash
gh pr create --base <base> --title "<titulo>" --body-file <temporário>/pr-body.md
```

- **Sempre pronto para revisão**: não use `--draft`.
- Adicione labels seguindo a taxonomia do `08` (ex.: `--label "tipo: feature"`).
- **[EQUIPE]** (modo em `01-descricao.md`): sugira revisores a partir do `CODEOWNERS` dos caminhos tocados (`--reviewer <login>`). Em modo solo, não adicione revisor; sugira rodar o agente `revisao-codigo` antes do merge.
- **Antes de criar, confira:** o corpo tem todas as seções do template? A "Verificação local" traz o relatório do commit atual (`git rev-parse --short=12 HEAD`)? O checklist preservou todos os itens originais (marcados ou não)? O título segue Conventional Commits?
- Se o `gh pr create` falhar, **não tente contornar com push**: reporte o erro e o comando manual equivalente.

## Atualizar o Project

Com o PR criado, rode `node .agents/scripts/projeto.mjs pr {número-do-PR}`. O PR entra no Project em In Review, herdando Type, Priority e Size da issue, e a issue individual (ou o épico) também vai para In Review. Sub-issue já concluída fica em Done. Sem Project configurado, o script avisa e nada muda.

**PR de promoção (`staging` → `main`):** além do passo acima, lembre o usuário de que, depois do merge, as issues e os épicos promovidos vão para Done, pelo workflow nativo, quando o GitHub os fechar pelo `Closes`, ou pela skill `sincronizar-projeto`, que encontra o que ficou para trás.

## Saída

O link do PR criado + o resumo do que entrou nele (commits agrupados, issues referenciadas) + o resultado do CI local (passou, falhou com autorização, ou dispensado por ser público) e as categorias não configuradas. Lembre que o CI do GitHub roda em seguida (`gh pr checks <número>`): completo em repositório público e em PR para `main`; em PR para `staging` de repositório privado, só o que não roda na máquina; o check `CI` verde ali não substitui o relatório local.

Em repositório privado, avise também: se vier correção depois da revisão, não é preciso rodar o CI a cada push. Quando não houver mais nada a corrigir, o usuário pede *"atualiza o PR"*, uma vez, antes do merge. Se algo impediu a criação (branch não publicada, PR já existente), diga exatamente qual foi o bloqueio e o próximo passo.

## Atualizar um PR aberto (antes do merge)

Correções enviadas depois da abertura deixam o relatório do CI local apontando para um commit antigo. Esta etapa o renova **uma vez**, quando o usuário disser que não há mais correção a fazer, e nunca a cada push.

1. **Precisa?** Em repositório privado, compare o commit citado na seção "Verificação local" com `gh pr view --json headRefOid`. Iguais → diga que o PR já está em dia e pare.
2. Confira as pré-condições 1 a 4 e 6 (branch publicada, sem conflito previsto) e a árvore limpa. O `HEAD` local tem de ser o `headRefOid` do PR; se não for, peça o push.
3. Rode a "Verificação local" acima. Com falha, **pare** e mostre: as mesmas duas saídas valem aqui, inclusive a autorização explícita.
4. Leia o corpo atual (`gh pr view --json body`), troque **só** a seção "Verificação local" pelo relatório novo e, se as correções mudaram o que o PR entrega, ajuste "Mudanças" e "Fora do escopo". Preserve o resto, inclusive os itens que o usuário marcou no checklist.
5. Grave com `gh pr edit <número> --body-file <temporário>/pr-body.md` e informe: commit verificado, resultado e o que mudou no corpo. O merge continua sendo do usuário.

Em repositório público não há relatório a renovar: aponte para `gh pr checks <número>`.

## Ao concluir

Não há entrada de log a registrar, porque o PR é publicação, não implementação.

> **Limites mantidos:** `git commit`, `git push` e `gh pr merge` continuam bloqueados por hook. Você publica a branch e faz o merge; a skill cuida do trecho entre os dois.
