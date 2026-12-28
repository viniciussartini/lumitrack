# LumiTrack: Guia do Projeto para agentes

> Instruções de projeto para qualquer agente de código: Codex, Cursor e Antigravity leem este arquivo direto; o Claude Code o importa pelo `CLAUDE.md`. Define como trabalhar neste projeto e indexa o contexto e as skills. Tudo o que o kit sabe mora em `.agents/`, que é a fonte única.

## Como trabalhar aqui (sempre)

- **Plano antes de mudança cross-cutting** (arquitetura, segurança, novos módulos): apresente um plano e aguarde aprovação antes de escrever ou editar arquivos.
- **Pergunte antes de assumir** qualquer item de `.agents/context/07-decisoes-em-aberto.md`. Decisão tomada → registre **ADR** em `.agents/docs/adr/` (template `0000-template.md`) e, no mesmo trabalho, atualize a tabela de `.agents/docs/README.md` (**índice canônico de ADRs**), o `07` (remover o item resolvido) e o `03`/`04` se a decisão muda o que eles descrevem.
- **Ao final de toda criação/alteração:** registre a entrada no arquivo de log da branch em `.agents/log/entries/` (um arquivo por branch, nunca no `CHANGELOG.md`) e gere um texto de commit (Conventional Commits) para o usuário commitar manualmente. Ver `.agents/context/08-convencoes-git.md`.
- **Pendência fora do escopo** (bug vizinho, teste quebrado de outra área): corrija se for pequena, testável e na área que a issue já toca, em commit próprio, relatada no PR; senão, vira sugestão de issue ao fim do trabalho. Nunca `TODO`. Protocolo no `08`.
- **Skill do kit tem precedência:** quando o pedido corresponder a uma skill de `.agents/skills/`, leia o `SKILL.md` dela e siga o procedimento inteiro, mesmo que a ferramenta não a tenha ativado sozinha.

## Princípios inegociáveis (valem para todo código)

**Segurança**
- Negar por padrão. Validar no servidor. Falhar fechado.
- 100% das queries parametrizadas, pelo ORM/driver do perfil; SQL cru só com parâmetros, nunca concatenando input do usuário (`12`).
- Nenhum segredo no código-fonte.
- PII nunca em log; criptografada em repouso.

**Qualidade**
- **Tipagem estrita e aviso de compilador como erro**; proibido contornar o sistema de tipos (`any` no TypeScript, tipo cru no Java, `dynamic`/`object` como escape no C#). Ferramentas de cada linguagem no `13`.
- Direção de dependência: o domínio não importa framework/infra.
- **YAGNI e KISS têm precedência**: sem abstração especulativa. Proporcionalidade é decidida pelo contexto do projeto (equipe, criticidade, dado tratado), não por ritual.
- **Comentários são funcionais**: comentário de documentação da linguagem (JSDoc/TSDoc, Javadoc ou XML doc; ver `13`) em classes, funções públicas e lógica complexa. **Proibido comentário de rastreabilidade** (issue, PR, auditoria, achado, data, autor, **número de RF/RNF/RN/FNC**); issue, PR e auditoria vivem no git, nos ADRs, no log de implementações e nas issues, e RF/RNF/RN/FNC vivem no `02-requisitos.md`, que cita o arquivo que implementa cada um, nunca o inverso (`06`).

**UI/UX**
- A interface vem da fonte de design declarada no `10`; **proibido inventar layout** quando existe design para a tela; sem design → pergunte.
- Design tokens são a autoridade sobre o tema do frontend; nada de cor/espaçamento hardcodado fora da escala.

> Detalhes completos em `.agents/context/05-security-standards.md` (segurança), `06-code-quality-standards.md` (qualidade) e `09-conformidade-legal.md` (LGPD/legislação BR). As skills referenciam esses arquivos; leia-os antes de implementar qualquer coisa que toque segurança, estrutura ou dados pessoais.

## Contexto do projeto (`.agents/context/`)

- `01-descricao.md`: o que é o projeto, problema, usuário-alvo.
- `02-requisitos.md`: RF / RNF / RN (regras de negócio) / Funcionamento. RN é invariante do negócio, vive na camada de domínio (`03`) e exige teste que falhe se removida.
- `03-arquitetura.md`: princípios do kit (fronteiras, linguagem ubíqua, DIP), contratos entre módulos, consistência, cross-cutting e visão documentada. Estilo arquitetural é decisão de projeto, definida na entrevista do `scaffold-projeto` + ADR.
- `04-tech-stack.md`: linguagem e perfil de cada módulo e stack do projeto, definidos na entrevista do `scaffold-projeto`. O kit não tem stack padrão.
- `05-security-standards.md`: OWASP Top 10:2025 + cadeia de suprimentos, autenticação (NIST SP 800-63B-4), CSRF, hardening, cliente, IA no produto, PII em observabilidade. Universal: mecanismos, sem nomes de ferramenta.
- `06-code-quality-standards.md`: modelo ISO/IEC 25010:2023, SOLID, clean code, comentários funcionais, eficiência, testes, requisitos de enforcement, código gerado por agente.
- `07-decisoes-em-aberto.md`: decisões pendentes; pergunte antes de assumir. Nasce vazio; é populado pela entrevista do `scaffold-projeto` e por features que esbarrem em escolha não feita.
- `08-convencoes-git.md`: modelo de duas branches (`main` produção / `staging` agregação; trabalho sempre a partir de `staging`; `hotfix/*` de `main` com back-merge), commits (Conventional Commits), branches (incl. `epic/`), labels de issues, milestones (uma por entrega, criadas no planejamento), GitHub Project (campos e fluxo de status), pendências fora do escopo, changelog, convenções de PR e CI local (só na `preparar-pr` e só em repositório privado; o mesmo script no GitHub), verificação durante o trabalho e verificação de segredos. O corpo do PR mora em `.github/PULL_REQUEST_TEMPLATE.md` (fonte única).
- `09-conformidade-legal.md`: LGPD + ECA Digital + legislação BR (inventário de operadores derivado do `04`, bases legais, direitos, incidentes, transferência internacional, conteúdo de usuário, radar regulatório).
- `10-design-system.md`: UI/UX: regras universais (spec é autoridade, tokens são contrato, divergência, ausência, WCAG 2.2 AA) + particularidades da ferramenta escolhida (artifact de Design do Claude, Figma, Penpot, code-first). Implementa-se a partir da cópia versionada em `.agents/design/`.
- `11-seguranca-infraestrutura.md`: banco de dados, CI/CD, deploy, ciclo de vida de segredos e ambiente de desenvolvimento com agentes de IA; ASVS 5.0 como referência de profundidade (alvo L2). Lido pelo `scaffold-projeto` e pela `auditoria-seguranca`.
- `12-seguranca-por-tecnologia.md`: catálogo de particularidades (frontend, mobile, backend, estilos de API, autenticação e credenciais (JWT, sessão, chaves de API, MFA, passkeys/WebAuthn, hash de senha, webhooks, OAuth2/OIDC), ORMs, bancos, cache, infra, serverless, analytics, pagamentos, filas, CDN/WAF, APIs de LLM e MCP). Leia só as seções do stack do `04`; é consulta sob demanda, nunca leitura integral.
- `13-perfis-de-linguagem.md`: perfis C#, Java e TypeScript: frameworks a apresentar na entrevista, tipagem estrita, documentação, lint, regra de arquitetura, validação, acesso a dados, testes, cadeia de suprimentos e comandos de verificação. Leia só os perfis do `04`.

## Skills (`.agents/skills/`)

**Planejamento**
- `planejar-roadmap`: cria/atualiza o roadmap (`.agents/docs/roadmap.md`): fatias verticais, P0 a P3, XS a XL, e agrupamento das fases em entregas (milestones), que ela cria no GitHub depois da aprovação e propõe fechar quando a última fase conclui.

**Construção**
- `scaffold-projeto`: entrevista de fundação (arquitetura → stack, com opções e trade-offs; preenche o `03` e o `04`, registra ADRs) e depois o setup do repositório greenfield.
- `nova-feature`: construir uma feature nova seguindo os padrões.
- `refatoracao`: refatorar preservando comportamento.
- `correcao-bugs`: corrigir bugs (muda o comportamento de errado para certo).

**Documentação**
- `documentacao-projeto`: escreve e atualiza o que tem leitor, com origem conferida no código. No modo concepção, valida a ideia e preenche o `01` e o `02` com o usuário; no modo registro, cuida de README, `docs/` (arquitetura, API, deploy, runbook, manual) e ADR retroativo, e aponta divergência entre requisito e código. Só a pedido; a `preparar-pr` avisa o que envelheceu.
- `onboarding`: gera `.agents/docs/onboarding.md` (setup verificado, ordem de leitura, mapa dos módulos, armadilhas, primeira tarefa).

**Fluxo Git**
- `sincronizar-branch`: traz a base (`staging`, `main` ou a do épico) para a branch atual: prevê conflito com `git merge-tree` antes de tocar em nada, sincroniza com `merge --no-commit`, resolve o trivial e escala o semântico para aprovação. Nunca commita nem rebaseia.
- `preparar-pr`: em repositório privado, roda a etapa completa do CI local (bloqueante); mapeia as alterações da branch, preenche o `.github/PULL_REQUEST_TEMPLATE.md` conforme o `08` e cria o PR pronto para revisão (exige branch publicada; push e merge continuam manuais). Com o PR aberto, *"atualiza o PR"* renova a verificação uma vez, antes do merge. Põe o PR e a issue em In Review no Project; no épico, leva a atualização do roadmap.
- `sincronizar-projeto`: reconcilia o GitHub Project com o repositório (status, campos, itens ausentes, promoção mesclada) e aplica as correções depois da aprovação.

**Kit**
- `configurar-kit`: pré-requisitos, hooks de git, labels e GitHub Project (campos e descrições); idempotente. Roda depois do scaffold, de uma migração e quando alguém clona o repositório.
- `criar-issues`: cria issues no GitHub (de um laudo de auditoria, da fase atual do roadmap ou avulsas). Decide entre épico + sub-issues (`gh issue create --parent`, exige gh ≥ 2.94.0) e issues individuais, e cria a branch (`epic/{N}-...` ou `{tipo}/{N}-...`). Todo corpo abre com `**Priority:** · **Size:**` (notação P0 a P3/XS a XL só no corpo, de onde o script preenche o Project) e toda issue leva `tipo:` + `prioridade:` como labels; atribui a milestone e põe cada item no Project em Ready ou Backlog. Sempre com aprovação em lote antes de executar.

## Auditorias e revisão (subagentes isolados)

As cinco skills abaixo têm `metadata.kit-tipo: agente`: rodam como subagente, em contexto isolado, e devolvem um laudo. Cada ferramenta tem o registro do subagente gerado a partir da skill (ver "Estrutura multi-ferramenta"). Onde a ferramenta não oferecer subagente, siga o `SKILL.md` na sessão atual respeitando as mesmas restrições.

> **Laudo é entregue, não executado.** Ao receber o resultado de qualquer agente, **pare**; não aplique correções, nem as "óbvias", antes de perguntar ao usuário o que ele quer que entre.
>
> - **Auditorias:** grave o laudo em `.agents/docs/{YYYY-MM-DD}-{tipo}-audit.md` e informe o caminho.
> - **`revisao-codigo`:** **não grava arquivo**. O laudo é publicado como comentário no PR (pelo próprio agente) e reproduzido por completo na conversa. É ali que o usuário lê. Em seguida, pergunte o que corrigir.

- `auditoria-seguranca`: OWASP 2025 (segurança técnica).
- `auditoria-conformidade`: LGPD + legislação BR.
- `auditoria-qualidade`: SOLID / clean code / fronteiras / drift de documentação.
- `revisao-codigo`: revisa o diff de uma branch/PR contra os padrões do kit, separando **BLOQUEIA** de **SUGERE**. Lado revisor; a `preparar-pr` é o lado autor.
- `auditoria-desempenho`: queries, índices, bundle, render, complexidade.

Os auditores são somente-leitura (no Claude Code e no Cursor, garantido pela configuração do subagente) e retornam o laudo como resultado, e eles não gravam arquivos.

**Protocolo pós-auditoria (executado pela conversa principal ao receber o laudo):**
1. Salvar o laudo na íntegra em `.agents/docs/{YYYY-MM-DD}-<tipo>-audit.md` (tipos: `seguranca`, `conformidade`, `qualidade`, `desempenho`).
2. Registrar no arquivo de log da branch em `.agents/log/entries/` (tipo `audit-<tipo>`).
3. Gerar texto de commit: `docs: relatório de auditoria de <tipo> {DATA}`.
4. Ofereça abrir as issues dos achados via skill `criar-issues` (rascunho em lote → aprovação do usuário → `gh issue create` com as labels do `08`).

## Guard-rails

Regras impostas deterministicamente, independentes de instrução, em três camadas: hooks de cada ferramenta (`.agents/hooks/`), hooks de git do kit (`.githooks/`, que recusam commit, merge, rebase, cherry-pick, revert e am vindos de agente, inclusive com `--no-verify`, e qualquer gravação de commit novo numa branch, e recusam o push quando ele não pula os hooks) e a proteção do servidor (branch protection, CI obrigatório). Detalhes e limites no `11`, §5.
- **Todo comando que cria commit é bloqueado**: `git commit`, `git push`, `gh pr merge`, e também os que commitam implicitamente: `git merge` (exceto `--no-commit`/`--abort`), `git rebase` (exceto `--abort`/`--quit`), `git cherry-pick`/`git revert` (exceto `-n`/`--no-commit`/`--abort`), `git pull` (exceto `--ff-only`) e `git am`; os de baixo nível (`commit-tree`, `update-ref`, `fast-import`); alias de git; e o merge ou commit pela API (`gh api` em `pulls/N/merge`, `merges`, `contents/` e `git/`). O usuário commita, faz push e mescla PRs; gere o texto do commit em vez de executar.
- **`gh pr create` é permitido**, via skill `preparar-pr`: ela exige a branch já publicada (o push continua seu) e cria o PR pronto para revisão. `gh issue create` é permitido via `criar-issues`, com aprovação. Milestones são criadas pela `planejar-roadmap` depois da aprovação do roadmap e fechadas com aprovação. O GitHub Project é atualizado pelo script `.agents/scripts/projeto.mjs`, chamado pelas skills.
- **Arquivos `.env*` são bloqueados** (exceto `.env.example`): para ferramenta de arquivo e para qualquer comando de shell que cite o arquivo. Segredos não passam pelo agente.
- **Configuração de agente, de MCP e de hook só muda por mão humana**: `.mcp.json`, `.claude/settings*.json`, `.codex/config.toml`, os registros de hooks, `.agents/hooks/`, `.githooks/`, `.git/config`, `.git/hooks/`, os hooks do kit no `.husky/`, as pastas geradas de skills e subagentes (`.claude/skills`, `.claude/agents`, `.codex/agents`, `.cursor/agents`, `.agents/agents`; mudam pelo `gerar-ponteiros`), `.vscode/tasks.json`/`settings.json`/`launch.json` e o `.gitattributes`. Vale para ferramenta de arquivo e para comando de shell. Precisa mudar? Descreva a mudança para o usuário aplicar.
- **Segredos são barrados no commit e no push** do usuário, pelo gitleaks (`08`, "Verificação de segredos"). `.gitleaks.toml` e `.gitleaksignore` só mudam por mão humana: não silencie um achado, mostre-o ao usuário.
- **Desligar uma camada é bloqueado**: `core.hooksPath`, `--no-verify`, `HUSKY=0`, remover os hooks (`.githooks/`, `.husky/`, `.git/hooks/`).
- **Criar branch é permitido** (`git checkout -b`): reversível e nada é publicado. A skill `criar-issues` cria a branch do épico/issue após aprovação.
- **Ativação de skills (Claude Code e Codex):** o hook `ativar-skills.mjs` detecta palavras-gatilho no prompt e instrui explicitamente o uso da skill correspondente, porque a ativação automática por descrição é inconsistente. Se a instrução não fizer sentido para o pedido, ignore-a e siga normalmente.

Se um hook bloquear uma ação sua, siga a orientação da mensagem; **não tente contornar**, nem reformulando o comando, nem por script intermediário. Mesmo onde o hook não alcançar (ferramenta sem hook carregado, comando que o guarda textual não reconheça), as regras acima continuam valendo.

## Estrutura multi-ferramenta

O kit é um só. Edite apenas a fonte em `.agents/`; os demais arquivos são registros finos que apontam para ela.

| O quê | Fonte (editar aqui) | Gerado ou registro por ferramenta |
|---|---|---|
| Instruções de projeto | `AGENTS.md` | `CLAUDE.md` importa `@AGENTS.md` |
| Skills e subagentes | `.agents/skills/<nome>/SKILL.md` | `.claude/skills/`, `.claude/agents/`, `.codex/agents/`, `.cursor/agents/`, `.agents/agents/`, gerados por `node .agents/scripts/gerar-ponteiros.mjs` |
| Lógica dos hooks | `.agents/hooks/*.mjs` | `.claude/settings.json`, `.codex/hooks.json`, `.cursor/hooks.json`, `.agents/hooks.json` |
| Hooks de git | `.agents/githooks/bloquear-agente.mjs` | `.githooks/` (ativado por clone: `node .agents/scripts/instalar-githooks.mjs`) |

- Arquivo com a marca **GERADO** não se edita à mão: mude a skill canônica e rode o gerador.
- `node .agents/scripts/verificar-kit.mjs` confere ponteiros, registros de hooks e caminhos; roda também no CI.
- `node --test ".agents/**/*.test.mjs"` testa os guard-rails no formato de entrada e saída de cada ferramenta, os hooks de git num repositório temporário (inclusive a verificação de segredos), o verificador de comentários, o script do Project, o CI local, a fixação de actions, a migração da v23, a atualização de versão e o gerador de ponteiros.
- `node .agents/scripts/ci-local.mjs rapida|completa` roda as verificações do projeto e do kit (`08`, seção "CI local"). **Não o rode durante a implementação:** só a `preparar-pr` o chama, e só em repositório privado; enquanto trabalha, rode os testes ligados à mudança (`08`, "Verificação durante o trabalho"); o workflow `.github/workflows/ci.yml` chama o mesmo script.

## Convenções de pastas

- `.agents/context/`: contexto do projeto (`01` a `13`).
- `.agents/skills/`: skills e procedimentos de subagente (fonte única).
- `README.md` e `docs/`: documentação do projeto para leitores (skill `documentacao-projeto`).
- `.agents/docs/`: relatórios de auditoria datados (`YYYY-MM-DD-<tipo>-audit.md`), o roadmap vivo (`roadmap.md`) e ADRs em `.agents/docs/adr/` (numerados `0001-titulo.md`).
- `.agents/design/`: entregas de design versionadas, um diretório por tela/fluxo (`{YYYY-MM-DD}-<tela>/`); a mais recente é a vigente (ver `10-design-system.md`).
- `.agents/log/entries/`: log de implementações, um arquivo por branch (`{YYYY-MM-DD}-{branch}.md`), sem conflito de merge. O `CHANGELOG.md` documenta o formato e guarda o histórico anterior, congelado.
- `.agents/hooks/`: `guard-shell.mjs`, `guard-arquivos.mjs`, `ativar-skills.mjs` e `sessao.mjs` (lógica única; `lib/protocolo.mjs` traduz o formato de cada ferramenta).
- `.githooks/` + `.agents/githooks/`: hooks de git do kit (segunda camada dos guard-rails), ativados por clone com `node .agents/scripts/instalar-githooks.mjs`.
- `.agents/scripts/`: `gerar-ponteiros.mjs`, `verificar-kit.mjs`, `verificar-comentarios.mjs`, `instalar-githooks.mjs`, `projeto.mjs` (GitHub Project), `ci-local.mjs` (CI local), `fixar-actions.mjs` (actions por SHA), `atualizar-kit.mjs` (atualização de versão) e `migrar-v23-v24.mjs` (migração da v23); os dois últimos rodados pelo usuário.
- `.agents/config/`: `comentarios-proibidos.json` (termos de comentário de rastreabilidade, fonte única), `ci-local.json` (comandos de verificação por módulo) e `github-project.json` (Project do repositório); os dois últimos criados pela `configurar-kit`.
- `.github/`: templates de issue, `PULL_REQUEST_TEMPLATE.md` (fonte única do corpo do PR), `dependabot.yml` e `workflows/ci.yml` (CI remoto, chamando o CI local).
