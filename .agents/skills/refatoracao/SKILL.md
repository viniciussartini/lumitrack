---
name: refatoracao
description: "Refatora código existente preservando o comportamento, aplicando SOLID e clean code. Use SEMPRE que o usuário pedir para \"refatorar\", \"limpar\", \"melhorar a estrutura\", \"reduzir complexidade\", \"extrair\", \"renomear\" ou eliminar code smell em código que já existe, sem mudar o que ele faz. Caracteriza com testes antes, aplica os padrões e verifica que fronteiras de módulo e comportamento foram preservados. Não usar para adicionar funcionalidade nova (use nova-feature)."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "high"
---

# Skill: Refatoração de Código

Melhora a estrutura sem alterar o comportamento observável.

## Antes de começar: leia o contexto

1. `.agents/context/06-code-quality-standards.md`: alvo da refatoração (SOLID, clean code, direção de dependência), e o perfil de linguagem do módulo no `13-perfis-de-linguagem.md` (ferramentas e comandos de verificação).
2. `.agents/context/03-arquitetura.md`: fronteiras de módulo que não podem ser violadas.

## Procedimento (rede de segurança primeiro)

1. **Caracterize:** garanta que há testes cobrindo o comportamento atual. Se não houver, escreva testes de caracterização **antes** de tocar no código.
2. **Identifique o smell:** o que e por quê (função grande, dependência invertida errada, duplicação real, nome ruim).
3. **Refatore em passos pequenos**, rodando os testes a cada passo.
4. **Aplique YAGNI/KISS:** simplificar, não adicionar camadas especulativas.

## Verificação obrigatória

- Testes continuam verdes (comportamento preservado).
- Os testes ligados à mudança passam (`08`, seção "Verificação durante o trabalho"): os de caracterização e os que cobrem o código movido ou renomeado. Mostre o comando e o resultado antes de entregar o texto de commit. **Não rode o CI local** (`ci-local.mjs`): a verificação completa acontece uma vez, na `preparar-pr` ou no CI do GitHub.
- **Nenhuma fronteira nova violada** (`03`): confira os imports que você mudou. A regra de arquitetura automatizada roda na verificação completa.
- **Comentários:** funcionais: comentário de documentação da linguagem (JSDoc/TSDoc, Javadoc ou XML doc; ver `13`) em classes, funções públicas e lógica não óbvia, explicando o porquê. **Nunca** referencie issue, PR, auditoria, achado, data, autor ou número de RF/RNF/RN/FNC no comentário (`06`): rastreabilidade vive no git, nos ADRs e nas issues, e o lint e a verificação de comentários do kit (`06`) barram (`local/no-comment-req-refs` cobre RF/RN/RNF/FNC seguido de número). Releia antes de finalizar: o lint pega o padrão exato, não paráfrase. Refatoração é o momento clássico de escrever "movido conforme achado X". Não escreva.

## Issue, Project e pendências

- **Ao começar:** identifique a issue: número no nome da branch (`{tipo}/{N}-...`) ou informado pelo usuário, e rode `node .agents/scripts/projeto.mjs iniciar {N}`: ela vai para In Progress e, se for a primeira sub-issue do épico, o épico também. Sem Project configurado o script avisa, e você segue.
- **Durante:** problema fora do escopo da issue segue o protocolo "Pendências fora do escopo" do `08`. Pequeno, testável, na área que a issue já toca e sem mudar contrato, schema, RN ou dependência → corrija em commit próprio e relate. Bloqueia o trabalho → corrija e relate. Falha de segurança relevante → **pare e avise**. Conflito com regra de negócio ou produto → `07`, o usuário decide. O resto vira sugestão de issue. **Nunca `TODO`.**

## Ao concluir

Siga `.agents/context/08-convencoes-git.md`:
1. Registre a entrada (tipo `refactor`) no arquivo de log da branch em `.agents/log/entries/`, com o campo Pendências preenchido (corrigidas e sugeridas, ou "nenhuma").
2. Gere o texto de commit no formato do `08`: título `refactor: ...` (até 150 caracteres), linha em branco, um parágrafo por mudança em texto contínuo, linha em branco entre os parágrafos e antes do rodapé `Closes #N` (ou `Refs #N`), e um texto separado para cada correção fora do escopo. O usuário commita manualmente.
3. Rode `node .agents/scripts/projeto.mjs concluir {N}`: sub-issue vai para Done; issue individual e épico seguem em In Progress até o PR (a `preparar-pr` os move para In Review).
4. **Pendências sugeridas:** apresente a lista (título, `Priority` e `Size`, e se é sub-issue do épico em curso ou issue independente) e ofereça criá-las pela `criar-issues` (status Backlog, linha `**Origem:** descoberta durante #N`), só depois da aprovação.
5. Se alguma decisão de `.agents/context/07-decisoes-em-aberto.md` foi tomada nesta execução: registre o **ADR** em `.agents/docs/adr/`, acrescente a linha no índice canônico `.agents/docs/README.md` e atualize o `07`.
