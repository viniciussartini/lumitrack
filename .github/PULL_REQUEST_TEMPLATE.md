## Resumo

<!-- O que esta branch entrega e por quê. Dica: a skill `preparar-pr` gera esta descrição completa a partir do diff. -->

## Mudanças

<!-- Agrupar por tipo: feat / fix / refactor / perf / chore / docs -->

## Fora do escopo

<!-- Corrigido nesta branch além da issue (commit e motivo) e issues sugeridas para o restante, com o mesmo conteúdo do campo Pendências do log. "Nenhum" se não houver. -->

## Como testar

<!-- Passos / comandos -->

## Verificação local

<!-- Relatório de `node .agents/scripts/ci-local.mjs completa --relatorio <arquivo>`, sem edição, rodado no último commit deste PR com a árvore limpa (repositório público: "dispensado", vale o check `CI`). Falha só com autorização explícita, registrada aqui com data e motivo. A skill `preparar-pr` preenche. -->

## Issues relacionadas

Closes #

## Checklist

- [ ] CI local (`completa`) passou no último commit do PR (ou, em repositório público, o check `CI` está verde), sem categoria não configurada (`.agents/context/13`)
- [ ] Controles de segurança aplicáveis cobertos (`.agents/context/05`)
- [ ] Envolve dados pessoais? Base legal definida (`.agents/context/09`)
- [ ] Entrada registrada no log da branch (`.agents/log/entries/`)
- [ ] Documentação afetada (`README.md`, `docs/`) atualizada ou listada em "Fora do escopo"
- [ ] Decisão do `07` tomada? ADR criado em `.agents/docs/adr/`
- [ ] Breaking changes destacadas (se houver)
