---
name: configurar-kit
description: "Configura o kit num repositório e numa máquina: confere Node e GitHub CLI (com o escopo project), ativa os hooks de git do kit, monta o CI local (.agents/config/ci-local.json) e o workflow do GitHub a partir do 04 e do 13, fixa as actions por SHA, cria as labels do 08, configura o GitHub Project (campos Status, Priority, Size e Type, com as descrições) e roda o verificar-kit. Idempotente: pode rodar de novo a qualquer momento. Use SEMPRE que o usuário pedir \"configura o kit\", \"instala o kit\", \"configurar-kit\", \"prepara o repositório para o kit\", ao terminar o scaffold, depois de migrar o kit de versão ou quando uma pessoa nova clonar o repositório."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "medium"
---

# Skill: Configurar o kit

Deixa o repositório e a máquina prontos para o kit funcionar por inteiro. Cada passo é idempotente e diz o que já estava pronto. Pergunte antes de qualquer passo que altere o GitHub (labels, Project) ou arquivos versionados (CI local e workflow); pré-requisitos e hooks de git são seguros.

O que é por máquina (cada pessoa roda no seu clone): pré-requisitos e hooks de git. O que é por repositório (uma vez, por quem administra): CI local e workflow, labels e Project; depois disso, quem clona só roda os passos por máquina.

## 1. Pré-requisitos (por máquina)

- `node --version`: ≥ 22. Abaixo disso, pare: hooks e scripts do kit não rodam.
- `gh --version`: ≥ 2.94.0 (sub-issues nativas). `gh auth status`: autenticado e com o escopo `project` na lista de escopos do token. Sem ele, peça ao usuário que rode `gh auth refresh -s project` (abre o navegador; é interativo; o agente não roda).
- `node .agents/githooks/verificar-segredos.mjs verificar`: gitleaks ≥ 8.19, usado pelos hooks de git para barrar segredo no commit e no push. Sem ele, os commits do usuário são recusados: repasse a orientação que o comando mostra (o pacote do apt no Ubuntu 24.04 e no Mint 22 é antigo demais) e espere a instalação; quem instala é o usuário.
- `git --version`: ≥ 2.38 (previsão de conflito com `merge-tree`).

## 2. Hooks de git do kit (por máquina)

```bash
node .agents/scripts/instalar-githooks.mjs
node .agents/scripts/instalar-githooks.mjs --verificar
```

São eles que impedem commit e push de agente e procuram segredos (`pre-commit`, no que está em staging; `pre-push`, nos commits que vão sair). Nenhum deles roda o CI local.

Com Husky, o instalador acrescenta a chamada do kit nos hooks dele; mostre o diff dos arquivos `.husky/` e gere o texto de commit. Com outro gerenciador de hooks, ele não altera nada e diz o que acrescentar: repasse ao usuário.

## 3. CI local e workflow (por repositório: com aprovação)

1. Leia a tabela "Linguagens e perfis" do `04` e, do `13`, a seção "CI local: dos comandos à configuração" e o perfil de cada linguagem usada.
2. Levante os comandos reais de cada módulo nos manifestos (scripts do `package.json`, plugins do `pom.xml`/`build.gradle`, projetos da solution). Comando do perfil que o projeto ainda não tem (por exemplo, Spotless não configurado) **não entra como se existisse**: deixe a categoria ausente e liste-a como lacuna.
3. Monte o `.agents/config/ci-local.json` (um bloco por módulo, `codeql` com as linguagens do `13`) e mostre antes de gravar. Se o arquivo já existe, mostre só o diff.
4. **Visibilidade:** rode `node .agents/scripts/ci-local.mjs visibilidade`. O CI local só é exigido em repositório privado, e o padrão (`auto`) pergunta ao GitHub a cada PR; não precisa preencher nada. Grave `"visibilidade": "privado"` ou `"publico"` só se o usuário quiser fixar o valor ou se a consulta não funcionar na rede dele.
5. Depois do "ok", grave e rode `node .agents/scripts/ci-local.mjs rapida`. Falha aqui é do projeto, não da configuração: mostre e pergunte se corrige agora ou registra como pendência (`criar-issues`, modo 4).
6. No `.github/workflows/ci.yml`, insira na marca `# kit:toolchains` o *setup* de cada linguagem (linha No CI do perfil, com cache) e mostre o diff. Repositório privado: pergunte se tem GitHub Code Security. Com ele, o usuário cria a variável de repositório `KIT_CODE_SECURITY=true` (Settings → Secrets and variables → Actions → Variables); sem ele, CodeQL e dependency review ficam desligados e isso vai para o relatório final.
7. Fixe as actions por SHA: `node .agents/scripts/fixar-actions.mjs --dry-run`, mostre o resultado e, depois do "ok", rode sem `--dry-run` (exige `gh` autenticado). Confira com `--verificar`.
8. Repasse ao usuário o que é configuração do GitHub (a API não é chamada aqui): na proteção de `main` e `staging`, o único check obrigatório é `CI` (`11`, §2), e a política *Require actions to be pinned to a full-length commit SHA* em Settings → Actions → General.
9. Gere o texto de commit (`ci: configura o CI local e o workflow do kit`) com `ci-local.json` e `ci.yml`.

## 4. Labels (por repositório: com aprovação)

Mostre o bloco Bootstrap de `gh label create` da seção "Labels de Issues" do `08` e, depois do "ok", rode-o (o `--force` torna o passo idempotente: atualiza cor e descrição das que já existem).

## 5. GitHub Project (por repositório: com aprovação)

1. Se já existe `.agents/config/github-project.json`, rode `node .agents/scripts/projeto.mjs configurar --dry-run` e mostre o que mudaria. Se nada, siga para o passo 6.
2. Senão, rode `node .agents/scripts/projeto.mjs configurar` sem número: ele lista os Projects abertos do dono do repositório. **Pergunte** qual usar, ou se deve criar um (`--criar "Título"`).
3. Rode com `--dry-run` primeiro (`--numero N` ou `--criar "Título"`) e mostre o relatório. Se o Status tiver opções fora do kit (o "Todo" padrão do GitHub, por exemplo), pergunte se deve reaproveitá-las sob o nome do kit (`--renomear "Todo=Backlog"`, preserva os itens) ou mantê-las no fim da lista.
4. Depois do "ok", rode sem `--dry-run`. Repasse ao usuário o passo que a API não faz: em Settings → Workflows do Project, ligar "Item closed" → Done e "Pull request merged" → Done, e desligar "Item added to project".
5. Gere o texto de commit para `.agents/config/github-project.json` (`chore(kit): configura o GitHub Project do kit`). O arquivo é do repositório: todo mundo usa o mesmo Project.

**Repositório sem Project?** Tudo bem; pule este passo. As outras skills seguem, só não atualizam o board.

## 6. Conferir

```bash
node .agents/scripts/verificar-kit.mjs
node .agents/scripts/projeto.mjs verificar      # se o Project foi configurado
```

A etapa completa do CI local não roda aqui: ela pode levar dezenas de minutos e acontece no primeiro PR. Ofereça rodá-la agora só se o usuário quiser validar os comandos.

## Ao concluir

Apresente uma tabela por passo (já estava pronto / configurado agora / pendente com o usuário) e os textos de commit gerados. Não há entrada de log de implementação: configuração do kit não é trabalho de produto.
