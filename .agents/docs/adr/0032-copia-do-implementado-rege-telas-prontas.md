# ADR-0032 — A cópia capturada do app rege as telas já implementadas

- **Data:** 2026-12-27
- **Status:** substituída em parte pela ADR-0035
- **Branch/Issue relacionada:** `staging`

## Contexto

O bundle vigente, de 2026-09-06, é anterior a boa parte do que está no app. Várias telas e estados implementados nunca tiveram desenho (vazio, erro, carregamento, modais, celular, e-mails), e o `10-design-system.md` pede que componente criado no código volte para a ferramenta de design.

Montamos no Claude Design um canvas com 178 telas capturadas do app rodando localmente, com dados fictícios.

## Decisão

O canvas, versionado em `.agents/design/2026-12-27-telas-implementadas/`, passa a ser a referência das telas do app e do simulador já implementadas. O bundle de 2026-09-06 continua valendo para o que ainda não tem código (Configurações → Cálculos e tarifas), para o template do relatório A4, para o login do simulador e para os tokens (`design-system/styles.css`).

## Alternativas consideradas

- **Só registro histórico.** O bundle de 2026-09-06 seguiria vigente em telas que o código já deixou para trás.
- **Vigente para tudo.** As páginas de PDF capturadas têm dois defeitos de layout, que virariam especificação.

## Consequências

- Positivas: quem altera uma tela pronta parte do que o usuário vê hoje, nos dois tamanhos e nos dois temas.
- Negativas/custos: a cópia é um retrato. Ela envelhece a cada mudança de UI e não decide nada que o código ainda não tenha decidido. As versões provisórias (Sobre, comparações de tarifa, campos de endereço do medidor) continuam provisórias. O repositório cresce cerca de 8 MB.

## Estrutura da exportação

O tipo Design atual não traz `project/README.md` nem `project/tokens.json`. A cópia tem `project/canvas.json` (páginas e posição das telas), um `.dc.html` por tela, `project/support.js` (o runtime que os renderiza) e `project/_assets/` (CSS compilado, fontes, logo e páginas de PDF). Os endereços `/_blob/` do canvas foram trocados por caminhos relativos para a cópia abrir sem o claude.ai.
