# ADR-0035 — A cópia de 2026-12-28 do canvas é o alvo das telas, dos e-mails e do relatório PDF

- **Data:** 2026-12-28
- **Status:** aceita
- **Branch/Issue relacionada:** Fase 31 do roadmap
- **Relação com outras ADRs:** substitui em parte a ADR-0032.

## Contexto

A ADR-0032 deu à cópia de 2026-12-27 um escopo de retrato: ela regia as telas já implementadas porque mostrava o que o código fazia. No dia seguinte o canvas ganhou desenho novo: painel do simulador, medidor Modbus, alerta só acima da faixa, relatório PDF, e-mails, landing e textos em quase todas as telas. Boa parte disso ainda não tem código, e a Fase 31 foi ampliada para implementá-la.

## Decisão

Vamos tratar `.agents/design/2026-12-28-lumitrack-design/` como o alvo das telas do app e do simulador, dos e-mails e do relatório PDF. A diferença entre essa cópia e o código entra pelos itens da Fase 31, cada um dentro do seu escopo. Os tokens continuam vindo do bundle de 2026-09-06, que também segue valendo para o que só existe nele (Cálculos e tarifas).

## Alternativas consideradas

- **Exportar só os quadros do simulador, de alertas e do medidor Modbus**: deixaria o PDF, os e-mails e os textos sem cópia versionada, e eles entraram na fase.
- **Atualizar o diretório de 2026-12-27**: apagaria o retrato do que estava implementado naquele dia, contra a regra de não sobrescrever bundle anterior (`10`).

## Consequências

- Positivas: os três épicos da Fase 31 implementam a partir de uma cópia só.
- Negativas/custos: até a fase terminar, a cópia mostra telas que o app ainda não tem. Uma tarefa fora da Fase 31 que toque uma dessas telas mantém o comportamento atual e pergunta antes de adotar o desenho novo.
- O template A4 e o login do simulador do bundle de 2026-09-06 deixam de ser alvo: entram no lugar as páginas de relatório e a tela de acesso por token desta cópia.
