---
name: planejar-roadmap
description: "Cria ou atualiza o roadmap de implementação do projeto a partir dos requisitos e do contexto, produzindo .agents/docs/roadmap.md com fases, prioridades (P0–P3) e tamanhos (XS–XL), e cria as milestones das entregas no GitHub após a aprovação. Use SEMPRE que o usuário pedir \"planeja a implementação\", \"monta o roadmap\", \"o que construir primeiro\", \"prioriza as features\", \"planejamento do MVP\" ou, após concluir uma fase, \"atualiza o roadmap\". Produz o documento para aprovação — NÃO cria issues (isso é o Modo 3 da skill criar-issues) nem implementa nada."
metadata:
  kit-tipo: "skill"
  claude-model: "opus"
  claude-effort: "xhigh"
---

# Skill: Planejar Roadmap de Implementação

Transforma os requisitos em um **plano de implementação ordenado** — o documento vivo que responde "o que construir primeiro e por quê".

## Antes de começar — leia o contexto

1. `.agents/context/01-descricao.md` e `02-requisitos.md` — o que o MVP precisa entregar (RFs/RNFs/FNCs).
2. `03-arquitetura.md` e `04-tech-stack.md` — módulos e restrições.
3. `07-decisoes-em-aberto.md` — decisões pendentes são **fontes de risco** a atacar cedo.
4. Se `.agents/docs/roadmap.md` já existir, este é um **ciclo de atualização** (ver abaixo), não uma criação.

## Regras de planejamento

- **Fatiamento VERTICAL, nunca horizontal:** cada item atravessa banco → API → UI e entrega um comportamento completo e testável ("usuário cria e vê uma tarefa" inteiro, ainda que mínimo). PROIBIDO fatiar por camada técnica ("todos os models, depois todas as APIs") — isso adia o primeiro comportamento funcionando para o fim.
- **Priorização por 3 critérios combinados:**
  1. *Dependência técnica* — o que destrava o resto vem antes (ex.: auth antes do que exige usuário logado).
  2. *Risco/incerteza primeiro* — itens que podem invalidar o design (integração incerta, decisão do `07`) entram cedo, enquanto mudar é barato.
  3. *Valor para o MVP* — o caminho crítico do usuário antes dos nice-to-have.
- **Dependência de design:** item com UI tem como pré-condição a **entrega de design pronta na fonte declarada no `10-design-system.md`**. Registre em "Depende de:"; se o design ainda não existe, sinalize no item ("aguardando design") para o usuário produzi-lo antes da fase chegar — evita fase P0 travada.
- **Milestone (entrega):** agrupe as fases em **entregas reconhecíveis** (`MVP`, `Beta fechado`, `v1 pública`) — uma milestone pode cobrir várias fases, e não há nível hierárquico novo. Cada fase declara a que entrega pertence. **Quem cria as milestones é esta skill, depois que o roadmap é aprovado** (ver "Milestones no GitHub"); a `criar-issues` só as atribui. Pergunte, para cada entrega, se há **data de entrega** real — é opcional e só entra com compromisso de verdade.
- **Rastreabilidade:** cada item referencia os **RFs/RNs/FNCs** do `02` que cobre. Todo RF do MVP deve aparecer em alguma fase (ou ser explicitamente adiado, com justificativa).
- **RN não vira fase própria** — ela viaja junto do RF que restringe. Mas confira o inverso: RN que restringe RFs de **fases diferentes** precisa ser implementada na primeira delas, senão a fase inicial entrega um caminho que viola a regra. Sinalize esse caso no item.
- **Áreas tocadas (sempre):** cada item declara as **áreas** que vai alterar — módulo de domínio, entidades do schema, registros centrais (rotas, módulos, DI, barril), i18n, configuração compartilhada. Na fase de planejamento não se sabe o arquivo exato, mas num projeto modular **área ≈ diretório**, e isso basta para prever a maior parte da contenção. Solo, isso custa uma linha e deixa o roadmap pronto para quando entrar mais gente.
- **Dependência lógica ≠ contenção de merge.** "Depende de" captura só a primeira: B precisa de A pronto. Dois itens logicamente independentes ainda conflitam toda vez se tocam as mesmas áreas — e as fatias verticais, por atravessarem banco → API → UI, **amplificam** isso: três pessoas em três fatias estão mexendo nas mesmas camadas compartilhadas.
- **[EQUIPE] Trilhas:** organize cada fase detalhada em **trilhas** — grupos de itens que podem avançar **em paralelo** sem disputar área.
  - Itens que compartilham área vão **na mesma trilha** (sequenciais, idealmente com a mesma pessoa).
  - Trilhas diferentes **não compartilham área** — é o que as torna paralelizáveis.
  - Área que **toda** trilha precisa tocar (tipicamente o schema do banco ou o registro de rotas) é **ponto de contenção**: liste-o na fase e decida uma das saídas — (a) um item preparatório no começo da fase faz a alteração compartilhada de uma vez (ex.: todas as entidades da fase no schema), e as trilhas partem dele; ou (b) sequencie as trilhas nesse ponto, com ordem de merge explícita.
  - Mais trilhas não é melhor: o número útil é o de pessoas disponíveis, e forçar paralelismo onde a área é compartilhada só troca espera por conflito.
  - Trilha define **quem**; a `criar-issues` atribui as issues de uma trilha à mesma pessoa.
- **Sem estimativas de calendário.** Use as convenções do GitHub Projects:
  - **Priority:** `P0` (crítica: bloqueia o release ou o MVP) · `P1` (alta: próximo ciclo) · `P2` (média: programável) · `P3` (baixa: oportunidade) — um para um com as labels `prioridade:` (`08`).
  - **Size:** `XS · S · M · L · XL` (tamanho relativo de esforço). Item `XL` é sinal de que deve ser quebrado em itens menores.
- Decisões de sequenciamento não-óbvias (por que X antes de Y) → registrar a justificativa no próprio roadmap; se for decisão arquitetural, ADR.

## Saída — `.agents/docs/roadmap.md`

```
# Roadmap de Implementação — {NOME DO PROJETO}
> Documento vivo. Atualizado ao fim de cada fase. Fonte: 02-requisitos.md.
> Última atualização: {DATA} · Fase atual: {N}

## Visão geral das fases
| Fase | Entrega (milestone) | Objetivo (comportamento entregue) | Status |

## Fase 1 — {objetivo}
**Entrega (milestone):** `{MVP | Beta fechado | ...}` (milestone #{número}, criada após a aprovação)

<!-- [EQUIPE] — omitir no modo solo -->
**Trilhas:**
| Trilha | Itens | Áreas | Responsável |
|---|---|---|---|
| T1 | {item}, {item} | módulo pedidos, schema(Pedido) | {login} |
| T2 | {item} | módulo clientes, schema(Cliente) | {login} |

**Pontos de contenção:** schema do banco/migrações (T1, T2) → resolvido por {item preparatório | ordem de merge T1 → T2}.

### {item vertical}
- **Comportamento:** o que o usuário consegue fazer ao final.
- **Cobre:** RF01, RN02, FNC002...
- **Priority:** P0 · **Size:** M
- **Áreas:** módulo {x}, schema({Entidade}), rotas, i18n
- **Trilha:** T1  <!-- [EQUIPE] -->
- **Critérios de aceite:** (viram os primeiros testes — ATDD-lite)
- **Depende de:** — / {item}
- **Risco/observações:** ...

## Fases seguintes (menos detalhadas — serão refinadas ao chegar)
## RFs adiados do MVP (com justificativa)
## Justificativas de sequenciamento
```

**[EQUIPE] Antes de apresentar o plano, confira:** duas trilhas compartilham alguma área? Se sim, ou elas viram uma trilha só, ou o ponto de contenção está listado com a saída escolhida. Trilha "paralela" que disputa área com outra é conflito agendado.

Detalhe **apenas a fase atual** por completo; fases futuras ficam em nível de objetivo — elas VÃO mudar quando a realidade das fases anteriores chegar (planejamento just-in-time, mesmo YAGNI do `06`).

## Modo de trabalho

Apresente o roadmap como **proposta para aprovação** — inclua os trade-offs de priorização que você fez, as perguntas em aberto e as **entregas (milestones) com a data, se houver**. Só grave `.agents/docs/roadmap.md` e crie milestones após o usuário aprovar.

## Milestones no GitHub (depois da aprovação)

1. Liste as existentes, abertas e fechadas (comando no `08`) — **confira pelo título** para não duplicar.
2. Para cada entrega do roadmap sem milestone: crie com o nome da entrega, a descrição (o que a entrega habilita + fases e RFs cobertos) e o `due_on`, se o usuário informou data.
3. Grave o **número** de cada milestone ao lado da entrega no `roadmap.md` (visão geral e cabeçalho da fase).
4. Entrega que mudou de nome ou de escopo no replanejamento: **edite** a milestone (`gh api -X PATCH .../milestones/{n} -f title=... -f description=...`). **Nunca apague milestone que já tem issues** — se a entrega deixou de existir, proponha para onde mover as issues, mova depois do "ok" e só então feche a milestone vazia.

## Ciclo de atualização (fase concluída)

1. Marque a fase como concluída na visão geral (cruze com o log em `.agents/log/entries/` e as issues fechadas). Se foi a **última fase da entrega**, **proponha fechar a milestone** (mostre as issues ainda abertas nela, se houver) e feche depois do "ok" (`gh api -X PATCH repos/{owner}/{repo}/milestones/{n} -f state=closed`).
2. Detalhe a próxima fase (promova de objetivo para itens completos), reavaliando prioridades com o que se aprendeu.
3. Registre o que mudou em relação ao plano anterior (e por quê) — o histórico de replanejamento é aprendizado.

## Ao concluir

Siga `.agents/context/08-convencoes-git.md`:
1. Registre a entrada (tipo `docs`) no arquivo de log da branch em `.agents/log/entries/` (ver `08`): "roadmap criado/atualizado (fase N)".
2. Texto de commit: `docs: roadmap de implementação (fase {N})`.
3. Ofereça abrir as issues da fase atual via skill `criar-issues` (Modo 3).
