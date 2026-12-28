---
name: correcao-bugs
description: "Corrige bugs e erros no código existente — comportamento incorreto, exceções, stack traces, resultados errados. Use SEMPRE que o usuário relatar \"tem um bug\", \"está dando erro\", \"não funciona\", \"comportamento errado\", \"exceção\", \"corrigir\", \"fix\" ou descrever algo que deveria funcionar e não funciona. Diferente de refatoracao: aqui o objetivo é MUDAR o comportamento (de errado para certo). Reproduz, escreve teste que falha, corrige a causa-raiz e garante ausência de regressão."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "high"
---

# Skill: Correção de Bugs

Corrige comportamento incorreto. Distinção importante: `refatoracao` preserva comportamento; correção de bug muda o comportamento (de errado para certo).

## Referência
`.agents/context/05-security-standards.md`, `06-code-quality-standards.md` e `09-conformidade-legal.md`; a correção não pode introduzir violação. Comandos de verificação: o perfil de linguagem do módulo no `13-perfis-de-linguagem.md`.

## Procedimento (test-first)
1. **Reproduza** o bug de forma determinística; entenda a causa-raiz (não trate só o sintoma).
2. **Escreva um teste que falha** capturando o comportamento errado.
3. **Corrija** de forma mínima, direcionada à causa-raiz.
4. **Garanta que o teste passa** e rode os demais testes ligados ao código corrigido (sem regressão).
5. **Verifique padrões:** sem contornar o sistema de tipos, sem fronteira de módulo violada, falha fechada mantida.

> **Antes de corrigir, cheque o `02`:** o comportamento errado viola alguma RN? Se sim, o bug não é só um defeito, é uma invariante sem teste. A correção precisa incluir o teste da RN, e vale verificar se outros caminhos (API, job, importação) violam a mesma regra; corrigir só o caminho relatado deixa os irmãos vivos.

## Definition of Done
- Teste de regressão cobrindo o bug, verde.
- Os testes ligados à mudança passam (`08`, seção "Verificação durante o trabalho"): o do bug e os que cobrem o código corrigido e quem o chama. Mostre o comando e o resultado antes de entregar o texto de commit. **Não rode o CI local** (`ci-local.mjs`): a suíte inteira roda uma vez, na `preparar-pr` ou no CI do GitHub.
- **Comentários:** funcionais: comentário de documentação da linguagem (JSDoc/TSDoc, Javadoc ou XML doc; ver `13`) em classes, funções públicas e lógica não óbvia, explicando o porquê. **Nunca** referencie issue, PR, auditoria, achado, data, autor ou número de RF/RNF/RN/FNC no comentário (`06`): rastreabilidade vive no git, nos ADRs e nas issues, e o lint e a verificação de comentários do kit (`06`) barram (`local/no-comment-req-refs` cobre RF/RN/RNF/FNC seguido de número). Releia antes de finalizar: o lint pega o padrão exato, não paráfrase. Corrigir bug é onde mais aparece `// fix da issue #N`. O comentário deve explicar a causa, não a origem do relato.

## Issue, Project e pendências

- **Ao começar:** identifique a issue: número no nome da branch (`{tipo}/{N}-...`) ou informado pelo usuário, e rode `node .agents/scripts/projeto.mjs iniciar {N}`: ela vai para In Progress e, se for a primeira sub-issue do épico, o épico também. Sem Project configurado o script avisa, e você segue.
- **Durante:** problema fora do escopo da issue segue o protocolo "Pendências fora do escopo" do `08`. Pequeno, testável, na área que a issue já toca e sem mudar contrato, schema, RN ou dependência → corrija em commit próprio e relate. Bloqueia o trabalho → corrija e relate. Falha de segurança relevante → **pare e avise**. Conflito com regra de negócio ou produto → `07`, o usuário decide. O resto vira sugestão de issue. **Nunca `TODO`.**

## Ao concluir

Siga `.agents/context/08-convencoes-git.md`:
1. Registre a entrada (tipo `fix`) no arquivo de log da branch em `.agents/log/entries/`, com o campo Pendências preenchido (corrigidas e sugeridas, ou "nenhuma").
2. Gere o texto de commit no formato do `08`: título `fix: ...` (até 150 caracteres), linha em branco, um parágrafo por mudança em texto contínuo, linha em branco entre os parágrafos e antes do rodapé `Closes #N` (ou `Refs #N`), e um texto separado para cada correção fora do escopo. O usuário commita manualmente.
3. Rode `node .agents/scripts/projeto.mjs concluir {N}`: sub-issue vai para Done; issue individual e épico seguem em In Progress até o PR (a `preparar-pr` os move para In Review).
4. **Pendências sugeridas:** apresente a lista (título, `Priority` e `Size`, e se é sub-issue do épico em curso ou issue independente) e ofereça criá-las pela `criar-issues` (status Backlog, linha `**Origem:** descoberta durante #N`), só depois da aprovação.
5. Se alguma decisão de `.agents/context/07-decisoes-em-aberto.md` foi tomada nesta execução: registre o **ADR** em `.agents/docs/adr/`, acrescente a linha no índice canônico `.agents/docs/README.md` e atualize o `07`.
