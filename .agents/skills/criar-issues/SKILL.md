---
name: criar-issues
description: "Cria issues no GitHub via gh CLI a partir de um relatório de auditoria em .agents/docs/, do roadmap de implementação (.agents/docs/roadmap.md — fase atual) ou de forma avulsa (bug, feature ou melhoria discutida na conversa). Decide entre issue épica com sub-issues vinculadas ou issues individuais, e cria a branch de implementação a partir de staging (main e staging são protegidas). Use SEMPRE que o usuário pedir \"cria as issues\", \"abre as issues do relatório/da auditoria/do roadmap/da fase\", \"transforma os achados em issues\", \"cria uma issue para X\" ou mencionar \"épico\". SEMPRE rascunha o lote completo e aguarda aprovação explícita do usuário antes de executar qualquer gh issue create."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "medium"
---

# Skill: Criar Issues no GitHub

Transforma achados de auditoria (ou demandas avulsas) em issues no GitHub — **com checkpoint de aprovação**: rascunhar tudo, apresentar, e só criar após o usuário aprovar.

## Pré-checagens (antes de qualquer coisa)

1. `gh auth status` — se não autenticado, pare e informe (o usuário roda `gh auth login`).
2. Confirme o repositório alvo (`gh repo view --json nameWithOwner -q .nameWithOwner`).
3. Leia a taxonomia de labels e as seções "Milestones" e "GitHub Project" em `.agents/context/08-convencoes-git.md`.
4. `node .agents/scripts/projeto.mjs verificar` — se falhar, avise que o Project não está configurado (sugira a skill `configurar-kit`) e siga sem os passos de Project.

> **Obrigatório em TODA issue criada — épico, sub-issue ou avulsa:** 1 label `tipo:` + 1 label `prioridade:` + a notação P0–P3/XS–XL **no corpo**, primeira linha, no mesmo formato do roadmap. **Não existe label `size:` nem `prioridade: P0`** — é da notação que o script do Project preenche Priority e Size.
>
> ```
> **Priority:** P0 · **Size:** M
> ```
>
> | Corpo | Label correspondente (obrigatória) | Quando |
> |---|---|---|
> | `P0` | `prioridade: crítica` | Bloqueia o release ou o MVP; achado [CRÍTICA] |
> | `P1` | `prioridade: alta` | Próximo ciclo; achado [ALTA] |
> | `P2` | `prioridade: média` | Programável; achado [MÉDIA] |
> | `P3` | `prioridade: baixa` | Oportunidade; achado [BAIXA] |
>
> Correspondência **um para um**, a mesma do `08`. A notação do corpo e a label saem do **mesmo** item — nunca divergem.
>
> | Size | Referência |
> |---|---|
> | `XS` | Ajuste pontual, poucas linhas |
> | `S` | Uma camada, sem efeito colateral |
> | `M` | Fatia vertical fina (banco → API → UI) |
> | `L` | Várias camadas ou integração externa |
> | `XL` | Quebre em issues menores **antes** de criar |
>
> **De onde tirar:** Modo roadmap → copie Priority e Size do item do roadmap, sem reestimar. Modo auditoria → Priority vem da severidade do achado; Size você estima. Modo avulso e modo pendências → proponha ambos e confirme no rascunho.
>
> **Status inicial no Project:** pergunte no checkpoint quais itens vão começar agora. Esses entram em **Ready**; os demais, em **Backlog**. Sem resposta, tudo em Backlog.

## [EQUIPE] Atribuição por trilha

No modo equipe (`01-descricao.md`), o roadmap organiza a fase em **trilhas**, cada uma com um responsável. Use isso:

- Toda issue de uma trilha recebe `--assignee {login do responsável}` — inclusive épico e sub-issues da mesma trilha. É o que mantém itens que disputam a mesma área nas mãos da mesma pessoa, em vez de distribuí-los e agendar o conflito.
- Registre no corpo, logo abaixo da linha de Priority/Size: `**Trilha:** T1 · **Áreas:** módulo pedidos, schema(Pedido)`. A informação passa a viajar com a issue, e a `revisao-codigo` e a `sincronizar-branch` a usam.
- Trilha sem responsável definido no roadmap → proponha no rascunho e confirme; **não** atribua por conta própria.
- **Modo solo:** sem `--assignee` e sem linha de trilha (as **Áreas** continuam no corpo, se o roadmap as trouxer).

## Decisão: épico + sub-issues ou issues individuais?

Avalie **antes** de rascunhar, em qualquer um dos três modos. Aplique a mesma trava YAGNI do kit: **o default é issue individual**; épico só quando ele paga o próprio overhead.

**Crie um épico quando ao menos dois forem verdadeiros:**
- O trabalho tem **3+ issues** que só entregam valor juntas (uma fatia vertical completa: banco → API → UI de um mesmo domínio).
- As issues compartilham **contexto e critérios de aceite** que ficariam duplicados se repetidos em cada uma.
- Faz sentido **uma única branch e um único PR** para o conjunto.

**Mantenha issues individuais quando:**
- Os itens são independentes entre si (típico de achados de auditoria em áreas diferentes).
- São 1–2 issues (épico com uma sub-issue é burocracia).
- Cada item pode ser mergeado sozinho sem quebrar nada.

**Nunca** crie épico "guarda-chuva" de fase inteira do roadmap — a fase já é a unidade de agrupamento, e um épico com 15 sub-issues vira branch de vida longa (exatamente o que a fatia vertical evita).

Apresente a **classificação proposta** no rascunho ("estas 4 viram o épico X; estas 3 ficam individuais") com uma linha de justificativa por agrupamento. O usuário pode reagrupar.

## Modo 1 — A partir de um laudo de auditoria

1. Leia o relatório indicado em `.agents/docs/` (se o usuário não indicar, use o mais recente e confirme).
2. Extraia cada achado e rascunhe uma issue:
   - **Título:** `[Auditoria] {título do achado}`
   - **Labels:** `origem: auditoria` + `prioridade:` mapeada da severidade + `tipo:` conforme a auditoria (segurança→`tipo: segurança`; conformidade→`tipo: conformidade`; desempenho→`tipo: desempenho`; qualidade→`tipo: refactor`, ou `tipo: chore` p/ tooling) + `área:` quando inferível pelo local do achado.
   - **Corpo:** abre com `**Priority:** · **Size:**` — Priority mapeada da severidade (Crítica→P0, Alta→P1, Média→P2, Baixa→P3), Size estimado por você.
   - **Corpo:** relatório de origem (nome do arquivo), severidade, achado com local (arquivo:linha), evidência e recomendação — mesmo formato do template `03-achado-auditoria`.
3. **Deduplicação:** antes de incluir no lote, busque issues existentes (`gh issue list --state open --search "{termos do achado}"`); se já houver issue equivalente, marque como "já existe: #N" no rascunho e não recrie.
4. Se houver 3+ achados de prioridade **baixa**, ofereça agrupá-los numa única issue "melhorias de baixa prioridade — {tipo}" para não poluir o backlog.

## Modo 2 — A partir do roadmap (fase atual)

1. Leia `.agents/docs/roadmap.md` e identifique a **fase atual**.
2. Rascunhe uma issue por item da fase — **somente da fase atual**; issues de fases futuras são backlog-cadáver (as fases vão mudar).
   - **Título:** `[Feature] {item do roadmap}`
   - **Labels:** `tipo: feature` + `prioridade:` correspondente à Priority do item + `área:` quando inferível.
   - **Corpo:** abre com `**Priority:** · **Size:**` **copiados do item do roadmap** — não reestime aqui; o roadmap é a fonte de verdade.
   - **Corpo:** comportamento entregue, **RFs e RNs cobertos** (a RN precisa aparecer aqui — é o que a `nova-feature` vai transformar em teste), **critérios de aceite** (copiados do roadmap — a `nova-feature` os transforma nos primeiros testes) e dependências.
   - **Milestone:** a da entrega da fase, registrada no `roadmap.md` pela `planejar-roadmap`. Se ela ainda não existir no GitHub (roadmap anterior à v24), crie-a pelo comando do `08` e avise no resultado.
3. Deduplicação e checkpoint de aprovação valem igual (ver abaixo).

## Modo 3 — Issue avulsa (da conversa)

Rascunhe a issue a partir do que foi discutido: `tipo:` conforme a natureza (bug/feature/refactor/chore) + `prioridade:` proposta, corpo abrindo com `**Priority:** · **Size:**` propostos, no formato do template correspondente em `.github/ISSUE_TEMPLATE/` (bug: reprodução + esperado vs. atual; feature: motivação + RF + critérios de aceite).

## Modo 4 — Pendências de uma implementação

Quando uma skill de construção terminar com **pendências sugeridas** (protocolo "Pendências fora do escopo" do `08`):

1. Rascunhe uma issue por pendência, no formato do template correspondente, com `**Priority:** · **Size:**` propostos e, logo abaixo, `**Origem:** descoberta durante #N`.
2. **Sub-issue ou independente:** se a pendência pertence ao épico em curso, crie como sub-issue dele (`--parent`); senão, issue independente.
3. Status **Backlog**, salvo se o usuário disser que vai começar já. Milestone só se o usuário indicar a entrega.

## Checkpoint de aprovação (OBRIGATÓRIO)

Apresente o lote completo — **agrupamento proposto (épicos × individuais) com justificativa**, títulos, **a linha `**Priority:** · **Size:**` de cada issue e suas labels (`tipo:`, `prioridade:`, `área:`)**, **milestone**, **status inicial no Project (Ready ou Backlog)**, corpos resumidos e **branches que serão criadas** — e **pergunte explicitamente** se pode criar. Aguarde o "aprovado" (total ou parcial: o usuário pode cortar, editar ou reagrupar itens). **Nunca execute `gh issue create` nem `git checkout -b` antes disso.**

> **Antes de executar, confira item por item:** o corpo de toda issue do lote abre com `**Priority:** · **Size:**`, tem 1 label `tipo:` e 1 label `prioridade:` **coerente com a notação do corpo**? Faltou em alguma → complete antes de rodar `gh`, não depois.

## Execução

> **Depois de cada `gh issue create`:** rode `node .agents/scripts/projeto.mjs item {N} --status {Ready|Backlog}` com o número criado. O script adiciona a issue ao Project e preenche Priority, Size e Type a partir do corpo e das labels — não há o que transpor à mão. Sem Project configurado, pule este passo.

`<temporário>` é a pasta temporária do sistema, fora do repositório (`$TMPDIR` ou `/tmp` no Linux e no macOS, `$env:TEMP` no Windows) — o corpo vai em arquivo para evitar problemas de escape e quebras de linha.

### A. Issues individuais

```bash
gh issue create --title "..." --body-file <temporário>/issue.md \
  --label "origem: auditoria" --label "tipo: ..." --label "prioridade: ..." \
  --milestone "{entrega}"   # quando houver
```
O corpo abre com a linha `**Priority:** · **Size:**`.

### B. Épico + sub-issues

1. **Crie o épico primeiro** (ele precisa existir para ser referenciado como pai):
   ```bash
   gh issue create --title "[Épico] {nome do agrupamento}" \
     --body-file <temporário>/epico.md --label "épico" --label "tipo: feature" \
     --label "prioridade: {crítica|alta|média|baixa}" --milestone "{entrega}"
   ```
   O corpo começa com `**Priority:** P0 · **Size:** L` — o **Size do épico é o esforço do conjunto** (normalmente L ou XL). Depois: objetivo da fatia vertical, **RFs e RNs cobertos**, critérios de aceite **do conjunto**, contexto compartilhado, e a branch de implementação (preenchida no passo 3).

2. **Crie cada sub-issue vinculada ao pai** (gh ≥ 2.94.0):
   ```bash
   gh issue create --title "..." --body "..." --parent {N-do-épico} \
     --label "tipo: ..." --label "prioridade: {herdada do épico}" --label "área: ..." \
     --milestone "{entrega do épico}"
   ```
   O corpo de cada sub-issue começa com `**Priority:** {herdada do épico} · **Size:** {próprio dela}`.
   - Para vincular issue **já existente** ao épico: `gh issue edit {N-do-épico} --add-sub-issue {M}`.
   - **Fallback (gh < 2.94.0):** crie as issues normalmente e edite o corpo do épico com checklist `- [ ] #M` — o GitHub renderiza o progresso, sem hierarquia nativa.
   - Herança: a sub-issue herda a **Priority** do épico, salvo justificativa; `tipo:`, `área:` e o **Size são próprios de cada sub-issue** (o tamanho do épico não se propaga).
   - **[EQUIPE] Várias pessoas no épico:** cada sub-issue ganha a linha `**Base:** epic/{N}-{descricao}` no corpo. A pessoa cria a sub-branch **a partir da branch do épico**, com o nome normal da sub-issue (`feat/{M}-...`) — nunca aninhada sob o nome do épico, que o Git não permite (`08`). A `preparar-pr` e a `sincronizar-branch` leem essa linha para saber a base.

3. **Crie a branch do épico** (ver `08-convencoes-git.md`):
   ```bash
   git checkout staging && git pull --ff-only
   git checkout -b epic/{N}-{descricao-em-kebab-case}
   ```
   Depois, comente o nome da branch no épico e edite o corpo para registrá-la.

### C. Branch de issue avulsa

Para issue individual aprovada que o usuário vai implementar em seguida:
```bash
git checkout staging && git pull --ff-only
git checkout -b {tipo}/{N}-{descricao-em-kebab-case}
```

> **Toda branch de trabalho nasce de `staging`** (`08`), nunca de `main` — exceto `hotfix/*`, que parte de `main` e exige back-merge depois.
>
> **Política de git do kit:** criar branch é permitido (reversível, nada é publicado). **Commit, push e PR continuam manuais** — os guard-rails do kit (`guard-shell.mjs` e os hooks de git) bloqueiam mecanicamente. Pergunte antes de criar a branch se o usuário quer começar a implementação agora; se ele só está montando o backlog, apenas registre o nome sugerido no corpo da issue.

Ao final, liste os números/links criados, a hierarquia (épico → sub-issues), a milestone, o status de cada item no Project e as branches criadas. Não registre no log de implementações (issues são planejamento, não implementação — vivem no GitHub).
