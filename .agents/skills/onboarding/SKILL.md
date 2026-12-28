---
name: onboarding
description: "Gera ou atualiza .agents/docs/onboarding.md — o guia de entrada no projeto (setup verificado, ordem de leitura do contexto, mapa dos módulos, convenções que mais geram retrabalho e primeira tarefa sugerida). Use SEMPRE que o usuário pedir \"onboarding\", \"guia para novo dev\", \"documento de entrada no projeto\", \"como alguém começa aqui\" ou ao retomar um projeto parado há meses. Produz documento para aprovação — não altera código nem configuração."
metadata:
  kit-tipo: "skill"
  claude-model: "opus"
  claude-effort: "xhigh"
---

# Skill: Onboarding

Produz o guia que faz alguém sair de "clonei o repositório" até "abri meu primeiro PR" sem precisar perguntar.

> **Serve nos dois modos** (`01-descricao.md`): em equipe, é o guia de quem chega; em solo, é o guia para você mesmo daqui a seis meses, quando o que falta são os detalhes que ninguém escreveu ("como rodava o seed?").

## Contexto obrigatório

Leia todos os context files (`01` a `11`; do `12` e do `13`, só as seções do stack do `04`) e os artefatos vivos: `.agents/docs/roadmap.md`, `.agents/docs/adr/`, `.agents/log/entries/` (log de implementações), `README` do projeto, os manifestos de build (`package.json`, `pom.xml`/`build.gradle`, solution e `.csproj`, onde estão os comandos reais) e a estrutura de pastas. O onboarding é derivado desse material; não invente processo que não existe no kit.

## Princípios

- **Ordem, não volume.** Onze context files entregues de uma vez não são lidos. Sequencie: o que ler antes de tocar em código, o que ler antes do primeiro PR, o que consultar sob demanda.
- **Verificável.** Cada passo de setup termina em algo observável ("o comando de desenvolvimento sobe a aplicação na porta X e a home carrega"). Sem critério de sucesso, a pessoa não sabe se pode seguir.
- **Não duplique os context files nem a documentação do projeto** (`README.md` e `docs/`, da skill `documentacao-projeto`): aponte para eles. Duplicar cria uma segunda fonte, que envelhece.
- **Anote o que costuma travar.** Cruze com o log de implementações e as issues fechadas: onde já houve confusão, escreva a armadilha explicitamente.

## Estrutura do documento

```markdown
# Onboarding — {projeto}
> Gerado a partir de `.agents/context/`. Última atualização: {DATA} · Modo: {solo|equipe}

## 1. O que é este projeto
Problema, usuário-alvo e estado atual (fase do roadmap) — 5 linhas, do `01` e do roadmap.

## 2. Setup (do zero ao app rodando)
Pré-requisitos com versões (inclui Node.js ≥ 22 para as ferramentas do kit) · **configuração do kit na máquina** (skill `configurar-kit`, passos 1 e 2 — pré-requisitos e hooks de git —, com `instalar-githooks.mjs --verificar` (que confere também o gitleaks) e `node .agents/scripts/ci-local.mjs rapida` como critérios de sucesso) · variáveis de ambiente (a partir do `.env.example`, e **de quem pedir os valores**) · banco (subir, migrar, seed sintético) · comandos reais dos manifestos de build · **critério de sucesso de cada passo**.

## 3. Como o projeto se organiza
Mapa de pastas, módulos de domínio (`03`) e a linguagem ubíqua — os termos do negócio que aparecem no código.

## 4. O que ler, em ordem
- **Antes de tocar em código:** `AGENTS.md`, `01`, `03`.
- **Antes do primeiro PR:** `05` e `06` (o que bloqueia revisão), `08` (commits, branch, PR).
- **Antes do primeiro PR também:** `02` — em especial as **RNs**, que são as invariantes do negócio e a fonte mais comum de bug em quem chega.
- **Sob demanda:** `04` (stack), `07` (decisões em aberto), `09` (LGPD), `10` (design), `11` (infra), ADRs.

## 5. Como trabalhar aqui
**Modelo de branches** (`08`): `main` é produção, `staging` agrega o desenvolvimento, e toda branch de trabalho nasce de `staging` e volta para ela por PR; a promoção `staging` → `main` é um PR separado, e `hotfix/*` parte de `main` e exige back-merge. Fluxo: issue → branch (de `staging`) → commits → **sincronizar com frequência** (`sincronizar-branch`) → PR para `staging` → revisão → merge. Log de implementações em `.agents/log/entries/`, um arquivo por branch. **[EQUIPE]** Cada pessoa trabalha na sua trilha do roadmap; em épico compartilhado, sub-branch própria a partir da branch do épico. Guard-rails (o que o agente não faz: commit, push, merge). O que **bloqueia** revisão vs. o que é sugestão (`08`).

## 6. Armadilhas conhecidas
O que já custou tempo: pegadinhas de setup, convenções contraintuitivas, decisões que parecem erro e não são (com link para o ADR).

## 7. Primeira tarefa sugerida
Uma issue real de tamanho XS/S da fase atual, com o caminho ponta a ponta.

## 8. [EQUIPE] Quem é quem
Papéis, quem revisa o quê (`CODEOWNERS`), canais e onde ficam os acessos — sem segredos, apenas de quem pedir.
```

## Procedimento

1. Confirme o modo (`01`). Em solo, omita a seção 8 e escreva a seção 5 na segunda pessoa ("você").
2. Levante os comandos reais dos manifestos de build (scripts do `package.json`, goals/tasks do Maven/Gradle, projetos da solution .NET); nunca presuma o comando sem verificar.
3. Detecte lacunas do próprio kit: `[PREENCHER]` remanescente, `.env.example` ausente, script de seed inexistente. Reporte como lacuna em vez de inventar o conteúdo faltante.
4. Escolha a primeira tarefa entre issues abertas da fase atual (`gh issue list`), preferindo XS/S que atravessem uma fatia vertical fina.
5. **Apresente o documento para aprovação** antes de gravar.
6. Grave em `.agents/docs/onboarding.md`.

## Ao concluir

1. Registre a entrada (tipo `docs`) no arquivo de log da branch em `.agents/log/entries/` (ver `08`): "onboarding criado/atualizado".
2. Texto de commit sugerido: `docs: guia de onboarding`.
3. Lembre que o documento envelhece: revise ao mudar stack, estrutura de módulos ou fluxo de trabalho, e sempre que alguém entrar e precisar perguntar algo que deveria estar ali (esse é o melhor sinal de lacuna).
