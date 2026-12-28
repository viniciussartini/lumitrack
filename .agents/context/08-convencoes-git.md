# 08: Convenções de Git (branches, commits, log, sincronização, PR, CI local)

> Fonte única das convenções de controle de versão (branches, commits, log de implementações, sincronização e conflitos, issues, milestones, PR e CI local). Referenciada pelas skills ao concluir.
>
> **Fora de escopo:** versão de release (SemVer, tags `vX.Y.Z`). O projeto é um web app com deploy contínuo. Não há artefato consumido por terceiros, então numeração de versão não comunica nada a ninguém e cairia na trava YAGNI do `06`. Se um dia houver app mobile, API pública ou biblioteca, esta seção ganha a convenção de release.

## Modelo de branches

Duas branches permanentes:

| Branch | Papel | Recebe merge de |
|---|---|---|
| `main` | **Produção.** Só contém o que já foi testado e validado. | `staging` (promoção) e `hotfix/*` |
| `staging` | **Agregação do desenvolvimento.** Base de todo trabalho. | branches de trabalho |

**Fluxo normal:** `staging` → branch de trabalho → PR para `staging` → merge. Quando o conjunto em `staging` está testado e validado, abre-se o PR de promoção `staging` → `main`.

- **Toda branch de trabalho nasce de `staging`**, nunca de `main`: `git checkout staging && git pull --ff-only && git checkout -b <tipo>/<n>-<descricao>`.
- **Todo PR de trabalho tem `staging` como base.** PR de trabalho apontando para `main` é erro de base; corrija antes do merge.
- **Sincronize com `staging` com frequência**, e não só antes do PR. Conflito pequeno e recente é barato; conflito acumulado por dias é o que trava a fila. A skill `sincronizar-branch` faz isso com previsão de conflito e resolução assistida (ver "Sincronização e conflitos").
- **Promoção (`staging` → `main`):** o código já foi revisado nos PRs de trabalho. O PR de promoção verifica que `staging` está verde e íntegro, não revisa linha a linha de novo. Após o merge, `main` e `staging` ficam alinhadas.
- **Divergência a vigiar:** `staging` muito à frente de `main` significa lote de promoção grande, e lote grande é risco concentrado. Promova em lotes pequenos e frequentes.

### Hotfix: a exceção

Correção urgente em produção parte de `main`, porque `staging` pode conter trabalho ainda não validado que não pode ir junto:

```bash
git checkout main && git pull --ff-only
git checkout -b hotfix/<n>-<descricao>
# PR para main
```

**Depois do merge em `main`, faça o back-merge para `staging`** (`git checkout staging && git merge main`). Esquecer esse passo é o erro clássico deste modelo: a próxima promoção `staging` → `main` reverte a correção, e o bug volta a produção sem ninguém entender por quê.

**Neste projeto (ADR-0012):** `main` é a produção na VPS e `staging` é o ambiente Render+Neon.

- **Quando é hotfix:** defeito observável em produção, ou falha de segurança em código já promovido. Correção de algo que só existe em `staging` segue o fluxo normal. A issue declara no corpo `**Hotfix:**` e a base usada.
- **Merge do hotfix:** direto em `main`, com "Create a merge commit"; depois, na VPS: `sudo -u lumitrack ./deploy/update-production.sh`.
- **Escopo mínimo:** o hotfix leva só a correção e o teste dela. Documentação, refatoração e melhorias vão pelo fluxo normal.
- **Promoção:** mescle com **"Create a merge commit"**, nunca com squash (o squash recria a divergência e o PR seguinte nasce em conflito). Promova a cada entrega (milestone) ou a cada 2 ou 3 fases fechadas: lote grande passa muito do teto de revisão e acumula migrações.

## Nomes de branch

Formato: `<tipo>/<descricao-em-kebab-case>`. O `<tipo>` espelha os tipos de commit e as labels `tipo:`.

- `feat/criacao-de-tarefas` · `fix/refresh-token-logout` · `refactor/extrai-calculo-total` · `perf/n1-listagem-pedidos` · `chore/atualiza-linter` · `docs/adr-token-storage` · `hotfix/critico-em-producao`
- Se a branch resolve uma issue, inclua o número: `fix/123-refresh-token-logout`.

**Branch de épico**: `main` e `staging` são protegidas contra merge direto; toda entrega passa por PR.

- Formato: `epic/<numero-do-epico>-<descricao-em-kebab-case>`, ex.: `epic/42-cadastro-de-tarefas`.
- **Uma branch por épico:** criada a partir de `staging`; todas as sub-issues são implementadas e commitadas nela, e o conjunto vira um único PR para `staging`. Evita PRs intermediários e mantém a fatia vertical íntegra (banco → API → UI entram juntos).
- Cada commit na branch do épico fecha sua sub-issue: `feat(tarefas): adiciona endpoint de criação` + rodapé `Closes #44`.
- A descrição do PR do épico usa `Closes #42` (o épico); as sub-issues já foram fechadas pelos commits.
- **[EQUIPE] Várias pessoas no mesmo épico:** cada uma trabalha numa sub-branch própria, criada a partir da branch do épico e com PR de volta para ela, nunca várias pessoas commitando direto na mesma branch. A branch do épico é compartilhada: nela, só merge, nunca rebase.
  - **Nome da sub-branch não pode ficar "dentro" do nome do épico.** O Git guarda refs como caminhos: se existe `epic/42-cadastro`, não é possível criar `epic/42-cadastro/endpoint` (uma ref não pode ser arquivo e diretório ao mesmo tempo). Use o nome normal da sub-issue (`feat/44-endpoint-criacao`) com base na branch do épico. A `criar-issues` registra `**Base:** epic/42-cadastro` no corpo da sub-issue, e a `preparar-pr` lê dali.
- **Risco a vigiar:** branch de vida longa. Se o épico passar de ~5 sub-issues ou de alguns dias, prefira quebrá-lo em épicos menores (a skill `criar-issues` já aplica essa trava ao propor o agrupamento).

## Vínculo commit/PR ↔ issue

- `Closes #N` (ou `Fixes #N`) no rodapé do commit ou em "Issues relacionadas" do PR vincula a issue. Vários: `Closes #12, closes #15`.
- **O GitHub só fecha a issue quando o commit ou o PR chega na branch default (`main`).** PR para `staging` vincula, mas não fecha: a issue fecha na promoção `staging` → `main`, e é aí que o item vai para Done no Project (workflow nativo "Item closed", ou você move à mão). Até lá ela fica em In Review.
- **Sub-issue:** `Closes #M` no rodapé do commit que a conclui. **Épico:** o PR da branch `epic/` leva `Closes #N` do épico.

## Mensagens de commit: Conventional Commits

> As skills geram o texto; o usuário faz o commit manualmente.

**Formato obrigatório:**

```
<tipo>(<escopo opcional>): <descrição no imperativo>

<mudança 1: o que mudou e por quê, num parágrafo>

<mudança 2, em outro parágrafo>

Closes #N
```

- **Título:** Conventional Commits, no imperativo, até 150 caracteres, sem ponto final.
- **Linha em branco depois do título** e entre os parágrafos. É ela que o git e as ferramentas usam para separar título de corpo.
- **Um parágrafo por mudança relevante**, dizendo o que e por quê (o como está no diff), em texto contínuo, sem quebra de linha manual dentro do parágrafo.
- **Rodapé**, separado do último parágrafo por uma linha em branco: `Closes #N` quando o commit conclui a issue; `Refs #N` quando só contribui para ela; `BREAKING CHANGE: <o que quebra e como migrar>` quando houver quebra de contrato.
- Mudança trivial e evidente pode ter só título e rodapé.
- **Correção fora do escopo** (ver "Pendências fora do escopo") vai em commit próprio, `fix:` ou `chore:`, com `Refs #N` da issue em curso.

Tipos: `feat` (nova funcionalidade), `fix` (correção de bug), `refactor` (sem alterar comportamento), `perf` (desempenho), `test`, `docs`, `chore` (config/infra).

Exemplo:

```
feat(tarefas): adiciona criação de tarefa com validação na borda

Cria o endpoint POST /tarefas e o caso de uso CriarTarefa no domínio. O schema da borda aceita só título, descrição e prazo, para que dono e status nunca venham do cliente.

Implementa a RN03 (título único por projeto) no domínio, com o teste que falha se a regra for removida.

Closes #44
```

Outros títulos: `fix(auth): corrige refresh token que não invalidava a sessão no logout` · `refactor(pedidos): extrai cálculo de total para serviço de domínio` · `perf(relatorios): elimina N+1 na listagem de pedidos`.

## Log de implementações (um arquivo por branch)

**Não se escreve mais em `CHANGELOG.md`.** Arquivo único anexado no fim por todo PR gera conflito no mesmo lugar sempre que duas branches estão em voo. O log vive em `.agents/log/entries/`, com um arquivo por branch:

```
.agents/log/entries/{YYYY-MM-DD}-{branch-com-barras-trocadas-por-hífen}.md
ex.: .agents/log/entries/2026-09-18-feat-44-endpoint-criacao.md
```

- **A data é a da primeira entrada da branch.** Entradas seguintes da mesma branch são anexadas ao mesmo arquivo. Como só essa branch escreve nesse arquivo, não há conflito possível.
- **Encontrar ou criar:** `slug=$(git rev-parse --abbrev-ref HEAD | tr '/' '-')`; se existir `.agents/log/entries/*-$slug.md`, anexe; senão, crie com a data de hoje.
- **Ordem cronológica** vem do prefixo de data: `ls .agents/log/entries/`.
- **Sem etapa de consolidação.** O diretório é o log. Consolidar num arquivo único exigiria commit direto em branch protegida ou um PR extra só para isso, custo sem ganho.
- **O que entrou numa promoção:** `git diff --name-only --diff-filter=A origin/main...origin/staging -- .agents/log/entries/`.
- `CHANGELOG.md` permanece como documentação do formato e guarda o histórico anterior, congelado.

**Formato de cada entrada:**

```
## [YYYY-MM-DD] <tipo>: <título curto>
- **Branch:** <nome-da-branch>
- **Tipo:** scaffold | feature | fix | refactor | perf | docs | audit-seguranca | audit-conformidade | audit-qualidade | audit-desempenho
- **O quê:** descrição em 1–2 linhas.
- **Arquivos principais:** caminhos tocados.
- **Decisões/ADRs:** referências, se houver.
- **Pendências:** corrigidas fora do escopo (com o commit) e sugeridas como issue ou sub-issue (com o título) — ou "nenhuma". Ver "Pendências fora do escopo".
- **Notas:** riscos ou relatório gerado.
```

## Sincronização e conflitos

**Três camadas, nesta ordem de investimento:** prevenir (trilhas no roadmap, ver `planejar-roadmap`), detectar antes que aconteça, resolver com aprovação.

**Detectar sem tocar em nada:**
```bash
git fetch origin
git rev-list --left-right --count origin/staging...HEAD   # atrás / à frente
git merge-tree --write-tree origin/staging HEAD           # Git 2.38+; exit 1 = haveria conflito
```

**Sincronizar:** `git merge --no-commit --no-ff origin/<base>` traz as mudanças e deixa o commit de merge para você. É a forma que a skill `sincronizar-branch` usa, e a única que o hook permite ao agente.

**Merge ou rebase:**
- **Branch compartilhada** (a do épico, ou qualquer uma em que mais de uma pessoa commita): sempre merge, nunca rebase. Rebase reescreve o histórico, exige force-push e quebra a cópia de quem mais usa a branch.
- **Branch pessoal:** rebase é aceitável e deixa histórico linear, mas é operação manual sua; o hook impede o agente de rebasear.

**Resolução de conflitos:** trivial (dois lados acrescentaram itens distintos a uma lista, imports, chaves de i18n) pode ser resolvida e mostrada; semântico (dois lados alteraram a mesma lógica) exige explicar a intenção de cada lado e aprovação sua. **Nunca** resolver aceitando um lado inteiro (`--ours`/`--theirs`) sem aprovação explícita. É assim que se descarta, em silêncio, o trabalho de outra pessoa.

**Lembrar resoluções:** `git config rerere.enabled true`. O Git grava cada resolução e a reaplica quando o mesmo conflito reaparece. Em branch de épico sincronizada várias vezes, economiza a mesma resolução repetida.

**Migrações em branches paralelas:**
- Duas branches que geram migração a partir da mesma base podem mergear sem conflito textual e ainda assim quebrar: cada uma foi calculada sobre um schema que a outra alterou.
- **Regra:** ao sincronizar, se chegaram migrações novas de `staging`, descarte a sua migração ainda não mergeada e regere-a sobre o schema atual (no Prisma, `prisma migrate dev`; no EF Core, `dotnet ef migrations remove` e `add` de novo; em ferramentas com numeração sequencial, como Flyway e Liquibase, o conflito aparece já no número da versão).
- **Nunca edite uma migração que já está em `staging`**: corrija com uma migração nova.
- Prefira uma migração por branch; várias migrações pequenas na mesma branch multiplicam o problema a cada sincronização.

**Arquivos de contenção** (recebem edição de quase toda feature; vigie e, em equipe, distribua pelas trilhas): schema do banco, registros centrais (rotas, módulos, injeção de dependência, arquivos de barril como `index.ts`), arquivos de i18n e constantes compartilhadas, manifestos de dependência (`package.json`, `pom.xml`/`build.gradle`, `Directory.Packages.props`). Lockfile nunca se resolve à mão: aceite a versão de `staging` e regenere com o gerenciador de pacotes.

## Labels de Issues

> Conjunto enxuto: label que não se aplica vira padrão morto. As labels espelham as taxonomias que o kit já usa (tipos do Conventional Commits, severidades das auditorias e decisões em aberto) para que issue → commit → changelog usem a mesma língua.

**`tipo:` · o que é (espelha os tipos de commit)**

| Label | Cor | Uso |
|---|---|---|
| `tipo: feature` | `#1D9E75` | Funcionalidade nova (→ commit `feat:`) |
| `tipo: bug` | `#E24B4A` | Comportamento errado (→ `fix:`, skill `correcao-bugs`) |
| `tipo: refactor` | `#7F77DD` | Estrutura sem mudar comportamento (→ `refactor:`) |
| `tipo: desempenho` | `#EF9F27` | Performance (→ `perf:`) |
| `tipo: segurança` | `#993C1D` | Controles OWASP / vulnerabilidade |
| `tipo: conformidade` | `#D4537E` | LGPD / legislação (ver `09`) |
| `tipo: docs` | `#85B7EB` | Documentação, ADRs, contexto do kit |
| `tipo: chore` | `#B4B2A9` | Config, CI, dependências |
| `épico` | `#5B4FCF` | Issue guarda-chuva com sub-issues vinculadas (branch `epic/`) |

**`prioridade:` · quão urgente**

| Label | Cor | Uso |
|---|---|---|
| `prioridade: crítica` | `#A32D2D` | `P0`: bloqueia o release ou o MVP; achado [CRÍTICA] de auditoria |
| `prioridade: alta` | `#D85A30` | `P1`: próximo ciclo; achado [ALTA] |
| `prioridade: média` | `#BA7517` | `P2`: programável; achado [MÉDIA] |
| `prioridade: baixa` | `#639922` | `P3`: oportunidade; achado [BAIXA] |

**Notação P0 a P3 e XS a XL vive no CORPO da issue, nunca em label.** Primeira linha do corpo, no mesmo formato do roadmap:

```
**Priority:** P0 · **Size:** M
```

- **Priority:** `P0` (crítica: bloqueia o release ou o MVP) · `P1` (alta: próximo ciclo) · `P2` (média: programável) · `P3` (baixa: oportunidade).
- **Size:** `XS · S · M · L · XL` (esforço relativo). `XL` é sinal de que o item deve ser quebrado.
- **Não existe label `size:` nem `prioridade: P0`.** O tamanho só aparece no corpo; a urgência aparece nas duas formas: label (para filtrar e enxergar na listagem) e notação no corpo (de onde o script do Project preenche os campos).
- **Correspondência um para um, a mesma em todo o kit:** P0 ↔ `prioridade: crítica` · P1 ↔ `prioridade: alta` · P2 ↔ `prioridade: média` · P3 ↔ `prioridade: baixa`. As duas saem do mesmo item do roadmap, então não divergem; se divergirem, o roadmap é quem vale.
- **Achado de auditoria:** a severidade do laudo define as duas pela mesma tabela: CRÍTICA → `P0`/`crítica` · ALTA → `P1`/`alta` · MÉDIA → `P2`/`média` · BAIXA → `P3`/`baixa`.

**`área:` · onde**

`área: frontend` (`#378ADD`) · `área: backend` (`#534AB7`) · `área: banco` (`#0F6E56`) · `área: infra/ci` (`#5F5E5A`)

**`status:` · situação especial (só quando aplicável)**

| Label | Cor | Uso |
|---|---|---|
| `status: bloqueada` | `#444441` | Depende de algo externo |
| `status: aguardando-decisão` | `#F0997B` | Depende de item do `07-decisoes-em-aberto.md` |
| `status: precisa-adr` | `#AFA9EC` | A solução exige decisão arquitetural registrada |

**`origem: auditoria`** (`#888780`): issue criada a partir de achado de relatório em `docs/` (cite o arquivo do relatório no corpo da issue).

**Regras de uso**
- **Toda issue (épico, sub-issue ou avulsa) recebe 1 label `tipo:` + 1 label `prioridade:` e traz `**Priority:** · **Size:**` no corpo.** Sem exceção: issue sem prioridade não entra em triagem, e sem tamanho não entra em planejamento.
- **Épicos:** recebem também a label `épico`. O Size do épico é o esforço do conjunto (normalmente L ou XL); cada sub-issue declara o seu próprio Size no corpo. As sub-issues herdam a prioridade do épico (label e notação) salvo justificativa, e têm `tipo:`/`área:` próprios. Sub-issues nativas exigem gh ≥ 2.94.0 (`gh issue create --parent N`); abaixo disso, checklist `- [ ] #N` no corpo do épico.
- `área:`, `status:` e `origem:` conforme o caso.
- Achado de auditoria → issue com `origem: auditoria` + `tipo:` correspondente (segurança/conformidade/desempenho/refactor) + `prioridade:` mapeada da severidade, e a mesma severidade em **Priority** no corpo.
- A label `tipo:` da issue deve bater com o prefixo do commit que a resolve.
- **Templates de issue** em `.github/ISSUE_TEMPLATE/` (bug, feature, achado de auditoria) aplicam a label de `tipo:`/`origem:` automaticamente e pedem Priority e Size no corpo; a label `prioridade:` é adicionada na triagem.
- A skill `criar-issues` automatiza a criação em lote a partir de laudos de auditoria (com aprovação do usuário e deduplicação), aplicando esta taxonomia.
- **GitHub Project:** os campos `Priority` e `Size` são preenchidos pelo script do kit a partir da linha `**Priority:** · **Size:**` do corpo, e `Type` a partir da label `tipo:` (seção "GitHub Project"). A fonte de verdade é o roadmap; o corpo da issue é o espelho dele no GitHub, e o Project é o espelho do corpo.

**Bootstrap (criar tudo de uma vez com o GitHub CLI):**

```bash
gh label create "tipo: feature"      --color 1D9E75 --description "Funcionalidade nova (feat:)" --force
gh label create "tipo: bug"          --color E24B4A --description "Comportamento errado (fix:)" --force
gh label create "tipo: refactor"     --color 7F77DD --description "Estrutura sem mudar comportamento" --force
gh label create "tipo: desempenho"   --color EF9F27 --description "Performance (perf:)" --force
gh label create "tipo: segurança"    --color 993C1D --description "Controles OWASP / vulnerabilidade" --force
gh label create "tipo: conformidade" --color D4537E --description "LGPD / legislação brasileira" --force
gh label create "tipo: docs"         --color 85B7EB --description "Documentação, ADRs, contexto" --force
gh label create "tipo: chore"        --color B4B2A9 --description "Config, CI, dependências" --force
gh label create "prioridade: crítica"  --color A32D2D --description "Bloqueia release" --force
gh label create "prioridade: alta"     --color D85A30 --description "Próximo ciclo" --force
gh label create "prioridade: média"    --color BA7517 --description "Programável" --force
gh label create "prioridade: baixa"    --color 639922 --description "Oportunidade" --force
gh label create "área: frontend"  --color 378ADD --description "Interface e frontend" --force
gh label create "área: backend"   --color 534AB7 --description "API / domínio" --force
gh label create "área: banco"     --color 0F6E56 --description "Schema, migrações e dados" --force
gh label create "área: infra/ci"  --color 5F5E5A --description "Deploy, CI/CD, observabilidade" --force
gh label create "status: bloqueada"           --color 444441 --description "Depende de algo externo" --force
gh label create "status: aguardando-decisão"  --color F0997B --description "Depende do 07-decisoes-em-aberto" --force
gh label create "status: precisa-adr"         --color AFA9EC --description "Exige decisão arquitetural (ADR)" --force
gh label create "épico" --color 5B4FCF --description "Issue guarda-chuva com sub-issues" --force
gh label create "origem: auditoria" --color 888780 --description "Criada a partir de relatório em docs/" --force
```

## Milestones (entrega, não fase)

**Milestone marca uma entrega reconhecível**: algo que alguém de fora chamaria de marco ("MVP", "Beta fechado", "v1 pública"), não cada fatia de planejamento. Uma milestone agrupa uma ou mais fases do roadmap; quando uma fase é por si só uma entrega, as duas coincidem.

- **É atributo da fase, não hierarquia nova:** cada fase do roadmap declara a que entrega pertence; várias fases podem apontar para a mesma.
- **Nome:** o da entrega, na linguagem do produto: `MVP`, `Beta fechado`, `v1 pública`. Não use numeração de fase.
- **Descrição:** o que a entrega habilita + as fases e RFs cobertos.
- **Data de entrega** opcional, perguntada no planejamento: use quando houver compromisso real (cliente, equipe, release planejado); evite prazo decorativo.
- **Toda issue das fases que compõem a entrega recebe a milestone**: inclusive sub-issues, para o progresso refletir o trabalho real. Achados de auditoria entram na milestone em que serão tratados; sem decisão, ficam sem milestone (backlog).
- **Sinal de granularidade errada:** milestone com menos de ~8 issues provavelmente é uma fase disfarçada; milestone que nunca fecha é escopo de projeto, não de entrega.

**Ciclo de vida e quem faz o quê:**

| Momento | Quem | O quê |
|---|---|---|
| Roadmap aprovado | `planejar-roadmap` | Cria as milestones das entregas que ainda não existem (confere pelo título), com descrição e, se informada, a data; grava o número de cada uma no `roadmap.md`. |
| Issues criadas | `criar-issues` | Atribui a milestone da fase. Se ela não existir (roadmap antigo), cria, e avisa. |
| Última fase da entrega concluída | `planejar-roadmap` | Propõe fechar a milestone; fecha depois do seu "ok". |
| Replanejamento | `planejar-roadmap` | Renomeia ou redescreve; **nunca apaga milestone que tem issues**; move as issues antes, com aprovação. |

**Comandos** (a milestone precisa existir antes de ser atribuída):

```bash
# listar (abertas e fechadas — para não duplicar)
gh api "repos/{owner}/{repo}/milestones?state=all&per_page=100" --jq '.[] | "\(.number) \(.state) \(.title)"'

# criar (não há subcomando nativo — vai por API); due_on é opcional, em ISO 8601
gh api repos/{owner}/{repo}/milestones -f title="MVP" -f description="..." -f due_on="2027-03-31T23:59:59Z"

# atribuir na criação da issue / a uma issue existente
gh issue create --title "..." --milestone "MVP"
gh issue edit {N} --milestone "MVP"

# fechar (depois de aprovado)
gh api -X PATCH repos/{owner}/{repo}/milestones/{numero} -f state=closed
```

**Complementaridade:** milestone responde *"em que entrega"*; `prioridade:` e **Priority** respondem *"quão urgente"*; Size responde *"quão grande"*. Não duplicar: nada disso vira milestone.

## GitHub Project (campos e status)

O kit mantém o GitHub Project do repositório em dia automaticamente, pelo script `node .agents/scripts/projeto.mjs` (usa o `gh`, com o escopo `project`: `gh auth refresh -s project`). A configuração (dono, número do Project, tipo de conta) fica em `.agents/config/github-project.json`, versionada, e é criada pela skill `configurar-kit`. Sem Project configurado, as skills seguem normalmente e só avisam. O Project é um espelho do roadmap e das issues.

**Campos** (criados ou completados pelo `configurar`, preservando as opções e os valores que já existem):

| Campo | Opções | De onde vem |
|---|---|---|
| **Status** | `Backlog` · `Ready` · `In Progress` · `In Review` · `Done` | Fluxo abaixo |
| **Priority** | `P0` · `P1` · `P2` · `P3` | Linha `**Priority:**` do corpo (ou a label `prioridade:`) |
| **Size** | `XS` · `S` · `M` · `L` · `XL` | Linha `**Size:**` do corpo |
| **Type** | os tipos do kit (`feature`, `bug`, `refactor`…) | Label `tipo:`. Em organização com tipos de issue nativos, o kit define o tipo da própria issue (o Project mostra no campo Type nativo); em conta pessoal, é um campo do Project |

**Descrição de cada status** (gravada no Project):

| Status | Significa |
|---|---|
| `Backlog` | Registrado e priorizado, sem previsão de início. |
| `Ready` | Pronto para começar: escopo claro, dependências resolvidas, é o próximo a ser puxado. |
| `In Progress` | Em implementação numa branch. |
| `In Review` | PR aberto ou mesclado na `staging`; a issue e o épico aguardam chegar à `main`. |
| `Done` | Concluído: na `main` (issue e épico), implementada (sub-issue) ou mesclado (PR). |

**Fluxo de status:**

| Item | Backlog / Ready | In Progress | In Review | Done |
|---|---|---|---|---|
| **Épico** | Na criação (`criar-issues`): Ready se o trabalho começa agora, Backlog se não | Quando a primeira sub-issue começa | Quando o PR do épico abre (`preparar-pr`) | Quando chega na `main`; você move, ou o workflow nativo ao fechar a issue |
| **Sub-issue** | Na criação, como o épico | Quando a implementação dela começa | n/a | **No fim da implementação dela** (a skill de construção move) |
| **Issue individual** | Na criação | Quando a implementação começa | Quando o PR abre | Quando chega na `main`; você move, ou o workflow nativo |
| **PR** | n/a | n/a | Ao ser criado (`preparar-pr`), herdando **Type, Priority e Size** da issue | Ao ser mesclado (workflow nativo "Pull request merged") |

**Workflows nativos do Project** (configurados à mão, em Settings → Workflows): ligue "Item closed" → Done e "Pull request merged" → Done; desligue "Item added to project", porque o kit define o status ao adicionar.

**Reconciliar:** a skill `sincronizar-projeto` compara o Project com a realidade (issues fechadas fora de Done, PR aberto com a issue fora de In Review, issue sem item no Project, campos divergentes do corpo, promoção mesclada com itens ainda em In Review) e propõe as correções. Só aplica depois da sua aprovação.

**Comandos** (as skills chamam; você pode chamar também):

```bash
node .agents/scripts/projeto.mjs configurar --numero 3          # ou --criar "Título"; --dry-run mostra sem aplicar
node .agents/scripts/projeto.mjs item 42 --status Ready          # adiciona e preenche Priority/Size/Type do corpo
node .agents/scripts/projeto.mjs status 42 "In Progress"
node .agents/scripts/projeto.mjs item 57 --status "In Review"    # PR: herda os campos da issue que fecha
node .agents/scripts/projeto.mjs listar                          # JSON, para reconciliar
node .agents/scripts/projeto.mjs verificar
```

## Revisão de código (processo)

**Quem revisa:** [EQUIPE] outra pessoa aprova antes do merge; `CODEOWNERS` define revisor obrigatório em caminhos sensíveis (auth, autorização, migrações, pipeline, config de segurança). **Modo solo:** o agente `revisao-codigo` é a revisão. Rode-o antes do merge.

**Ordem recomendada:** `revisao-codigo` primeiro (pega o mecânico: padrão violado, teste ausente, PII em log), revisor humano depois (julga modelagem, decisão de produto, trade-off). Assim a atenção humana, que é o recurso escasso, vai para o que exige julgamento.

**O que BLOQUEIA o merge:**
- Bug ou regressão demonstrável.
- Violação de `05`/`11` (segurança) ou `09` (LGPD).
- Controle crítico sem teste que falhe se ele for removido.
- Violação de fronteira arquitetural (`03`) ou de padrão inegociável (`06`).
- Checklist do PR marcado sem verificação.
- Em repositório privado, sem relatório do CI local do último commit do PR (renovado uma vez, antes do merge) ou com falha nele sem autorização registrada; em qualquer repositório, check do CI remoto vermelho, ou verificação enfraquecida no `ci-local.json` ou nos workflows sem justificativa.

**O que é SUGESTÃO:** legibilidade, nomes, refatoração oportuna, alternativa de implementação, dúvida. Sugestão não trava merge, e inflar bloqueio corrói a autoridade de todos eles.

**Regras de conduta:**
- Comentário aponta `arquivo:linha`, o problema, por que importa e um caminho de correção.
- Estilo é do formatter: não se revisa formatação.
- Quem aprova assume corresponsabilidade pelo que entrou.
- Divergência que não se resolve em duas rodadas vira conversa síncrona ou ADR, não thread infinita.
- **PR acima de ~25000 linhas alteradas deve ser quebrado**, porque a taxa de detecção despenca.

## Pendências fora do escopo

Durante uma implementação aparecem problemas que não são da issue: bug vizinho, teste quebrado de outra área, comentário de rastreabilidade antigo, dependência desatualizada. Nada disso fica sem destino, e nada vira `TODO`.

**Corrija agora, no mesmo trabalho, quando tudo isto for verdade:**
- está nos arquivos ou no módulo que a issue já toca;
- é pequeno: não muda contrato público, schema, regra de negócio nem dependência;
- dá para testar no mesmo PR;
- **[EQUIPE]** não está num arquivo de contenção de outra trilha (ver "Sincronização e conflitos").

A correção vai em commit próprio (`fix:` ou `chore:`, com `Refs #N` da issue em curso) e é relatada na seção "Fora do escopo" do PR. Não é preciso perguntar item a item.

**Exceções:**
- **Bloqueia o trabalho atual** (sem corrigir, a issue não fecha) → corrige, mesmo fora dos critérios, e relata.
- **Falha de segurança relevante** → **pare e avise** o usuário antes de seguir; ela decide prioridade, não o fluxo.
- **Conflito com regra de negócio ou decisão de produto** → registre no `07` e o usuário decide.

**O resto vira sugestão de issue ou sub-issue**, apresentada ao fim da implementação:
- **Sub-issue** do épico em curso, se o problema pertence a ele; senão, issue independente.
- Status Backlog; corpo com a linha `**Priority:** · **Size:**` e, logo abaixo, `**Origem:** descoberta durante #N`.
- Criada pela `criar-issues`, **depois da sua aprovação**; o rascunho sai pronto.

**Registro:** as duas listas (corrigidas e sugeridas) entram no campo Pendências da entrada do log da branch e nas seções do PR.

## Pull Request

**Fluxo:** você faz commit e `git push -u origin <branch>` (os hooks do kit procuram segredos no commit e no push); a skill `preparar-pr` roda a etapa completa do CI local, se o repositório for privado, monta a descrição e cria o PR com `gh pr create`, sempre pronto para revisão, sem `--draft` (base `staging`, salvo promoção e hotfix); você revisa e faz o merge no GitHub.

**Limites mecânicos (hooks em três camadas, ver `11`, §5):** bloqueado todo comando que cria commit: `git commit`, `git push`, `gh pr merge`, e também `git merge` (exceto `--no-commit`/`--abort`), `git rebase` (exceto `--abort`/`--quit`), `git cherry-pick`/`git revert` (exceto `-n`/`--no-commit`/`--abort`), `git pull` (exceto `--ff-only`) e `git am`. Liberados: `gh pr create` (via `preparar-pr`) e `gh issue create` (via `criar-issues`, com aprovação). Os hooks de git do kit (`.githooks/`) repetem o bloqueio no nível do git para operações vindas de agente, e são ativados uma vez por clone com `node .agents/scripts/instalar-githooks.mjs`. O seu commit, no seu terminal, passa normalmente.

**Corpo do PR tem fonte única: `.github/PULL_REQUEST_TEMPLATE.md`.** Este arquivo não duplica o template; alterações na estrutura do corpo são feitas lá. Como `gh pr create --body-file` ignora o template do repositório, a skill `preparar-pr` é obrigada a ler o arquivo e preencher as seções dele.

**Convenções do PR (estas sim moram aqui):**

- **Título:** Conventional Commits, derivado do prefixo da branch: `feat/12-cadastro` → `feat: cadastro de tarefas`.
- **Base:** `staging` para todo PR de trabalho. Exceções: `main` para PR de promoção (`staging` → `main`) e para `hotfix/*`; a branch do épico, para sub-branch de épico.
- **Referência de issue:** `Closes #N` na seção "Issues relacionadas": branch `epic/{N}-...` referencia o épico; `{tipo}/{N}-...` referencia a issue.
- **Labels:** mesma taxonomia das issues (`tipo:`, `prioridade:`, `área:`), aplicadas ao PR quando úteis para o board.
- **Fora do escopo:** o PR lista o que foi corrigido além da issue (com o commit) e as issues sugeridas, com o mesmo conteúdo do campo Pendências do log.
- **Project:** ao criar o PR, a `preparar-pr` o adiciona ao Project em In Review (herdando Type, Priority e Size da issue) e move a issue (ou o épico) para In Review.
- **PR de épico:** inclui a atualização do `roadmap.md` (itens do épico marcados como entregues, aguardando a `main`), para o roadmap chegar à `main` junto com o código.
- **Checklist:** itens verificáveis pela skill são marcados; os que dependem de julgamento humano ficam desmarcados para você conferir.
- **Verificação local (bloqueante em repositório privado):** o PR só é criado com a etapa completa do CI local passando no commit do PR, com a árvore limpa; o relatório vai inteiro para a seção "Verificação local". Com falha, o PR só abre por autorização explícita sua, registrada no corpo com data e motivo. Correção enviada depois não exige novo CI a cada push: quando não houver mais nada a corrigir, *"atualiza o PR"* renova o relatório uma vez, antes do merge. Em repositório público, a seção registra que o CI local foi dispensado e vale o check `CI`.

## Verificação durante o trabalho

Enquanto implementam, as skills rodam só os testes ligados à mudança: os escritos agora e os que cobrem o código alterado. O CI local não roda a cada implementação. Ele pode levar dezenas de minutos e roda uma vez, antes do PR.

- Use o comando de teste do módulo com o filtro da ferramenta: `vitest related --run <arquivos>`, `jest --findRelatedTests <arquivos>`, `mvn -Dtest=<Classe> test`, `gradle test --tests <Classe>`, `dotnet test --filter <expressão>`.
- Sem filtro por arquivo, rode os testes do módulo ou da pasta tocada. Se nem isso for rápido, diga o que ficou sem rodar.
- Diga ao usuário o que foi executado. "Testes da mudança passaram" não é "tudo passou": lint, tipagem, arquitetura, suíte inteira e build são da verificação completa.

## CI local

O mesmo script na máquina e no GitHub (`11`, §2). Na máquina ele existe para economizar a cota do GitHub Actions, que só é cobrada em repositório privado; em público, o GitHub verifica tudo de graça e o CI local é dispensado.

| Momento | Repositório privado | Repositório público |
|---|---|---|
| `git commit` e `git push` | Só segredos e bloqueio de agente; o CI não roda | Igual |
| `preparar-pr`, antes de abrir o PR | Etapa `completa`, bloqueante | Dispensado |
| Documentação (`README.md` e `docs/`) | Conferida na etapa completa e em todo PR no GitHub | Igual |
| *"Atualiza o PR"*, uma vez, antes do merge | Etapa `completa`, se houve correção depois da abertura | Dispensado |
| CI do GitHub, PR para `staging` | Só o que não roda na máquina (dependency review, com Code Security); PR de bot roda a completa | Etapa completa |
| CI do GitHub, PR para `main` | Etapa completa em Linux e Windows, mais CodeQL (com Code Security) | Igual, com CodeQL |
| CI do GitHub, push do merge | `main`: só CodeQL (com Code Security). `staging`: nada | Etapa completa |

**Privado ou público?** O campo `visibilidade` do `.agents/config/ci-local.json` decide: `auto` (padrão, pode ficar ausente) pergunta ao GitHub pelo `gh`; `privado` e `publico` fixam o valor. Sem resposta do GitHub, vale privado. Para conferir: `node .agents/scripts/ci-local.mjs visibilidade`.

```bash
node .agents/scripts/ci-local.mjs rapida
node .agents/scripts/ci-local.mjs completa [--modulo <nome>] [--relatorio <arquivo>]
node .agents/scripts/ci-local.mjs documentacao
```

O que cada módulo executa está em `.agents/config/ci-local.json`, montado pela skill `configurar-kit` a partir do `04` e do `13`. Sem ele, só as verificações do próprio kit rodam. A etapa `rapida` (kit, formatação, lint e tipagem) não é chamada por ninguém: rode-a à mão quando quiser uma conferência curta. As duas verificam a pasta de trabalho: alteração não commitada entra na verificação.

A categoria `documentacao` roda o verificador da skill `documentacao-projeto`. **Erro bloqueia:** link ou âncora quebrados, comando, arquivo ou requisito inexistente, marcador em aberto (`[PREENCHER: ...]`, `[VERIFICAR: ...]`, `[DIVERGÊNCIA: ...]`, `[CAPTURA: ...]`). **Aviso não bloqueia:** documento cujas fontes mudaram, requisito ou variável que nenhum documento menciona. Sem `README.md` nem `docs/`, não há o que conferir. Quem decide atualizar documento envelhecido é você, quando a `preparar-pr` perguntar.

## Verificação de segredos

Os hooks de git do kit chamam o gitleaks (≥ 8.19, instalado em cada máquina) no terminal do usuário:

- **`pre-commit`**: o que está em staging, antes de entrar no histórico.
- **`pre-push`**: os commits que ainda não estão no remoto; pega o que passou por `--no-verify`.

Achou segredo, ou o gitleaks não está instalado → a operação é **recusada**. O valor nunca aparece na saída. Falso positivo: comentário `gitleaks:allow` na linha ou o *fingerprint* do achado em `.gitleaksignore`, sempre pela mão do usuário. Segredo que já saiu da máquina é revogado, não só apagado. O push protection do GitHub continua sendo a última barreira (`11`, §2).
