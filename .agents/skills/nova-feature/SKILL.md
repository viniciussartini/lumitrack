---
name: nova-feature
description: "Constrói uma feature ou módulo novo na aplicação garantindo que ele siga os mesmos paradigmas do projeto. Use SEMPRE que o usuário pedir para \"criar uma feature\", \"implementar um módulo\", \"adicionar funcionalidade\", \"construir o endpoint/tela de X\" num projeto já existente. Garante monólito modular, controles OWASP, SOLID/clean code, validação na borda, testes na pirâmide e registro no changelog. Não usar para o setup inicial (use scaffold-projeto) nem para mexer só em código já existente sem nova funcionalidade (use refatoracao)."
metadata:
  kit-tipo: "skill"
  claude-model: "sonnet"
  claude-effort: "high"
---

# Skill: Construir Nova Feature

Implementa uma feature nova **com os mesmos padrões** do resto do projeto — não improvisar.

## Antes de começar — leia o contexto

1. `.agents/context/03-arquitetura.md` — em qual módulo a feature entra; respeitar fronteiras.
2. `.agents/context/05-security-standards.md`, `06-code-quality-standards.md` e `09-conformidade-legal.md` — controles obrigatórios. **Se a feature tocar migração, pipeline, ambiente ou segredo:** também `11-seguranca-infraestrutura.md`. **Consulte `12-seguranca-por-tecnologia.md`** nas seções do stack envolvido na feature e o perfil de linguagem do módulo no `13-perfis-de-linguagem.md` (ferramentas e comandos de verificação).
3. `.agents/context/02-requisitos.md` — o **RF/FNC que esta feature atende e todas as RNs que o restringem**. Verifique também RNs que citem RFs vizinhos e que possam ser violadas por este caminho novo.
4. **Se a feature tem UI:** `.agents/context/10-design-system.md` (fonte de design declarada + regras) e a entrega de design da tela na **cópia versionada** em `.agents/design/` — nunca direto da fonte.

## Modo de trabalho

Para features que cruzam módulos ou tocam auth/dados sensíveis, use o **modo de plano** da ferramenta (plan mode no Claude Code) e aguarde aprovação. Para features pequenas e isoladas, um plano curto inline basta — mas explicite as suposições.

## Checklist de implementação

- **Estrutura:** código no módulo de domínio correto; sem importar infra no domínio (DIP).
- **Design (se há UI):** localizar a entrega de design vigente e implementar **a partir da spec** (componentes, hierarquia, tokens) — sem improvisar layout. Entrega ausente ou em conflito com padrões do kit → seguir as regras de ausência/divergência do `10-design-system.md` (perguntar, não assumir). Componente reutilizável novo ou token alterado → lembrar o usuário de sincronizar de volta com a ferramenta de design (no artifact de Design do Claude, `/design-sync` no Claude Code).
- **Validação:** schema de validação na borda, com a biblioteca do perfil (`13`), restringindo campos (allowlist); reaproveite o contrato entre frontend e backend declarado no `04` quando existir.
- **Acesso (A01):** authz server-side + checagem de ownership.
- **Injection (A05):** queries parametrizadas pelo ORM/driver do perfil; SQL cru só com parâmetros (`12`).
- **Erros (A10):** falhar fechado; mensagem genérica ao usuário.
- **PII (A09 + LGPD):** nada sensível em log; minimização.
- **Regras de negócio:** implemente cada RN aplicável **no domínio**, não no controller nem na UI (`03`). Para cada RN tocada, escreva **primeiro** o teste que falha se a regra for removida — inclusive o caso de exceção previsto na RN. Feature que atende o RF mas não cobre suas RNs está incompleta.
- **Qualidade:** tipagem estrita, sem contornar o sistema de tipos (`06`, `13`); funções pequenas; nomes reveladores.
- **Comentários:** funcionais — comentário de documentação da linguagem (JSDoc/TSDoc, Javadoc ou XML doc — `13`) em classes, funções públicas e lógica não óbvia, explicando o **porquê**. **Nunca** referencie issue, PR, auditoria, achado, data, autor ou número de RF/RNF/RN/FNC no comentário (`06`): rastreabilidade vive no git, nos ADRs e nas issues, e o lint e a verificação de comentários do kit (`06`) barram (`local/no-comment-req-refs` cobre RF/RN/RNF/FNC seguido de número) — mas releia antes de finalizar, o lint pega o padrão exato, não paráfrase.
- **Regra estendida:** ao estender uma regra (nova modalidade, novo caso, nova opção), procure no código comentários que a declaram inexistente ou "ainda não suportada" (pelo nome da regra e por trechos como "ainda não" e "só ... está implementada") e atualize-os na mesma mudança.
- **Testes (test-first no domínio):** comece pelos testes da regra de negócio, derivados dos **critérios de aceite** da issue (ATDD-lite); integração do contrato; E2E só se for fluxo crítico. UI/cola podem ser teste-depois.

## Definition of Done

- O **CI local** passa: `node .agents/scripts/ci-local.mjs completa` (ou `--modulo <nome>` durante o trabalho; a etapa `rapida` é o que o pre-push vai exigir). Mostre o resumo ao usuário antes de entregar o texto de commit; categoria não configurada é lacuna a apontar, não aprovação.
- Controles de segurança aplicáveis cobertos por teste.

## Issue, Project e pendências

- **Ao começar:** identifique a issue — número no nome da branch (`{tipo}/{N}-...`) ou informado pelo usuário — e rode `node .agents/scripts/projeto.mjs iniciar {N}`: ela vai para **In Progress** e, se for a primeira sub-issue do épico, o épico também. Sem Project configurado o script avisa, e você segue.
- **Durante:** problema fora do escopo da issue segue o protocolo **"Pendências fora do escopo"** do `08`. Pequeno, testável, na área que a issue já toca e sem mudar contrato, schema, RN ou dependência → corrija em **commit próprio** e relate. Bloqueia o trabalho → corrija e relate. Falha de segurança relevante → **pare e avise**. Conflito com regra de negócio ou produto → `07`, o usuário decide. O resto vira sugestão de issue. **Nunca `TODO`.**

## Ao concluir

Siga `.agents/context/08-convencoes-git.md`:
1. Registre a entrada (tipo `feature`) no arquivo de log da branch em `.agents/log/entries/`, com o campo **Pendências** preenchido (corrigidas e sugeridas, ou "nenhuma").
2. Gere o **texto de commit** no formato do `08` — título `feat: ...` (até 150 caracteres), linha em branco, um parágrafo por mudança em texto contínuo, linha em branco entre os parágrafos e antes do rodapé `Closes #N` (ou `Refs #N`) — e **um texto separado para cada correção fora do escopo**. O usuário commita manualmente.
3. Rode `node .agents/scripts/projeto.mjs concluir {N}`: sub-issue vai para **Done**; issue individual e épico seguem em In Progress até o PR (a `preparar-pr` os move para In Review).
4. **Pendências sugeridas:** apresente a lista — título, `Priority` e `Size`, e se é sub-issue do épico em curso ou issue independente — e ofereça criá-las pela `criar-issues` (status Backlog, linha `**Origem:** descoberta durante #N`), só depois da aprovação.
5. Se alguma decisão de `.agents/context/07-decisoes-em-aberto.md` foi tomada nesta execução: registre o **ADR** em `.agents/docs/adr/`, acrescente a linha no índice canônico `.agents/docs/README.md` e atualize o `07`.
