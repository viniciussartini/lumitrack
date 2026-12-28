---
name: scaffold-projeto
description: "Inicializa um projeto greenfield do zero com a fundação completa. Começa por uma ENTREVISTA de arquitetura e tech stack (com opções, recomendações e trade-offs) quando 03-arquitetura.md ou 04-tech-stack.md estiverem [PREENCHER], registrando as decisões como ADRs. Use SEMPRE que o usuário pedir para \"iniciar o projeto\", \"fazer o scaffold\", \"criar a estrutura inicial\", \"montar o repositório\", \"definir a stack\", \"definir a arquitetura\" ou começar a base de uma aplicação nova. Sem linguagem padrão: C#, Java ou TypeScript (perfis do 13) são escolhidos na entrevista. Cria a estrutura por módulos de domínio, configura as ferramentas de qualidade do perfil de cada módulo (tipagem estrita, lint, formatação, regra de arquitetura), a fundação de segurança OWASP, a config segura por ambiente e o gate de CI. Não usar para features em projeto já existente (use nova-feature)."
metadata:
  kit-tipo: "skill"
  claude-model: "opus"
  claude-effort: "xhigh"
---

# Skill: Scaffold do Projeto

Estabelece a fundação de um projeto greenfield. Foco em estrutura, ferramentas e segurança, **não** em features de produto (isso é a skill `nova-feature`).

## Antes de começar: leia o contexto

1. `.agents/context/01-descricao.md`, `02-requisitos.md`, `03-arquitetura.md`, `04-tech-stack.md`: o que e como. `13-perfis-de-linguagem.md`: opções e ferramentas de cada linguagem (leia na abertura do Bloco B).
2. `.agents/context/05-security-standards.md`, `06-code-quality-standards.md`, `09-conformidade-legal.md`, `10-design-system.md` e `11-seguranca-infraestrutura.md`: as regras inegociáveis. Após definir a stack (Bloco B), leia as seções correspondentes de `12-seguranca-por-tecnologia.md` e, do `13-perfis-de-linguagem.md`, o perfil de cada linguagem escolhida.
3. `.agents/context/07-decisoes-em-aberto.md`: **pergunte** sobre cada item antes de assumir.

Se `01-descricao.md` ou `02-requisitos.md` ainda tiverem `[PREENCHER]` no lugar da descrição ou dos requisitos, **pare antes da entrevista** e ofereça preenchê-los com o usuário pela skill `documentacao-projeto` (modo concepção). Arquitetura decidida sem requisito vira retrabalho. O campo `Modo` do `01` não conta: ele é respondido no Bloco A.

## Fase 0: Entrevista de fundação (arquitetura → stack)

Se `03-arquitetura.md` (seção "Específico do projeto") ou `04-tech-stack.md` contiverem `[PREENCHER]`, conduza a entrevista antes de qualquer código. Ordem obrigatória: arquitetura primeiro, stack depois; a stack materializa a arquitetura, nunca o contrário.

**Como conduzir:** uma pergunta (ou bloco curto) por vez, com opções e uma recomendação justificada, não um questionário despejado de uma vez. Para cada resposta, explique a consequência prática ("isso significa que…"). Se o usuário não souber, recomende a opção que melhor responde ao que já foi dito na entrevista, mostrando o porquê, e siga; decisão não tomada vai para `07-decisoes-em-aberto.md`, sem travar a entrevista. A exceção é a linguagem de cada módulo, sem a qual o scaffold não começa.

### Bloco A: Arquitetura

0. **Modo de trabalho (pergunte primeiro):** solo ou equipe? Se equipe, quantas pessoas e quem revisa o quê. Registre em `01-descricao.md`. O modo ativa as regras `[EQUIPE]` (revisão obrigatória, CODEOWNERS, offboarding) em todo o kit.
1. **Domínios do negócio:** quais são os módulos (linguagem ubíqua do `01`/`02`)? Fronteiras e o que cada um possui. **Use as RNs do `02` como evidência de fronteira:** uma regra que só menciona conceitos de um módulo confirma a fronteira; uma que atravessa dois é sinal de que a fronteira está no lugar errado ou de que falta um terceiro conceito.
2. **Forma da aplicação:** só API? SPA + API? SSR? App mobile? *(Default do kit: monólito modular; SPA + API separada.)*
3. **Integrações externas:** pagamentos, e-mail, storage, terceiros: quais são obrigatórias no MVP? O produto integra IA (LLM, agente, servidor MCP próprio ou de terceiros)? Se sim, a seção "IA no produto" do `05` e as seções de IA do `12` passam a valer, e o provedor de LLM entra no inventário de operadores do `09`.
4. **Requisitos que forçam infraestrutura:** rode as perguntas de System Design já no `03` (escala real, perfil de carga, latência, tolerância a falha, trabalho assíncrono, fonte da verdade). *Sem requisito real e medido, nada de cache/fila/réplica; a trava do `03` vale aqui.*
5. **Autenticação e autorização:** quem são os atores? Papéis? Multi-tenant? Aprofunde; estes itens condicionam o front e o backend inteiros e, se não decididos, vão para o `07`:
   - **Estratégia de credencial:** sessão server-side vs. token (e, se token, onde é armazenado: cookie `HttpOnly` vs. memória). Ver `05` e `12`.
   - **Provedores externos:** login social/OIDC? Quais? Ou apenas credencial própria?
   - **MFA:** exigido? Método (TOTP, e-mail, SMS) e em quais ações.
   - **Recuperação de acesso:** fluxo e canal.
6. **Dados sensíveis e público (cruze com `09`):**
   - O sistema trata dado pessoal/sensível? Isso muda modelagem, retenção e logs.
   - **Menores (ECA Digital):** o produto é direcionado a crianças/adolescentes ou é provável que eles o usem? A pergunta não é para quem o produto foi pensado, e sim quem provavelmente vai usá-lo. A resposta ativa a seção "ECA Digital" do `09` ou a dispensa com justificativa; nos dois casos, exige ADR.
   - **Conteúdo de usuário:** o produto hospeda conteúdo publicado por usuários (posts, comentários, avaliações, anúncios)? Se sim, entra a seção do Marco Civil art. 19 do `09` (notificação, devido processo, transparência).
7. **Estilo arquitetural:** monólito simples · monólito modular · módulos deployáveis · microserviços · serverless. *Default recomendado: monólito modular*; apresente como proposta com trade-offs (tamanho e experiência da equipe, escala real, necessidade de deploy independente, custo operacional), **não como decisão pronta**. Exige ADR.
8. **Comunicação entre módulos, cross-cutting e fronteira transacional** (ver `03`): síncrona por interface, eventos ou ambos; onde moram auth/erro/log/config/flags; o que precisa ser atômico.
9. **Fonte de design (`10`):** qual ferramenta define a UI (artifact de Design do Claude, Figma, Penpot, code-first)? Onde fica a fonte (link), onde fica a cópia versionada em `.agents/design/` e como os tokens chegam ao tema. Exige ADR.

### Bloco B: Stack

Só depois do Bloco A aprovado. O kit não tem linguagem nem stack padrão. Nada é proposto como ponto de partida: cada escolha nasce das respostas do Bloco A e das restrições do usuário.

1. **Linguagem por módulo ou camada (pergunte primeiro):** apresente os perfis do `13` (C#, Java e TypeScript, em ordem alfabética e sem destaque) com o "quando costuma se encaixar" de cada um aplicado a este projeto. Pergunte as restrições antes de recomendar: experiência da equipe, sistemas legados, hospedagem exigida, bibliotecas obrigatórias do domínio, contratação. Só então recomende, citando qual resposta pesou. Frontend e backend podem ter linguagens diferentes; registre a combinação na tabela "Linguagens e perfis" do `04`. Linguagem fora dos três perfis exige escrever o perfil no `13` antes de seguir.
2. **Frameworks e ferramentas, camada por camada, dentro do perfil escolhido:** use a lista "Frameworks a apresentar" do perfil (2 a 3 opções com trade-offs) e pergunte se há restrição:
   - Framework de API · acesso a dados e migrações · banco · frontend (framework, roteamento, estado/dados, UI) · contrato entre frontend e backend · validação · auth · testes · build e gerenciador de pacotes · observabilidade · hospedagem/CI.

**Critérios de decisão a explicitar em cada escolha:** maturidade e comunidade, curva de aprendizado real do usuário, custo (inclui free tier), aderência aos padrões do kit (`05`, `06`, `09`, `13`), e (o mais esquecido) custo de saída se a escolha se provar errada.

### Saída da entrevista

1. Preencha `03-arquitetura.md` (seção "Específico do projeto"), `04-tech-stack.md` e a seção "Fonte de design do projeto" do `10-design-system.md` com as decisões.
2. Registre um ADR por decisão estruturante (linguagem de cada módulo, estilo arquitetural, forma da aplicação, banco, estratégia de credencial, ferramenta de design, aplicabilidade do ECA Digital, qualquer componente de infra além do default) em `.agents/docs/adr/`, com alternativas consideradas.
3. Jogue o que ficou indefinido em `07-decisoes-em-aberto.md`, no formato declarado lá (opções · impacto · o que falta para decidir).
4. **Só então** siga para o plano de scaffold.

## Modo de trabalho

No modo de plano da ferramenta (plan mode no Claude Code), apresente um PLANO e aguarde aprovação. O plano deve conter:
- Bibliotecas por controle (auth, hashing, validação, headers, token storage) com justificativa de 1 linha.
- Estrutura de pastas ou projetos por domínio, no estilo arquitetural decidido (convenção da linguagem: pacotes no Java, projetos da solution no C#, pastas/workspaces no TypeScript).
- Proposta de schema inicial do banco, na ferramenta de acesso a dados e migrações escolhida.
- Config de qualidade e segurança proposta.
- Sequência de implementação e suposições/perguntas.

## Entregáveis

- Estrutura de pastas por domínio (fronteiras isoladas).
- Schema inicial e primeira migração.
- Tema do frontend gerado a partir dos design tokens da fonte de design declarada (`10-design-system.md`); sem entrega de design ainda, tema mínimo marcado `TODO(design)`.
- **Ferramentas de qualidade do perfil de cada módulo** (`13`), cumprindo os requisitos do `06`: tipagem/compilação estrita com aviso como erro, lint com limites de complexidade, formatação verificada, documentação de contrato obrigatória, bloqueio de comentário de rastreabilidade (termos de `.agents/config/comentarios-proibidos.json`), pre-commit com lint, formatação e tipagem dos arquivos alterados. Com Husky, o conteúdo de `.husky/pre-commit` é aplicado pelo usuário. Entregue a linha pronta, porque o arquivo também carrega a verificação de segredos do kit e é protegido contra escrita do agente.
- **Fundação de infraestrutura conforme o `11` (itens `[P0]`):** usuário de banco sem DDL + usuário de migração separado, `sslmode=require`, seed sintético, workflows com `permissions:` mínimo e actions pinadas por SHA, secret scanning/push protection, `.env.example` sem valores reais, ambientes isolados.
- **Cadeia de suprimentos conforme o A03 do `05`, o `11` e a seção do perfil no `13`:** lockfile com instalação/restauração congelada no CI, cooldown de 3 dias onde o gerenciador suportar, scripts de instalação desligados, auditoria de dependências e versão do runtime/SDK declarada. `.github/dependabot.yml` com o ecossistema de cada perfil usado.
- **Regra de arquitetura do perfil** (`13`): direção de dependência + fronteiras entre módulos, executada como teste ou checagem no CI.
- Middlewares de segurança (authz, validação, error handler, rate limit, cabeçalhos de segurança, CORS, anti-CSRF quando houver autenticação por cookie); nomes por framework no `12`.
- Scrubbing de PII no rastreador de erro e redaction no logger (hooks por ferramenta no `12`).
- Config segura por ambiente (`.env.example` documentado; sem segredos versionados).
- **Kit configurado** pela skill `configurar-kit` ao fim do scaffold: hooks de git (se o perfil usar Husky, depois de instalá-lo), CI local e workflow, labels e GitHub Project.
- **Branches permanentes `main` e `staging`** (`08`): crie `staging` a partir de `main` no primeiro push e configure proteção nas duas.
- Gate de CI com os comandos de verificação do perfil (`13`) de cada módulo (auditoria de dependências, testes, regra de arquitetura, tipagem/compilação, lint, formatação, verificação de comentários e build) declarados no `.agents/config/ci-local.json` e executados pelo `.github/workflows/ci.yml` do kit, que chama o mesmo script na máquina e no GitHub (`13`, seção "CI local"; `11`, §2). Nada de workflow com comando próprio. Quem monta os dois é a skill `configurar-kit`, chamada no fim do scaffold.
- `README.md` do projeto com o que já é verdade (o que é, pré-requisitos, como rodar, comandos), pela skill `documentacao-projeto`; `SECURITY.md` resumindo os controles.

## Ao concluir

Siga `.agents/context/08-convencoes-git.md`:
1. Registre a entrada (tipo `scaffold`) no arquivo de log da branch em `.agents/log/entries/` (ver `08`).
2. Gere um texto de commit (Conventional Commits, ex.: `chore: scaffold inicial do projeto`) para o usuário commitar manualmente.
3. Se alguma decisão de `.agents/context/07-decisoes-em-aberto.md` foi tomada nesta execução: registre o **ADR** em `.agents/docs/adr/`, acrescente a linha no índice canônico `.agents/docs/README.md` e atualize o `07`.
4. **Onboarding:** sugira rodar a skill `onboarding` para gerar `.agents/docs/onboarding.md`, útil em equipe e também em solo (retomada futura do projeto).
5. **Fechar o ciclo com a ferramenta de design:** sugira sincronizar o design system do codebase recém-criado com a ferramenta declarada (no artifact de Design do Claude, `/design-sync` no Claude Code publica no artifact Design System), e assim os próximos designs nascem usando os componentes e tokens reais (ver `10-design-system.md`).
