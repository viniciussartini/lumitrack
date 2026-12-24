# Modo registro

Documenta o que o sistema faz hoje e compara com o que foi pedido.

## 1. Levantar

Leia nesta ordem e pare quando tiver o que o documento exige:

1. Regras do projeto (`AGENTS.md`, `CLAUDE.md`), README e documentação atual
2. Descrição e requisitos (claude-kit `01` e `02`, ou equivalentes)
3. Manifestos e configuração: `package.json`, `pom.xml`, `*.csproj`, `docker-compose`, `.env.example`, CI
4. Pontos de entrada: rotas, controllers, telas, comandos, tarefas agendadas
5. Esquema e migrações do banco
6. Testes, que mostram o comportamento esperado melhor do que comentários
7. Histórico do Git e ADRs, quando o motivo de uma escolha importar

Em repositório grande, trabalhe por módulo e diga o que ficou sem ler.

**Quando as origens discordam,** o código mostra o que acontece, o requisito mostra o que foi combinado e o ADR mostra o porquê. Documento antigo e comentário são pistas a confirmar.

Você consegue ler *o que* o código faz. O *porquê* raramente está nele. Sem ADR ou mensagem de commit que explique, pergunte; motivo deduzido e apresentado como fato engana quem for mudar o sistema.

## 2. Comparar com os requisitos

Com requisitos numerados, monte `docs/rastreabilidade.md`:

| ID | Situação | Onde está | Teste | Documento |
|---|---|---|---|---|
| RF01 | Implementado | `src/auth/login.service.ts` | `login.service.spec.ts` | Manual, "Entrar no sistema" |

Situações:

| Situação | Quando usar |
|---|---|
| Implementado | Todos os critérios de aceite foram localizados no código |
| Parcial | Falta critério; diga qual |
| Divergente | O código faz algo diferente do pedido |
| Não encontrado | Não localizado. Informe onde procurou; não afirme que não existe |

Cite arquivo e função ou classe, nunca número de linha, que muda a cada edição. Requisito sem teste é informação útil: deixe a coluna com "sem teste".

RNF de desempenho ou disponibilidade não se confirma lendo código. Peça a medição ou use `[VERIFICAR: ...]`.

Liste também o caminho inverso: funcionalidade no código sem requisito correspondente. O usuário decide se ela vira requisito ou sai.

## 3. Tratar divergências

Uma por vez, em ordem de impacto:

> **RF07: exclusão de conta.** O requisito pede exclusão em até 30 dias. O código (`conta.service.ts`, `desativar`) só marca a conta como inativa. Corrijo o requisito ou isso é uma pendência de desenvolvimento?

Enquanto não houver resposta, o documento descreve o comportamento real e leva o marcador `[DIVERGÊNCIA: ...]`.

## 4. Atualizar documentação existente

- Preserve o que está certo, inclusive a voz e a organização. Reescrever tudo esconde a mudança real na revisão.
- Rode o verificador antes de começar: ele mostra o que já está quebrado e o que envelheceu.
- Para cada trecho velho, corrija, remova ou aponte para a fonte. Trecho riscado e "seção antiga" só confundem.
- Se dois documentos dizem a mesma coisa, escolha a casa da informação e troque o outro por um link.

## 5. Depois de uma funcionalidade

Atualize só o que ela afetou:

| Mudou | Atualize |
|---|---|
| Comportamento visível | Manual, changelog, rastreabilidade |
| Rota ou contrato | API |
| Tabela ou relação | Modelo de dados |
| Variável, serviço ou comando | README, `.env.example` (peça ao usuário ou à skill de desenvolvimento), deploy |
| Escolha estrutural | ADR, visão de arquitetura |
| Forma de operar ou recuperar | Runbook |
