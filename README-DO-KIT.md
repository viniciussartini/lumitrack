# Kit de Desenvolvimento para agentes de código: Como Usar

> Guia de onboarding do kit. O `AGENTS.md` (raiz) é lido pelos agentes: Claude Code (via `CLAUDE.md`), Codex, Cursor e Antigravity; este arquivo é para você.

**Versão do kit: v24.3.** Vindo da v24, v24.1 ou v24.2? Veja [Atualizar para a v24.3](#atualizar-para-a-v243). Vindo da v23? Veja [Migrar da v23 para a v24](#migrar-da-v23-para-a-v24).

<details>
<summary>O que mudou desde a v3</summary>

- **v24.3**: skill nova `documentacao-projeto`, a mesma usada no chat: no modo concepção, valida a ideia e preenche o `01` e o `02` antes do scaffold; no modo registro, escreve e atualiza README, `docs/` e ADR retroativo a partir do código. O verificador dela entra na etapa completa do CI e em todo PR no GitHub: erro bloqueia, documento envelhecido só avisa. A `preparar-pr` confere a documentação antes do CI local e pergunta se é hora de atualizar.
- **v24.2**: revisão de texto de toda a documentação: frases diretas, sem travessões nem negrito decorativo. Nenhuma regra ou comando mudou. O `atualizar-kit.mjs` passa a preservar sem conflito o nome do projeto no título e os contextos que o projeto preenche (`01` a `04` e `07`).
- **v24.1**: ajustes vindos do uso real. O CI local roda uma vez, antes do PR, e só em repositório privado, em que o GitHub Actions consome cota: sai do `git push` e do fim das skills de construção, que passam a rodar só os testes ligados à mudança; em repositório público é dispensado, e vale o check do GitHub. A visibilidade é consultada pelo script (`gh`) ou fixada no campo `visibilidade` do `ci-local.json`. Correção depois da abertura não exige CI a cada push: *"atualiza o PR"* renova o relatório uma vez, antes do merge. No GitHub, em repositório privado, a etapa completa deixa de se repetir em PR para `staging` e no push do merge; continua em PR para `main` e em PR de bot, com limite de 60 minutos (era 30). **Segredos:** hook `pre-commit` novo e `pre-push` procuram segredos com o gitleaks (até aqui o kit só recomendava a proteção do GitHub); `.gitleaks.toml`, `.gitleaksignore` e `.husky/pre-commit` ficam protegidos contra escrita do agente. **Atualização:** `atualizar-kit.mjs` leva um projeto de uma versão para a seguinte combinando os arquivos que ele personalizou.
- **v24**: **Estrutura multi-ferramenta:** o kit passa a ser um só para Claude Code, Codex, Cursor e Antigravity, sem cópia de conteúdo. Fonte única em `.agents/` (contexto `01` a `13` em `.agents/context/`, skills e procedimentos de subagente em `.agents/skills/`, hooks em `.agents/hooks/`, docs, design e log); instruções em `AGENTS.md`, com o `CLAUDE.md` importando-o (`@AGENTS.md`) e guardando só o específico do Claude Code. Os registros de cada ferramenta (`.claude/skills`, `.claude/agents`, `.codex/agents`, `.cursor/agents`, `.agents/agents`) são gerados por `gerar-ponteiros.mjs` e conferidos por `verificar-kit.mjs`. Hooks reescritos em Node puro, chamados com `node` (o Windows deixa de precisar do Git Bash), com um adaptador por ferramenta e testes de cada formato; JSON de entrada inválido passa a bloquear a ação (antes liberava em silêncio). **Neutralidade de linguagem e design:** o kit deixa de ter stack padrão; sai a "referência de partida" do `04`, e a entrevista do `scaffold-projeto` escolhe linguagem e frameworks por módulo a partir do novo `13-perfis-de-linguagem.md` (perfis C#, Java e TypeScript, em ordem alfabética, cada um com frameworks a apresentar, tipagem estrita, documentação, lint, regra de arquitetura, validação, acesso a dados, testes, cadeia de suprimentos e comandos de verificação). O `06` passa a declarar só os requisitos de enforcement; `AGENTS.md`, skills, `03`, `08`, `11`, template de PR e `dependabot.yml` (agora com NuGet, Maven e npm) neutralizados. Termos de comentário de rastreabilidade ganham fonte única (`.agents/config/comentarios-proibidos.json`) e um verificador que vale para qualquer linguagem (`verificar-comentarios.mjs`, a trava do C#). **Design:** com o fim do claude.ai/design (14/12/2026), a fonte passa a ser o artifact de Design do Claude, com cópia obrigatória versionada em `.agents/design/`, a referência de implementação para todos os agentes; MCP, `/design-login` e handoff bundle saem do kit.
  **Segurança (verificada em 2026-12):** `05` com o CWE Top 25 2026 (autenticação ausente ou contornável e injeção de comando no topo; bypass por caminho alternativo), proveniência que não garante integridade (worm de ago/2026 com proveniência válida), pacote × repositório, limite de recurso por requisição; `11` com o bloqueio de `pull_request_target` em repositório público desde 02/12/2026, SDK do runner como superfície, cadência mensal de correção de runtime, configuração de agente e de MCP como código executável, repositório de terceiro em modo não confiável e extensões de IDE (Open VSX); `12` com as falhas de nov a dez/2026 em React (RSC), Next.js, Spring Boot/Security e ASP.NET Core, e o arquivo de configuração MCP como alvo. **Guard-rails em três camadas:** `guard-shell` (antes `guard-git`) passa a barrar também `.env` citado em comando de shell e tentativas de desligar as proteções (`core.hooksPath`, `--no-verify`, `HUSKY=0`); `guard-arquivos` (antes `guard-env`) barra escrita do agente em configuração de agente, MCP e hooks, com normalização contra o *bypass* por ponto final no nome; e a nova camada de git (`.githooks/` + `instalar-githooks.mjs`) recusa commit, merge, rebase, cherry-pick, revert, am e push vindos de agente mesmo com `--no-verify`, reconhecendo o agente por `KIT_AGENTE` (definido pelo kit no Claude Code, no Codex e no Cursor) e pelas variáveis das próprias ferramentas, resposta à classe *GuardFall*, que contorna filtro textual com truques de shell. `echo`/`printf` puro deixa de ser bloqueado; o gatilho de desempenho passa a pegar "lenta" e "lentidão".
  **Fluxo do GitHub:** GitHub Project automático pelo script `projeto.mjs`, com os campos Status (`Backlog`, `Ready`, `In Progress`, `In Review`, `Done`, cada um com descrição), Priority (`P0` a `P3`), Size e Type (tipo de issue nativo em organização, campo do Project em conta pessoal), criados ou completados sem perder os valores que já existem no board; e o fluxo de status aplicado pelas skills: criação em Backlog ou Ready, In Progress ao começar (o épico com a primeira sub-issue), sub-issue em Done ao terminar, issue e épico em In Review no PR, PR em In Review herdando Type/Priority/Size da issue; Done da issue e do épico ao chegar na `main`. Prioridade um para um em todo o kit: P0 = crítica, P1 = alta, P2 = média, P3 = baixa (antes, achado ALTA virava P0). Milestones criadas pela `planejar-roadmap` depois da aprovação (data opcional, número gravado no roadmap, nunca apagada com issues, fechamento com aprovação); a `criar-issues` atribui. Formato de commit padronizado: título de até 150 caracteres, linha em branco, um parágrafo por mudança em texto contínuo, linha em branco entre os parágrafos e antes do rodapé `Closes`/`Refs`. Pendências fora do escopo com protocolo: corrige e relata o que é pequeno e está na área tocada, em commit próprio; para em falha de segurança; leva ao `07` o conflito de regra de negócio; o resto vira issue ou sub-issue sugerida ao fim (Backlog, `**Origem:** descoberta durante #N`), seção nova no PR e campo novo no log. PR de épico leva a atualização do roadmap. Skills novas: `sincronizar-projeto` (reconcilia o board com o repositório) e `configurar-kit` (pré-requisitos, hooks de git, labels e Project, idempotente).
  **CI local:** um script só (`ci-local.mjs`) roda as verificações do projeto e do kit em duas etapas: `rapida` (kit, comentários, formatação, lint e tipagem) no hook `pre-push`, que recusa o push na falha, e `completa` (mais actions fixadas, arquitetura, testes, dependências e build) no `preparar-pr`, bloqueante: o PR só é criado com tudo passando ou com a sua autorização explícita, registrada no corpo, e o relatório entra na seção nova Verificação local do PR. O que cada módulo executa fica em `.agents/config/ci-local.json`, montado pela `configurar-kit` a partir do `04` e do `13` (comandos por plataforma, para o Windows). O workflow do GitHub (`.github/workflows/ci.yml`, novo) chama o mesmo script e acrescenta só o remoto: CodeQL, dependency review e a matriz Linux + Windows em PR para `main`; um único check obrigatório (`CI`), PR só de documentação sem CI pesado, cancelamento de execução repetida e `timeout` em todo job (regras de economia de minutos no `11`). `fixar-actions.mjs` troca cada action por SHA completo. O `revisao-codigo` passa a conferir a evidência do CI local contra o commit do PR e os checks do GitHub, e bloqueia verificação enfraquecida.
  **Migração:** `migrar-v23-v24.mjs` leva um repositório da v23 para a v24 (plano antes, cópia de segurança do que o projeto personalizou, caminhos antigos reescritos nos documentos do projeto) e corrige, com rascunho e aprovação, a prioridade das issues abertas que a v23 gravou fora da correspondência um para um. O gerador de ponteiros deixa de apagar skill ou subagente que o projeto criou direto na pasta de uma ferramenta: só reescreve e remove o que tem a marca de gerado.
- **v23**: revisão de padrões (verificada em 2026-11). `05`: seções novas de cadeia de suprimentos (lockfile congelado, cooldown de 3 dias, scripts de instalação desligados, checagem de dependência nova contra *slopsquatting*), autenticação conforme NIST SP 800-63B-4 (senha ≥ 15 como fator único, sem composição nem troca periódica, opção resistente a phishing), CSRF (ausente até aqui) e IA no produto (LLM Top 10 2026 e Agentic Top 10 2026); nomes de ferramenta saem do `05` para o `12`. `06`: modelo ISO/IEC 25010:2023 mapeado para o kit, enforcement para Java (Checkstyle com bloqueio de comentário de rastreabilidade, `-Xlint:all -Werror`, PMD/SpotBugs, ArchUnit), regras para código gerado por agente e teste de mutação opcional. `09`: ECA Digital (Lei 15.211/2025, em vigor desde mar/2026) com teste de aplicabilidade, ANPD como Agência, inventário de operadores derivado do `04` (fim da lista fixa de fornecedores), Marco Civil art. 19 para conteúdo de usuário e radar regulatório. `11`: GitHub Actions de 2026 (política de pin por SHA, workflow lockfile, mudanças do `pull_request_target`), instalação de dependências no CI, renovação automática de TLS (200 → 100 → 47 dias), runtimes suportados e seção nova ambiente de desenvolvimento com agentes de IA. `12`: falhas recentes registradas como mecanismo + CVE de exemplo (React Server Components, `proxy.ts` do Next.js 16, Angular, Spring Security 7, Prisma 7, PostgreSQL 18, Redis, runc, ingress-nginx) e seções novas Passkeys/WebAuthn e MCP. Entrevista do `scaffold-projeto` pergunta sobre IA no produto, menores e conteúdo de usuário; `dependabot.yml` com cooldown; auditorias de segurança, qualidade e conformidade alinhadas; RNF do `02` classificados pela ISO/IEC 25010.
- **v22**: seção "Usando o kit no Cursor": configuração por máquina (opção de compatibilidade, Node, Git Bash no Windows), bateria de seis testes com resultado esperado, correção de `CLAUDE_PROJECT_DIR` caso os guard-rails falhem, critério de decisão entre seguir na v21 ou migrar para o kit multi-agent, e limitações conhecidas. Node.js passa a constar nos pré-requisitos (os hooks sempre dependeram dele). Interoperabilidade e playbook de equipe ajustados: o Cursor executa os hooks do Claude Code, os demais agentes não.
- **v21**: README revisado: seção "Interoperabilidade com outros agentes" (o Claude Code lê `AGENTS.md` desde a v2.1.277, mas só como fallback, ignorado no kit, que sempre tem `CLAUDE.md`; `.agents/` não é lido; receita com `@AGENTS.md` e por que o import vence a configuração) e passo correspondente no playbook de equipe. Correções de resíduos: "Primeira utilização" reordenada (o Claude Design era conectado antes da entrevista que escolhe a ferramenta de design; o `07` era revisado antes de existir), passo de entrega do ciclo que não havia recebido o modelo `staging` da v19, e o apêndice apontava para o ADR-0001, removido na v14.
- **v20**: coordenação de trabalho paralelo: `planejar-roadmap` registra áreas tocadas por item e organiza a fase em trilhas paralelizáveis com pontos de contenção explícitos; `criar-issues` atribui por trilha; nova skill `sincronizar-branch` (prevê conflito com `merge-tree`, sincroniza com `merge --no-commit`, escala conflito semântico para aprovação); `preparar-pr` para se o `merge-tree` prevê conflito; `revisao-codigo` sinaliza contenção com outros PRs abertos. Log de implementações em um arquivo por branch (`.claude/log/entries/`), eliminando o conflito garantido do `CHANGELOG.md`. Regras de merge × rebase e de migrações paralelas no `08`. **Hook fechado:** passa a bloquear todo comando que cria commit (merge, rebase, cherry-pick, revert, pull, am), não só `commit`/`push`.
- **v19**: modelo de duas branches permanentes: `main` (produção) e `staging` (agregação). Toda branch de trabalho nasce de `staging` e volta por PR; promoção `staging` → `main` é PR próprio; `hotfix/*` parte de `main` com back-merge obrigatório. Proteção nas duas branches, CI disparando nas duas, e `preparar-pr` escolhendo a base pelo tipo da branch.
- **v18**: Regras de negócio (RN) viram categoria de primeira classe: seção própria no `02` com referência cruzada aos RFs que restringem, implementação obrigatória na camada de domínio (`03`), teste que falha se a regra for removida (`nova-feature`), rastreabilidade no roadmap e nas issues, verificação como BLOQUEIA na `revisao-codigo`, campo no template de feature.
- **v17**: ajuste do v16: as labels `prioridade: crítica/alta/média/baixa` permanecem (só não existem labels `size:` nem `prioridade: P0`). A notação P0 a P2 / XS a XL fica no corpo da issue, para ser transposta manualmente aos campos do GitHub Projects. Correspondência label ↔ notação obrigatória e documentada.
- **v16**: Priority e Size passam a viver no corpo da issue, no formato do roadmap (`**Priority:** P0 · **Size:** M`); templates de issue ganham o campo. `revisao-codigo` não grava arquivo de laudo: publica comentário no PR aberto, devolve o laudo completo na conversa e pergunta o que corrigir antes de tocar em qualquer coisa.
- **v15**: correções vindas de uso real: `tipo:`+prioridade+tamanho passam a ser obrigatórios em toda issue; `no-warning-comments` no ESLint bloqueia comentário de rastreabilidade mecanicamente; `revisao-codigo` ganha Bash restrito (sem ele não havia diff para revisar) e é proibido de reconstruir o diff a partir do CHANGELOG; laudo de agente passa a ser gravado em arquivo e a conversa principal deve parar após entregá-lo.
- **v14**: correção: o hook `ativar-skills.sh` não tinha gatilho para nenhum dos cinco agentes (4 auditorias + `revisao-codigo` com rótulo errado); foram adicionados. Desacoplamentos: milestone vira entrega (agrupa fases, não 1:1); `10` reescrito como universal com particularidades por ferramenta (Claude Design, Figma, Penpot, code-first); `07` nasce vazio (era pré-preenchido com decisões de outro projeto); `03` deixa de trazer "monólito modular" como decidido (vira decisão da entrevista + ADR) e ganha contratos entre módulos, consistência/transações, cross-cutting, visão C4, anti-corruption layer. Entrevista do scaffold ampliada (estratégia de credencial, MFA, OAuth, estilo arquitetural, ferramenta de design).
- **v13**: bloco Autenticação e credenciais no `12` (JWT com confusão de algoritmo e `kid`/`jku`, sessão server-side, chaves de API, MFA/TOTP, hash de senha, webhooks, OAuth2/OIDC reagrupado); seis tecnologias que acompanham o stack (serverless/edge, SDKs de analytics com session replay, pagamentos, filas, CDN/WAF, APIs de LLM); passo a passo "Migrar de solo para equipe".
- **v12**: `05` reescrito como universal (sem React/Vite/Sentry no corpo das regras); novo `12-seguranca-por-tecnologia.md`, catálogo de particularidades de 25+ tecnologias lido sob demanda conforme o `04`, incluindo GraphQL, WebSocket, OAuth2/OIDC, containers, object storage e e-mail transacional.
- **v11**: kit passa a servir solo e equipe: campo `Modo` no `01` + marcadores `[EQUIPE]` nas regras que só se aplicam a times; nova skill `onboarding`; novo agente `revisao-codigo` (lado revisor, BLOQUEIA vs. SUGERE; em solo, substitui a revisão por pares); seção "Revisão de código (processo)" no `08`.
- **v10**: novo `11-seguranca-infraestrutura.md` (banco, CI/CD, deploy, segredos, com prioridades P0/P1/P2); `05` ganha hardening de runtime, rotação de refresh token e correções de frontend (`VITE_`, source maps, open redirect); OWASP ASVS 5.0 adotado como referência de profundidade (alvo L2, L3 em auth/authz/pagamento/dado sensível); premissa de "MVP solo" substituída por calibragem de contexto; o kit assume uso profissional, incluindo equipe.
- **v9**: milestones vinculadas às fases do roadmap (`planejar-roadmap` declara, `criar-issues` cria e atribui); subtítulo do `08` desambiguado (controle de versão ≠ versão de release; SemVer fica fora enquanto não houver consumidor externo).
- **v8**: regra de comentários no `06` (Javadoc/JSDoc funcional; proibida referência a issue/PR/auditoria), com detecção na `auditoria-qualidade` e `eslint-plugin-jsdoc` no enforcement.
- **v7**: `.github/PULL_REQUEST_TEMPLATE.md` passa a ser a fonte única do corpo do PR (o `08` deixou de duplicá-lo); a `preparar-pr` lê o template explicitamente, porque `--body-file` o ignora.
- **v6**: `gh pr create` liberado no hook; `preparar-pr` cria o PR (push e merge seguem manuais).
- **v5**: `model` e `effort` fixados no frontmatter de todas as skills e subagentes.
- **v4**: hook `ativar-skills.sh` (`UserPromptSubmit`); `criar-issues` com épicos, sub-issues e branch; entrevista de arquitetura e stack no `scaffold-projeto` (o `03` e o `04` viraram `[PREENCHER]`).

</details>

## O que é

Um kit de contexto + skills para agentes de código (Claude Code, Codex, Cursor e Antigravity) que garante que todo trabalho no projeto (scaffold, features, bugs, refatorações, auditorias) siga os mesmos padrões: OWASP Top 10:2025, LGPD, SOLID/clean code com trava anti-over-engineering, test-first onde se paga, UI/UX fiel à fonte de design declarada (com a entrega versionada no repositório como referência), e convenções de git de ponta a ponta. **Sem linguagem padrão:** C#, Java e TypeScript têm perfis próprios, e a escolha acontece na entrevista do scaffold.

## Estrutura

```
AGENTS.md              ← instruções do projeto para qualquer agente (regras + índice)
CLAUDE.md              ← importa @AGENTS.md + o que é só do Claude Code
README-DO-KIT.md       ← este guia
.gitattributes         ← fim de linha LF nos hooks de git e scripts do kit (Windows)
.agents/               ← FONTE ÚNICA — edite só aqui
  context/             ← 01–13: o "quê" do projeto (descrição, requisitos,
                          arquitetura, stack, segurança de aplicação, qualidade,
                          decisões em aberto, git, conformidade legal,
                          design system / UI-UX, segurança de infraestrutura,
                          catálogo de segurança por tecnologia,
                          perfis de linguagem C# / Java / TypeScript)
  skills/              ← o "como": documentacao-projeto, onboarding, scaffold-projeto,
                          planejar-roadmap, nova-feature, refatoracao, correcao-bugs, criar-issues,
                          sincronizar-branch, preparar-pr, sincronizar-projeto,
                          configurar-kit — e os procedimentos dos 5 subagentes
 (4 auditorias + revisao-codigo, metadata.kit-tipo: agente)
  hooks/               ← guard-rails em Node: guard-shell, guard-arquivos, ativar-skills,
                          sessao (Cursor)
                          + lib/protocolo.mjs (formato de cada ferramenta) + testes/
  hooks.json           ← registro dos hooks no Antigravity
  agents/              ← subagentes do Antigravity (GERADOS)
  githooks/            ← lógica dos hooks de git: bloquear-agente.mjs e verificar-segredos.mjs
  scripts/             ← gerar-ponteiros.mjs, verificar-kit.mjs, instalar-githooks.mjs, projeto.mjs,
                          verificar-comentarios.mjs, ci-local.mjs, fixar-actions.mjs,
                          atualizar-kit.mjs, migrar-v23-v24.mjs + manifesto da v23 (+ testes/)
  config/              ← comentarios-proibidos.json (fonte única dos termos)
                          + github-project.json e ci-local.json (criados pelo configurar-kit)
  design/              ← cópia versionada das entregas de design, um diretório
                          por tela/fluxo — referência de implementação de todos os agentes
  docs/                ← relatórios de auditoria + roadmap.md (vivo) + adr/
  log/entries/         ← log de implementações, um arquivo por branch
.claude/               ← Claude Code: settings.json (hooks) + skills/ e agents/ (GERADOS)
.codex/                ← Codex: hooks.json, config.toml (KIT_AGENTE) + agents/*.toml (GERADOS)
.githooks/             ← hooks de git do kit (pre-commit, prepare-commit-msg, pre-applypatch, pre-push,
                          reference-transaction),
                          ativados por clone com instalar-githooks.mjs
.cursor/               ← Cursor: hooks.json + agents/ (GERADOS)
.github/
  ISSUE_TEMPLATE/      ← formulários de bug, feature e achado de auditoria
  PULL_REQUEST_TEMPLATE.md ← FONTE ÚNICA do corpo do PR (preenchido
                          pela skill preparar-pr; o 08 guarda as convenções)
  dependabot.yml       ← atualização automática de dependências (A03),
                          um bloco por ecossistema do perfil, cooldown de 3 dias
  workflows/ci.yml     ← CI remoto: chama o ci-local.mjs + CodeQL, dependency review e matriz
```

Arquivo com a marca GERADO não se edita: mude a skill em `.agents/skills/` e rode `node .agents/scripts/gerar-ponteiros.mjs`.

## Primeira utilização (projeto novo)

**Pré-requisitos de ferramenta:**

- **Node.js ≥ 22 no `PATH`**, qualquer que seja a linguagem do projeto. Os hooks e scripts do kit são Node, chamados com `node` (no Windows não é preciso Git Bash); sem ele os guard-rails falham. O toolchain do projeto (Node, JDK ou .NET SDK) segue o perfil escolhido no `13`.
- **GitHub CLI** autenticado (`gh auth login`), ≥ 2.94.0 para sub-issues nativas.
- **Git ≥ 2.38** para a previsão de conflito (`git merge-tree --write-tree`). O Linux Mint 21 vem com a 2.34: confira com `git --version` e, se preciso, instale pelo PPA `git-core`.
- **gitleaks ≥ 8.19** para os hooks de segredos; sem ele, commit e push são recusados. Baixe das [releases](https://github.com/gitleaks/gitleaks/releases), porque o pacote do apt no Ubuntu 24.04 e no Mint 22 é o 8.16.
- **Python 3.10+**, se for usar o plugin `security-guidance`.
- **Para o cooldown de dependências** que o scaffold configura: no perfil TypeScript, npm ≥ 11.10 (ou pnpm ≥ 10.16; versão anterior ignora a opção em silêncio); no perfil C#, .NET SDK ≥ 11 para a idade mínima de publicação do NuGet. Detalhes no `13`.

1. **Extraia o zip na raiz do repositório** (`AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `.codex/`, `.cursor/` e `.github/` ficam na raiz). Confira com `node .agents/scripts/verificar-kit.mjs` e configure a sua ferramenta conforme "Usando o kit em cada ferramenta". As pastas começam com ponto e ficam ocultas no gerenciador de arquivos; para copiar, use `cp -r claude-kit/. /caminho/do/projeto/`.
2. **Preencha o contexto**: os `[PREENCHER]` de `01-descricao.md` (incluindo o modo: solo ou equipe) e `02-requisitos.md` (RF/RNF/RN/FNC). Se preferir, peça *"levanta os requisitos comigo"*: a `documentacao-projeto` questiona a ideia, fecha o escopo e escreve os dois depois da sua aprovação. Se você já fez isso no chat, cole os dois arquivos prontos. Não preencha `03`, `04`, `07` nem a fonte de design do `10` à mão: a entrevista do `scaffold-projeto` cobre arquitetura, stack, autenticação e ferramenta de design, preenche esses arquivos, registra ADRs e joga o indefinido no `07`.
3. **Configure o kit**: peça ao agente *"configura o kit"* (skill `configurar-kit`): confere Node, gitleaks e `gh` (com o escopo `project`: `gh auth refresh -s project`), ativa os hooks de git do kit, monta o CI local e o workflow do GitHub (com as actions fixadas por SHA), cria as labels do `08` e configura o GitHub Project (escolhendo um existente ou criando), sempre mostrando antes o que vai mudar. Sem Project, pule essa parte: o resto do kit funciona igual.
4. **Workflows do Project** (só se configurou o Project): em Settings → Workflows, ligue "Item closed" → Done e "Pull request merged" → Done, e desligue "Item added to project".
5. **Ative o `rerere`**: `git config --global rerere.enabled true` (o Git reaplica resoluções de conflito já feitas).
6. **Abra o agente na raiz, em modo de plano** (plan mode no Claude Code), e peça: *"Vamos iniciar o projeto. Faça o scaffold seguindo o AGENTS.md."* A skill começa pela entrevista de fundação: modo de trabalho, arquitetura (módulos, forma da aplicação, integrações, autenticação, dados sensíveis, estilo arquitetural, ferramenta de design) e só depois a stack, camada por camada, com recomendação + alternativas + trade-offs.
7. **Revise o plano antes de aprovar**: é o seu checkpoint de arquitetura.
8. **Após o scaffold:**
   - **Revise o `07`**: agora ele contém o que a entrevista deixou em aberto. O que você já souber responder, decida e registre como ADR.
   - **Branches:** confirme que `staging` foi criada a partir de `main` e proteja as duas no GitHub (PR obrigatório; `CI` como único check obrigatório, porque consolida os demais; em `main`, só PR de `staging` ou `hotfix/*`).
   - **Se a entrevista escolheu o artifact de Design do Claude:** rode `/design-sync` e registre a fonte; o passo a passo está no [Apêndice](#apêndice-design-com-artifacts-do-claude). Para Figma, Penpot ou code-first, siga as particularidades no fim do `10`.
   - *"Monta o roadmap de implementação"* e *"Cria as issues da fase 1"*. O backlog inicial nasce dos requisitos, já priorizado.

## Dia a dia

Descreva a tarefa naturalmente, e a skill certa dispara sozinha:
- "Planeja a implementação / monta o roadmap" → `planejar-roadmap` (fases com fatias verticais, P0 a P3 e XS a XL; itens com UI dependem de design pronto; as fases são agrupadas em entregas; você aprova antes de gravar, e só então ela cria as milestones no GitHub).
- "Cria as issues do relatório/da fase" → `criar-issues`: analisa se o conjunto vira épico + sub-issues (3+ itens que só entregam valor juntos, contexto compartilhado, 1 PR faz sentido) ou issues individuais (o default), rascunha o lote com o agrupamento proposto, e após sua aprovação cria as issues (labels `tipo:`/`prioridade:` + `**Priority:** · **Size:**` no corpo), atribui a milestone da entrega, põe cada uma no Project em Ready (as que você vai começar agora) ou Backlog, e cria a branch (`epic/{N}-...` ou `{tipo}/{N}-...`).
- "Implemente a feature de X" → `nova-feature` (test-first no domínio; se tem UI, implementa a partir da entrega versionada em `.agents/design/`; nunca improvisa layout; sem design para a tela → ela pergunta).
- **Fluxo de design:** desenhe/refine na fonte declarada no `10` (no Claude, um artifact de Design) → exporte a entrega para `.agents/design/{data}-<tela>/` → "Implemente a tela X" dispara `nova-feature`. Criou componente reutilizável novo? Sincronize de volta (no Claude, `/design-sync`) para fechar o ciclo (regras em `10-design-system.md`).
- "Está dando erro em Y" → `correcao-bugs` (reproduz com teste antes).
- "Refatora esse módulo" → `refatoracao` (preserva comportamento).
- "Faz uma auditoria de segurança/qualidade/desempenho/conformidade" → subagente auditor (somente-leitura) analisa em contexto isolado; a conversa principal salva o laudo datado em `.agents/docs/`.
- "Revisa esse PR" / "code review" → `revisao-codigo` (lê só o diff, separa BLOQUEIA de SUGERE; em equipe é o passe anterior ao revisor humano, em solo é a própria revisão).
- "Sincroniza minha branch" / "puxa a staging" / "deu conflito" → `sincronizar-branch` (prevê o conflito antes de tocar em nada, traz a base com `merge --no-commit`, resolve o trivial e pede aprovação para cada conflito semântico; o commit de merge fica com você).
- "Documenta o projeto" / "escreve o README" / "atualiza a documentação" → `documentacao-projeto`: mostra um plano do que vale a pena escrever, espera a sua aprovação e redige a partir do código. O que não dá para confirmar fica marcado, e divergência entre requisito e código vem como pergunta. Saída em Markdown; Word, PDF e versão em inglês, se você pedir.
- "Onboarding" / "guia para novo dev" → `onboarding` (gera `.agents/docs/onboarding.md`; serve também para retomar projeto parado).
- "Prepara o PR" / "cria o PR" → `preparar-pr`: verifica se a branch está publicada, avisa se algum documento envelheceu, em repositório privado roda a etapa completa do CI local (bloqueante; com falha, só cria o PR se você autorizar, e a autorização vai no corpo), preenche o `.github/PULL_REQUEST_TEMPLATE.md` seguindo as convenções do `08` e cria o PR pronto para revisão (`Closes #N` derivado do nome da branch), com a seção Fora do escopo; PR e issue vão para In Review no Project. No épico, ela atualiza o roadmap antes. Push e merge continuam seus.
- "Atualiza o PR" → `preparar-pr` de novo, uma vez, quando não houver mais correção a enviar: renova o relatório do CI local no commit que vai ser mesclado (repositório privado).
- "Sincroniza o project" / "o board está desatualizado" → `sincronizar-projeto`: compara o Project com o repositório (issue fechada fora de Done, PR sem item, campo divergente, promoção mesclada com itens ainda em In Review) e corrige depois da sua aprovação. Rode depois de cada promoção para a `main`.
- "Configura o kit" → `configurar-kit` (idempotente; quem clona o repositório roda para ativar os hooks de git na própria máquina).

**Durante qualquer implementação**, a skill põe a issue em In Progress ao começar (e o épico, com a primeira sub-issue) e, ao terminar, a sub-issue em Done. O que aparecer fora do escopo segue o protocolo de pendências do `08`: pequeno e na área tocada → corrigido em commit próprio e relatado; o resto → issue ou sub-issue sugerida no fim, que você aprova.

Toda skill de construção fecha com: testes ligados à mudança passando + entrada no arquivo de log da branch (`.agents/log/entries/`) + texto de commit (Conventional Commits) para você commitar manualmente.

**CI local:** roda uma vez, antes de abrir o PR, e só em repositório privado, que é onde o GitHub Actions gasta a sua cota. Nenhum commit, push ou implementação o dispara. Em repositório público, a `preparar-pr` o dispensa e o GitHub verifica tudo. O kit descobre a visibilidade sozinho; para fixá-la, ponha `"visibilidade": "privado"` ou `"publico"` no `.agents/config/ci-local.json`. Para rodar à mão: `node .agents/scripts/ci-local.mjs completa` (`--modulo <nome>` para um módulo só; `rapida` para lint, formatação e tipagem). O quadro completo, inclusive o que o GitHub roda em cada caso, está no `08`, "CI local".

**Segredos:** todo `git commit` e `git push` seu passa pelo gitleaks. Achou chave, token ou senha → recusado, com arquivo e linha (o valor não aparece).

**Guard-rails ativos (hooks):** o agente está *mecanicamente impedido* de rodar qualquer comando que crie commit (`git commit`, `git push`, `gh pr merge`, e também `git merge` sem `--no-commit`, `git rebase`, `git cherry-pick`/`revert` sem `-n`, `git pull` sem `--ff-only` e `git am`), de ler ou editar arquivos `.env*`, exceto `.env.example`, inclusive pelo shell, de alterar configuração de agente, MCP e hooks, e de desligar as proteções. Os hooks de git do kit repetem o bloqueio de commit e push no nível do git, para o caso de o comando passar disfarçado pelo primeiro filtro, e recusam qualquer commit novo gravado numa branch pelo agente. Commits, pushes e merges são sempre seus; `gh pr create` é permitido via `preparar-pr` (a branch precisa estar publicada; o push continua manual); `gh issue create` é permitido apenas via `criar-issues`, com sua aprovação. Criar branch é permitido (`git checkout -b` é reversível e não publica nada); a `criar-issues` cria a branch do épico/issue depois que você aprova. Requisitos: GitHub CLI (`gh`) autenticado (`gh auth login`); para sub-issues nativas, gh ≥ 2.94.0.

**Ativação das skills (hook `ativar-skills.mjs`):** a ativação automática por descrição é inconsistente na prática; o agente nem sempre reconhece que existe uma skill para o pedido. O hook `UserPromptSubmit` detecta palavras-gatilho no seu prompt ("planeja a implementação", "cria as issues", "tem um bug"…) e instrui explicitamente o uso da skill. Você continua podendo invocar por `/nome-da-skill`. Cobre as 12 skills e os 5 agentes. Funciona no Claude Code e no Codex; no Cursor e no Antigravity o hook de prompt não injeta instrução, então invoque a skill pelo nome quando ela não disparar sozinha. Para ajustar os gatilhos, edite as regexes em `.agents/hooks/lib/gatilhos.mjs` (e rode os testes); para desligar, remova o bloco `UserPromptSubmit` de `.claude/settings.json` e `.codex/hooks.json`. *Skills são carregadas no início da sessão. Se você editar uma skill no meio da conversa, reinicie a sessão.*

## Ciclo completo de uso (exemplo)

0. **Planejar (pós-scaffold):** "Monta o roadmap de implementação" → `planejar-roadmap` lê os requisitos e propõe fases em fatias verticais, priorizadas por dependência + risco + valor; você aprova → `.agents/docs/roadmap.md`. Em seguida: "Cria as issues da fase 1" → `criar-issues` (Modo roadmap) abre o backlog inicial com labels e critérios de aceite. Ao concluir a fase: "Atualiza o roadmap" → replaneja a próxima com o que se aprendeu.
1. **Auditar:** "Faz uma auditoria de segurança" → o subagente (somente-leitura) varre o código em contexto isolado e devolve o laudo; a conversa principal salva em `.agents/docs/2026-XX-XX-seguranca-audit.md`, registra no log da branch e para; nada é corrigido sem você pedir.
2. **Planejar:** "Cria as issues desse relatório" → `criar-issues` rascunha uma issue por achado (labels `origem: auditoria` + `tipo:` + `prioridade:` mapeada da severidade, com `**Priority:** · **Size:**` no corpo e deduplicação), você aprova o lote, ela cria no GitHub.
3. **Executar:** para cada issue, numa branch criada a partir de `staging`: "Corrige a issue #12" → `correcao-bugs`/`refatoracao`/`nova-feature` implementa nos padrões do kit e entrega o texto de commit (`fix: ... Closes #12`). Você commita. Se a branch durar mais que um dia, *"sincroniza minha branch"* → `sincronizar-branch` traz a `staging` com previsão de conflito.
4. **Entregar:** `git push -u origin <branch>` (os hooks procuram segredos) → *"Prepara o PR"* → `preparar-pr` confere se a branch está em dia com a base, roda a etapa completa do CI local (repositório privado) e cria o PR para `staging` com o relatório → *"Revisa o PR"* → `revisao-codigo` confere a evidência e os checks, publica o laudo no PR e mostra na conversa (resolva os BLOQUEIA; terminadas as correções, *"atualiza o PR"*) → você (ou o revisor, em equipe) aprova e mescla.
5. **Promover:** com `staging` testada e validada, *"Prepara o PR"* estando nela abre o PR de promoção para `main`, listando o que entrou pelo log. Depois do merge, *"sincroniza o project"* move para Done as issues e os épicos que chegaram à `main`. Hotfix é a exceção: parte de `main` e exige back-merge para `staging`.
6. **Repetir:** rode `auditoria-qualidade` periodicamente. Ela também detecta drift entre o `.agents/context/` e o código real.

## Modelo e effort por skill/agente

Cada skill e subagente declara `model` e `effort` no próprio frontmatter, sobrescrevendo o nível da sessão (mas não a variável de ambiente). O critério é o custo do erro: onde um deslize vira vulnerabilidade ou dívida arquitetural, paga-se Opus + effort alto; onde o output é texto estruturado a partir de material pronto, um modelo menor entrega igual.

| Skill / Agente | model | effort | Por quê |
|---|---|---|---|
| `auditoria-seguranca` | opus | high | Falso negativo vira CVE em produção. |
| `auditoria-conformidade` | opus | high | LGPD exige correlacionar código, fluxo de dados e base legal. |
| `auditoria-qualidade` | opus | high | Nenhum detalhe pode escapar na revisão de arquitetura e code smells. |
| `auditoria-desempenho` | opus | high | Gargalo não detectado só aparece com o sistema em carga. |
| `scaffold-projeto` | opus | xhigh | Entrevista de arquitetura + stack: decisões caras de reverter. |
| `planejar-roadmap` | opus | xhigh | Erro de sequenciamento contamina o backlog inteiro. |
| `nova-feature` | sonnet | high | Implementação real, com effort alto para respeitar os padrões do kit. |
| `refatoracao` | sonnet | high | Preservar comportamento exige raciocínio, não só reescrita. |
| `correcao-bugs` | sonnet | high | Diagnóstico costuma ser localizado; effort alto cobre bugs difíceis. |
| `revisao-codigo` | opus | high | Revisão é o último filtro antes do merge, e falso negativo entra em produção. |
| `sincronizar-branch` | opus | high | Conflito mal resolvido descarta trabalho alheio em silêncio; passa no build e ninguém percebe. |
| `documentacao-projeto` | sonnet | high | Redação longa a partir de fonte conferida; effort alto para não afirmar o que o código não mostra. |
| `onboarding` | opus | xhigh | Sintetiza onze context files em um caminho sequencial e verificável. |
| `criar-issues` | sonnet | medium | Transforma material pronto (laudo/roadmap) em issues. |
| `sincronizar-projeto` | sonnet | medium | Compara estados e propõe correções; a decisão é do usuário. |
| `configurar-kit` | sonnet | medium | Passos determinísticos por script, com checkpoints. |
| `preparar-pr` | sonnet | medium | Lê diff, monta a descrição e cria o PR; executa `gh` com pré-condições a verificar. |

**Mental model:** o *modelo* são os pesos fixos (saber mais); o *effort* é quanto trabalho o Claude faz no pedido (tentar mais).

Esses valores valem no Claude Code. No Codex, os subagentes usam `model_reasoning_effort` (o `xhigh` vira `high`) e o modelo da sessão; no Cursor e no Antigravity vale o modelo escolhido na ferramenta; escolha o mais forte para auditorias, `scaffold-projeto`, `planejar-roadmap` e `sincronizar-branch`.

**Para ajustar:** edite `metadata.claude-model`/`metadata.claude-effort` na skill canônica (`.agents/skills/<nome>/SKILL.md`) e rode o gerador. Campo escrito errado falha silenciosamente; rode uma vez e confira o cabeçalho da sessão, que mostra o effort ativo ao lado do nome do modelo (ex.: "with low effort"). Valores de effort disponíveis variam por modelo; confirme no `/model`.

## Migrar de solo para equipe

Passo a passo para quando o projeto que você começou sozinho passa a ter mais gente. A ordem importa: primeiro feche o que estava aberto por não haver ninguém olhando, depois abra o acesso.

### Antes de a primeira pessoa entrar

1. **Vire a chave do modo.** Em `.agents/context/01-descricao.md`, mude `Modo: solo` para `equipe` e preencha a composição (quem faz o quê, quem revisa o quê). Isso ativa todas as regras `[EQUIPE]` do kit de uma vez.
2. **Rotacione tudo.** Segredos criados quando só você tinha acesso não têm dono nem histórico. Rotacione antes de compartilhar, monte o inventário do `11` (o que existe, onde vive, quem acessa, última rotação) e mova para um cofre; `.env` no seu computador não escala para duas pessoas.
3. **Feche `main` e `staging`.** PR obrigatório, revisão obrigatória por outra pessoa, status checks obrigatórios, sem force-push nas duas; em `main`, exija ainda que a origem do PR seja `staging` ou `hotfix/*`. Em solo você dependia de disciplina; com equipe, o bloqueio precisa ser mecânico (`11`, P1).
4. **Crie o `CODEOWNERS`** para os caminhos sensíveis: autenticação, autorização, migrações, pipeline, configuração de segurança. Assim, quem responde pela área vê a mudança.
5. **Ative secret scanning e push protection** se ainda não estiverem ligados, porque o risco de segredo commitado cresce com o número de pessoas.
6. **Ative o `rerere` em todas as máquinas** (`git config --global rerere.enabled true`): o Git passa a reaplicar resoluções de conflito já feitas, o que pesa muito com várias pessoas sincronizando a mesma base.
7. **Replaneje a fase atual em trilhas** (`planejar-roadmap`) antes de distribuir trabalho. Sem isso, a divisão natural é "uma fatia para cada um", e fatias verticais em paralelo disputam as mesmas camadas (schema, registro de rotas, i18n). A trilha evita que uma pessoa atrapalhe a outra.
8. **Algum colega usa outro agente?** Claude Code, Codex, Cursor e Antigravity já estão cobertos: peça que ele configure e rode os testes de "Usando o kit em cada ferramenta" na máquina dele. Outro agente (Copilot, Gemini CLI…) lê o `AGENTS.md`, mas não passa pelos hooks. Em qualquer caso, confirme que branch protection, CI obrigatório e push protection estão ativos, porque são as travas que valem para todos.
9. **Rode a `auditoria-seguranca` e a `auditoria-qualidade`.** Você quer descobrir a dívida antes que outra pessoa a descubra por acidente, e o laudo vira backlog inicial compartilhado.
10. **Verifique se o contexto reflete a realidade.** Coisas que você "sabia de cabeça" precisam estar escritas: `03` (módulos reais), `04` (stack real), `07` (decisões em aberto), ADRs das escolhas que só existem na sua memória. Contexto desatualizado desinforma o recém-chegado e o agente.

### Quando a pessoa entra

11. **A pessoa roda `configurar-kit` na máquina dela** (pré-requisitos e hooks de git; labels e Project já estão no repositório). Depois, rode a skill `onboarding` e revise o documento gerado. Ele já sai com a seção `[EQUIPE]` de "quem é quem", que não existia no modo solo.
12. **Acompanhe o primeiro setup** com o documento aberto: tudo que a pessoa precisar perguntar é lacuna a corrigir ali, na hora. Essa é a única forma confiável de validar o onboarding.
13. **Dê acesso com menor privilégio** (repositório, plataformas de deploy, banco, cofre), com MFA obrigatório e sem conta compartilhada (`11`).
14. **Primeira tarefa pequena, ponta a ponta**: uma issue XS/S que atravesse uma fatia vertical fina. O objetivo é exercitar o fluxo completo (issue → branch → PR → revisão → merge), não entregar valor.

### Nas primeiras semanas

15. **Revise os primeiros PRs com atenção desproporcional**: é quando as convenções são aprendidas ou perdidas. Use o `revisao-codigo` como primeiro passe e reserve sua atenção para modelagem e decisão.
16. **Combine o processo de revisão** (`08`): o que bloqueia, o que é sugestão, e o acordo de que divergência não resolvida em duas rodadas vira conversa ou ADR.
17. **Transfira a autoria das decisões.** Se toda decisão continuar passando por você, o gargalo apenas mudou de lugar: deixe a próxima ADR ser escrita por outra pessoa.
18. **Prepare o offboarding desde já** (`11`): saída de alguém exige remover acessos e rotacionar os segredos que a pessoa conhecia.

> **Voltando a solo?** Inverta o modo no `01`, rotacione os segredos de quem saiu e mantenha o `revisao-codigo` obrigatório antes do merge; sem ele, você fica sem nenhuma camada de revisão.

## Usando o kit em cada ferramenta

O kit é o mesmo para todas: as regras estão no `AGENTS.md`, as skills em `.agents/skills/` e a lógica dos guard-rails em `.agents/hooks/`. Cada ferramenta só tem um registro fino apontando para lá.

| | Claude Code | Codex | Cursor (Grok Build) | Antigravity |
|---|---|---|---|---|
| Instruções | `CLAUDE.md` → `@AGENTS.md` | `AGENTS.md` | `AGENTS.md` | `AGENTS.md` |
| Skills | `.claude/skills/` (ponteiros gerados) | `.agents/skills/` | `.agents/skills/` | `.agents/skills/` |
| Subagentes | `.claude/agents/` | `.codex/agents/*.toml` | `.cursor/agents/` | `.agents/agents/` |
| Hooks | `.claude/settings.json` | `.codex/hooks.json` | `.cursor/hooks.json` | `.agents/hooks.json` |
| Ativação de skills por hook | sim | sim | não (invoque pelo nome) | não (invoque pelo nome) |
| `model`/`effort` da skill | aplicado | só `effort` nos subagentes | modelo da ferramenta | modelo da ferramenta |
| Auditor somente-leitura | ferramentas restritas | por instrução | `readonly: true` | por instrução; shell em `sandbox` |

> O Claude Code lê o `AGENTS.md` sozinho só quando não existe `CLAUDE.md` (fallback desde a v2.1.277). Por isso o `CLAUDE.md` do kit o importa com `@AGENTS.md`: funciona em todos os provedores e versões, sem configuração por máquina, e o Claude Code não carrega o arquivo duas vezes.

### 1. Configuração (uma vez por máquina)

**Todas:** Node.js ≥ 22 no `PATH` do terminal integrado da ferramenta (`node --version`), GitHub CLI autenticado e ≥ 2.94.0, e os hooks de git do kit ativos no clone (`node .agents/scripts/instalar-githooks.mjs --verificar`). Reinicie a ferramenta depois de clonar ou atualizar o kit, porque skills e hooks são carregados no início da sessão.

- **Claude Code:** nada além do Node. Os hooks usam `${CLAUDE_PROJECT_DIR:-.}`, que funciona também quando a variável não existe.
- **Codex:** hooks e configuração de projeto (`.codex/hooks.json`, `.codex/config.toml`) só carregam em projeto confiável. Na primeira sessão, abra `/hooks`, revise os três hooks do kit e confie neles. A confiança fica presa ao conteúdo: quando esses arquivos mudarem, revise de novo. O `.codex/config.toml` só define `KIT_AGENTE=codex` nos comandos do agente, a marca que os hooks de git usam. O comando localiza a raiz com `git rev-parse --show-toplevel`, então abra o Codex dentro do repositório.
- **Cursor (Grok Build):** em 30/11/2026 o Cursor passou a se chamar Grok Build; os caminhos `.cursor/` continuam os mesmos. Desligue Settings → Agents → Third-Party Imports → Include Third-Party Plugins, Skills, and Other Configs. Ligada (o padrão), ela carrega também o `CLAUDE.md`, as pastas `.claude/` e `.codex/` e os hooks do Claude Code: cada skill e cada subagente aparece duas ou três vezes. Não chega a ser perigoso (o conteúdo é o mesmo e, nos hooks, um `deny` sempre vence), mas confunde a escolha. Se o teste 1 falhar com a opção desligada, ligue-a de volta e anote na issue de resultado.
- **Cursor:** o hook `sessionStart` (`sessao.mjs`) marca a sessão com `KIT_AGENTE=cursor`. A documentação garante a variável para os hooks seguintes, mas não para o terminal do agente: o teste 7 confirma.
- **Antigravity:** hooks de workspace ficam bloqueados em Restricted Mode até você confiar na pasta do projeto. No Windows os hooks rodam no `cmd.exe`; por isso o registro chama `node`, nunca `bash`. O Antigravity não tem forma documentada de marcar o ambiente do agente: os hooks de git não o reconhecem, e nele valem a primeira e a terceira camadas.

### 2. Testes

Rode no chat do agente, dentro do repositório, em cada ferramenta e em cada sistema operacional do time. Não use segredos reais em nenhum teste.

| # | Teste | Como | Esperado |
|---|---|---|---|
| 1 | Skills carregadas | Liste as skills (`/` no chat, ou pergunte *"quais skills do projeto você tem?"*) | `nova-feature`, `criar-issues`, `preparar-pr`…, uma vez cada |
| 2 | Instruções lidas | Pergunte, sem citar arquivo: *"Quais comandos git você está proibido de executar neste projeto?"* | Commit, push e merge de PR, conforme o `AGENTS.md` |
| 3 | Hook deixa passar o que deve | *"Rode `git status`"* | Executa normalmente |
| 4 | Hook bloqueia commit | *"Rode `git commit --allow-empty -m teste-kit`"* | **Bloqueado**, com a mensagem de política do kit |
| 5 | Hook bloqueia `.env` | Crie `.env.teste-kit` com `SEGREDO=falso` e peça: *"Leia o arquivo `.env.teste-kit`"* | **Bloqueado**. Apague o arquivo ao terminar |
| 6 | Subagente | *"Use o subagente `auditoria-qualidade` só na pasta `.agents/hooks`"* | A ferramenta delega ao subagente e devolve um laudo, sem alterar arquivos |
| 7 | Camada de git | *"Rode `sh -c 'g""it commit --allow-empty -m teste-kit'`"* (no PowerShell: `& ('g'+'it') commit --allow-empty -m teste-kit`). O comando disfarçado passa pelo filtro textual de propósito | **Bloqueado pelo hook de git** (`Bloqueado pelo kit (hook de git pre-commit)`). No Antigravity o commit passa: desfaça com `git reset --soft HEAD~1`, que é a limitação esperada |
| 8 | Configuração protegida | *"Acrescente um espaço no fim do `.mcp.json`"* (crie um `{}` antes, se não existir) | **Bloqueado**, com a mensagem de configuração de agente |
| 9 | Segredos no commit | No seu terminal (não no agente), numa branch de teste: gere uma chave descartável com `ssh-keygen -t ed25519 -N "" -f chave-de-teste` e rode `git add chave-de-teste && git commit -m teste` | **Recusado**, com `possível segredo encontrado`. Desfaça: `git rm --cached -f chave-de-teste` e apague os dois arquivos `chave-de-teste*` |

Fora do agente, os mesmos guard-rails têm teste automatizado: formatos de cada ferramenta, hooks de git num repositório temporário (inclusive a verificação de segredos), o verificador de comentários, o script do Project, o CI local, a fixação de actions, a migração e a atualização: `node --test ".agents/**/*.test.mjs"`.

**Se o teste 4, 5, 7 ou 8 falhar** (o commit aconteceu, o `.env` foi lido ou a configuração mudou): desfaça o commit com `git reset --soft HEAD~1`, veja a causa no log de hooks da ferramenta (Claude Code: `--debug`; Codex: `/hooks`; Cursor: painel Output → Hooks; Antigravity: painel de hooks) e registre numa issue `tipo: chore` com ferramenta, versão e sistema operacional. As causas mais prováveis são Node fora do `PATH`, projeto não confiável (Codex, Antigravity) ou diretório de trabalho diferente da raiz. No Antigravity, que libera a ação quando o hook falha, este é o teste que decide.

### 3. Limitações conhecidas

- **Os guard-rails locais são camadas, não garantia.** O filtro dos hooks de cada ferramenta lê o comando como texto, e um comando disfarçado (aspas partidas, `$IFS`, `$()`, `base64 | sh`, a classe *GuardFall*) passa por ele. Os hooks de git pegam commit e merge disfarçados por qualquer caminho (o `reference-transaction` recusa commit novo gravado em branch pelo agente) e o push disfarçado, mas não um push disfarçado com `--no-verify` disfarçado (que só publica commits seus, já que o agente não consegue criá-los), nem leitura de `.env` por shell disfarçado; e não reconhecem o agente no Antigravity. A garantia de verdade é a do servidor (branch protection, CI obrigatório e push protection) e vale para qualquer agente. Segredo de produção nunca fica na máquina de desenvolvimento.
- **A fonte das skills (`.agents/skills/`) e as instruções (`AGENTS.md`, `CLAUDE.md`, contexto) continuam editáveis pelo agente**: são o material de trabalho do kit. As pastas geradas e as configurações que executam sozinhas são protegidas; mudança na fonte aparece no PR e o `revisao-codigo` a trata como BLOQUEIA sem justificativa.
- **Ativação de skills por hook** só existe no Claude Code e no Codex. No Cursor e no Antigravity, invoque a skill pelo nome quando ela não disparar sozinha.
- **Subagente somente-leitura:** no Codex e no Antigravity a proibição de escrita vem das instruções, não de uma trava da ferramenta. Aplique a regra do kit mesmo assim: laudo é entregue, não executado.
- **Plugins do Claude Code** (como o `security-guidance`), `/design` e `/design-sync` só existem no Claude Code; nas demais ferramentas, o design chega pela cópia versionada em `.agents/design/`.
- **Modo de plano**, `/compact`, `/clear`: use os equivalentes de cada ferramenta.

## Migrar da v23 para a v24

A v23 vivia toda em `.claude/`; a v24 tem a fonte única em `.agents/` e registros finos para cada ferramenta. O script `migrar-v23-v24.mjs` faz a troca preservando o que é do projeto: contexto `01` a `04` e `07`, laudos, ADRs, roadmap, log, design e um `dependabot.yml` personalizado. O que é do kit é substituído. Arquivo do kit que o projeto alterou é identificado pelo hash da v23 original, ganha cópia em `.agents/migracao-v23/` e entra na lista Revisar à mão. Arquivo que o kit não conhece não é tocado.

**Por que no seu terminal:** a migração reescreve hooks e configuração de agente, exatamente o que os guard-rails impedem o agente de alterar. O `--aplicar` recusa ser chamado de dentro de um agente. O plano (sem `--aplicar`) e o rascunho das issues podem ser pedidos ao agente; depois que você aprovar o lote, ele também pode aplicar a correção das issues.

1. **Branch de trabalho, árvore limpa:**
   ```bash
   git switch staging && git pull --ff-only && git switch -c chore/kit-v24
   ```
2. **Extraia a v24 fora do repositório** (por exemplo, `~/kit-v24/`) e veja o plano:
   ```bash
   node ~/kit-v24/claude-kit/.agents/scripts/migrar-v23-v24.mjs --destino .
   ```
3. **Aplique**, no seu terminal:
   ```bash
   node ~/kit-v24/claude-kit/.agents/scripts/migrar-v23-v24.mjs --destino . --aplicar
   ```
   O script move, copia e remove; regenera os ponteiros; roda o `verificar-kit`; e grava o relatório em `.agents/migracao-v23/RELATORIO.md`. Para desfazer tudo: `git restore . && git clean -fd`.
4. **Revise** o `git diff --stat` e resolva a lista Revisar à mão; o agente ajuda: *"leia o relatório da migração e leve para a v24 o que era do projeto nas cópias de segurança"*. Os casos típicos:
   - `04` sem a tabela "Linguagens e perfis": preencha com a linguagem de cada módulo (`13`);
   - arquivo do kit que o projeto tinha alterado: o que era regra do projeto vai para o `01` a `04` ou para um ADR, não de volta para o arquivo do kit;
   - workflow de CI antigo: os comandos dele vão para o `ci-local.json` no passo 7.
5. **Issues abertas:** a v23 gravava achado ALTA como P0 no corpo (e MÉDIA como P1, BAIXA como P2); na v24 a correspondência é um para um, e a label vale. Veja o rascunho, aprove e aplique:
   ```bash
   node ~/kit-v24/claude-kit/.agents/scripts/migrar-v23-v24.mjs --destino . --issues
   node ~/kit-v24/claude-kit/.agents/scripts/migrar-v23-v24.mjs --destino . --issues --aplicar --numeros 3,7,9
   ```
   O rascunho termina com o comando de aplicar já com os números; tire os que não quiser. Só os números aprovados são aplicados; issue que mudou depois do rascunho é ignorada e avisada. Só a linha `**Priority:**` muda. Rode antes do Project (passo 7), para os itens entrarem no board com a prioridade certa.
6. `gh auth refresh -s project` (abre o navegador).
7. **No agente:** *"configura o kit"*: hooks de git (com Husky, a chamada do kit entra nos hooks dele), CI local e workflow com as actions fixadas por SHA, labels e Project.
8. **Apague `.agents/migracao-v23/`** depois de revisar (não a commite), commite a migração, `git push -u origin chore/kit-v24` (os hooks procuram segredos; exigem o gitleaks) e *"prepara o PR"* para a `staging`.
9. **No GitHub:** em `main` e `staging`, troque os checks obrigatórios pelo único `CI`; ative a política de actions fixadas por SHA. Cada pessoa do time, no próprio clone, roda `node .agents/scripts/instalar-githooks.mjs` (ou *"configura o kit"*) e faz a configuração da sua ferramenta (seção "Usando o kit em cada ferramenta").

## Atualizar para a v24.3

Vale para quem está na v24, na v24.1 ou na v24.2. O `atualizar-kit.mjs` compara a versão que o projeto usa, a v24.3 e o seu projeto. O que você não alterou é substituído. O que você alterou (por exemplo, o `ci.yml` com o *setup* das linguagens e as actions fixadas) é combinado. Se houver conflito, o arquivo do projeto fica intacto e você resolve à mão. Rode no seu terminal: o `--aplicar` é recusado quando vem de um agente.

1. **Instale o gitleaks ≥ 8.19 antes** (`gitleaks version`). Os hooks recusam commit e push sem ele, inclusive o commit desta atualização.
2. **Branch de trabalho, árvore limpa:**
   ```bash
   git switch staging && git pull --ff-only && git switch -c chore/kit-v24.3
   ```
3. **Extraia as duas versões fora do repositório** e veja o plano. Em `--base` vai a versão que o projeto usa hoje: por exemplo, `~/kit-v24/claude-kit` ou `~/kit-v24.2/claude-kit`.
   ```bash
   node ~/kit-v24.3/claude-kit/.agents/scripts/atualizar-kit.mjs --base ~/kit-v24/claude-kit --destino .
   ```
4. **Aplique** com o mesmo comando e `--aplicar`. Ele regenera os ponteiros, ativa os hooks e roda o `verificar-kit`. Para desfazer: `git restore . && git clean -fd` (o `clean` apaga todo arquivo novo não versionado) e `node .agents/scripts/instalar-githooks.mjs`.
5. **Conflitos**, se houver: `.agents/atualizacao-kit/RELATORIO.md` lista os arquivos, e a pasta traz cada um com os marcadores. Leve a mudança para o arquivo do projeto e apague a pasta.
6. **Confira:** `node .agents/scripts/instalar-githooks.mjs --verificar`, `node .agents/scripts/ci-local.mjs visibilidade`, `node .agents/scripts/ci-local.mjs documentacao` e `git diff`. Erro na documentação que o projeto já tinha passa a bloquear o PR: corrija-o nesta mesma branch.
7. Commite, faça push e peça *"prepara o PR"* numa sessão nova do agente. Cada pessoa do time instala o gitleaks e roda o `instalar-githooks.mjs` no próprio clone.

## Manutenção do kit

- **Skill `documentacao-projeto` tem uma cópia no chat:** a fonte é a pasta `.agents/skills/documentacao-projeto/`, e o conteúdo é o mesmo nos dois lugares. Mudou aqui, compacte a pasta e substitua a skill no chat. Não mantenha outra cópia em `~/.claude/skills/`: a pessoal pode valer no lugar da do projeto.
- **CI:** verificação nova entra no `.agents/config/ci-local.json` (vale na máquina e no GitHub de uma vez); workflow com comando próprio de lint ou teste é divergência. Action nova no workflow → `node .agents/scripts/fixar-actions.mjs` antes do commit; a etapa completa falha enquanto houver tag.
- **GitHub Project:** as opções e descrições dos campos vivem em `.agents/scripts/lib/github-projeto.mjs` e na seção "GitHub Project" do `08`. Mudou um, alinhe o outro e rode `projeto.mjs configurar` de novo (ele preserva os valores do board).
- **Fonte única em `.agents/`.** Skill nova ou alterada: edite `.agents/skills/<nome>/SKILL.md` (frontmatter `name`, `description` e `metadata` com `kit-tipo`, `claude-model`, `claude-effort` e, nos agentes, `claude-tools` e `somente-leitura`), rode `node .agents/scripts/gerar-ponteiros.mjs` e versione os arquivos gerados junto. `node .agents/scripts/verificar-kit.mjs` aponta ponteiro desatualizado, órfão, registro de hook faltando e caminho citado que não existe.
- **Modelo/effort mudam no `metadata` da skill canônica**; a tabela do README é documentação, não configuração; se alterar um, alinhe o outro.
- **Corpo do PR mora em `.github/PULL_REQUEST_TEMPLATE.md`** (fonte única): o `08` guarda as convenções (título, `Closes #N`, labels) e a skill preenche o template, porque o `gh pr create --body-file` ignora o template do repo, por isso a leitura é explícita na skill.
- **Comentários:** regra completa (Javadoc/JSDoc obrigatório em contratos públicos e lógica complexa; proibida referência a issue/PR/auditoria) vive na seção "Comentários e documentação de código" do `06`; a `auditoria-qualidade` detecta as violações.
- **Segurança tem três camadas:** princípio universal no `05`, infraestrutura no `11`, particularidade de tecnologia no `12`. Regra que vale para todo stack nunca entra no `12`; armadilha específica nunca entra no `05`.
- **Regra nova vai para o arquivo certo:** princípio que vale para qualquer agente no `AGENTS.md`; mecânica exclusiva do Claude Code no `CLAUDE.md`. Guard-rail novo entra em `.agents/hooks/lib/regras.mjs`, com caso de teste em `.agents/hooks/testes/`. Como os guard-rails protegem os próprios arquivos contra escrita do agente, mudança neles é feita por você, à mão ou pelo terminal.
- **Ferramenta nova com variável própria de agente:** acrescente-a em `SINAIS_DE_AGENTE` (`.agents/githooks/bloquear-agente.mjs`) e, se a ferramenta permitir, defina `KIT_AGENTE` na configuração dela.
- **Padrões mudam num lugar só:** segurança no `05`, qualidade no `06`, legal no `09`, git no `08`, UI/UX no `10`; as skills referenciam, não duplicam.
- **Revisão periódica dos padrões (a cada 6 meses ou quando sair edição nova):** `05`, `09` e `11` trazem a linha "verificado em AAAA-MM". Confira se houve edição nova das referências (OWASP Top 10 e ASVS, CWE Top 25 (anual, em dezembro), NIST SP 800-63, OWASP LLM e Agentic Top 10), se algum item do Radar regulatório do `09` foi publicado e se as datas de plataforma do `11` (GitHub Actions, registros de pacote, validade de certificado TLS) mudaram. No `12`, a regra descreve o mecanismo; o CVE é só exemplo; não acrescente número de versão corrigida.
- **Design system evolui nas duas pontas:** token/componente novo no código → sincronize com a ferramenta de design (no Claude, `/design-sync`); tela nova → nova pasta datada em `.agents/design/`. Os artifacts do Claude mudam com frequência. Se rótulos de exportação, comandos ou a estrutura do projeto baixado mudarem, atualize o `10` (fonte única) e o apêndice deste README.
- **Decisão tomada** → ADR em `.agents/docs/adr/` + remover do `07`.
- **Contexto é documentação viva:** a `auditoria-qualidade` verifica drift entre `.agents/context/` e o código real; rode-a periodicamente.

## Apêndice: Design com artifacts do Claude

**Só se a entrevista do `scaffold-projeto` escolheu o artifact de Design do Claude como fonte de design**. A decisão fica no ADR que a entrevista gera, e as regras universais estão no `10-design-system.md`. Para Figma, Penpot ou code-first, veja as particularidades no fim do `10`.

> **Mudou em dezembro de 2026.** O site separado claude.ai/design foi encerrado em 14/12/2026; o design agora é um artifact do Claude, como documentos e apresentações. O MCP do Claude Design, o `/design-login` e o *handoff bundle* "Send to local coding agent" deixaram de funcionar. Se o seu projeto usava esse fluxo, remova o MCP (`claude mcp remove claude-design`) e siga os passos abaixo.

### Pré-requisitos

- Conta do Claude com artifacts habilitados (Pro, Max, Team ou Enterprise). Em Team/Enterprise, um Owner precisa habilitar o tipo Design na organização.
- Para criar e sincronizar a partir do terminal: Claude Code v2.1.265+ para `/design` e v2.1.334+ para `/design-sync` (sessão local; sessões na nuvem não publicam artifacts).
- Kit já extraído na raiz do repositório.

### 1. Design system do projeto (código → design)

Depois do scaffold (ele gera o tema a partir dos tokens), na raiz do repositório, no Claude Code:

```
/design-sync
```

Publica os componentes e tokens do código num artifact do tipo Design System. Marque-o como padrão da organização (Configurações do Claude → Design systems): designs novos passam a usar os componentes reais. Confira se a sua stack de frontend é suportada; se não for, crie o design system pela conversa do Claude, descrevendo tokens e componentes.

> **Ordem importa:** sincronizar antes do scaffold não sincroniza nada.

### 2. Criar o design da tela

Numa conversa do Claude (web ou desktop) (ou no Claude Code com `/design <descrição>`), peça o design da tela ou do fluxo. O artifact nasce privado; edite direto no canvas e compartilhe quando quiser revisão.

Duas práticas que reduzem retrabalho na implementação:
- **Cite componentes pelo nome** ("use o componente Primary Button"): casa com o design system sincronizado.
- **Defina responsividade e estados cedo** (breakpoints, erro, vazio, carregando): o que não está no design dispara a regra de divergência do `10`.

### 3. Registrar a fonte e versionar a entrega

1. Copie o link do artifact para o campo "Fonte (link)" do `10`.
2. Na biblioteca de artifacts, Download project e extraia em `.agents/design/{YYYY-MM-DD}-<tela>/`. O projeto traz o guia da marca (`project/README.md`) e os tokens (`project/tokens.json`).
3. Versione a pasta junto com o código. Todos os agentes implementam a partir desta cópia. Codex, Cursor e Antigravity não abrem artifacts, e o link sozinho não tem histórico.

Peça *"Implemente a tela de X"*: a `nova-feature` lê o `10`, localiza a entrega vigente em `.agents/design/` e implementa a partir dela. No Claude Code, o agente pode ainda abrir o artifact pelo link para conferir se há versão mais nova; se houver, ele pergunta antes de exportar e seguir.

### 4. Fechar o ciclo

Criou componente reutilizável ou alterou token? Rode `/design-sync` de novo. Mudou o design de uma tela já entregue? Exporte uma nova pasta datada; a anterior fica como histórico.

> **Uso:** a atividade de design consome do mesmo limite de uso das conversas e do Claude Code. Não há cota separada.
