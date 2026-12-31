# ADR-0040: Cookies prefixados e CSRF vinculado à sessão

- **Data:** 2026-12-30
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/508-sessao-e-mfa`, #517
- **Relação com outras ADRs:** completa a ADR-0002, que mantém o double-submit.

## Contexto

O CSRF comparava só o cookie com o header. Um subdomínio do mesmo domínio consegue gravar um cookie que o navegador envia à aplicação. Quem controlasse um poderia plantar o cookie CSRF e mandar o mesmo valor no header.

## Decisão

Em produção, os cookies de path `/` levam o prefixo `__Host-`, e o cookie do refresh token, restrito a `/api/auth`, leva `__Secure-`. O prefixo é aplicado pelo código sobre os nomes configurados. Fora de produção os nomes não mudam, porque sem `Secure` o navegador descarta cookie prefixado.

O token CSRF é `nonce.HMAC(sessão, nonce)`, com uma subchave derivada do `JWT_SECRET`. A API confere o header contra o cookie e a assinatura contra a sessão do JWT. No refresh, contra a sessão do refresh token, antes de rotacionar ou revogar qualquer coisa.

## Alternativas consideradas

- **Só o prefixo:** depende de o navegador aplicá-lo e não liga o token a ninguém.
- **Token CSRF guardado no banco:** mais uma coluna e uma escrita para um valor que o HMAC já confere.
- **Segredo próprio para o CSRF:** mais uma variável obrigatória em cada instalação, sem ganho sobre a subchave.

## Consequências

- Positivas: um token CSRF plantado não vale para a sessão da vítima.
- Negativas: todas as sessões web caem uma vez no deploy, porque os nomes e o formato do token mudam. Trocar o `JWT_SECRET` também invalida os tokens CSRF, junto com os JWTs.
- O canal MOBILE não muda: usa Bearer, sem cookie.
