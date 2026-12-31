# ADR-0038: Teto absoluto da sessão WEB

- **Data:** 2026-12-29
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/508-sessao-e-mfa`, #514

## Contexto

O refresh token vale 7 dias e é trocado a cada renovação. Quem usa a sessão ao menos uma vez por semana, inclusive quem roubou o token, a mantém para sempre. O padrão de segurança do projeto (`05`) pede teto absoluto além do prazo de inatividade.

## Decisão

A sessão WEB termina 30 dias depois do login (`SESSION_ABSOLUTE_MAX`). O início é gravado em `refresh_tokens.sessionStartedAt` e herdado em cada renovação; o refresh token e o token de acesso param no teto, e um refresh depois dele revoga a sessão.

## Alternativas consideradas

- **Derivar o início do primeiro refresh token da sessão:** o expurgo apaga tokens revogados depois de 30 dias, quase o prazo do teto.
- **Teto só no refresh token:** o token de acesso emitido por último sobreviveria até 1 h além dele.

## Consequências

- Positivas: um token roubado e renovado deixa de valer em no máximo 30 dias.
- Negativas: quem usa o sistema todo dia precisa entrar de novo uma vez por mês. As sessões abertas no deploy ganham 30 dias a partir dele.
- O canal MOBILE não muda: já expira em 90 dias, sem renovação.
