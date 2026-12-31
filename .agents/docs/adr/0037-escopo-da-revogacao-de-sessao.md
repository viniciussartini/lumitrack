# ADR-0037: Escopo da revogação no reuso de refresh token

- **Data:** 2026-12-29
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/508-sessao-e-mfa`, #513

## Contexto

O reuso de um refresh token já trocado indica roubo. A auditoria de segurança pede que ele derrube todas as sessões do usuário. As contas de demonstração, porém, são divididas por visitantes que não se conhecem (ADR-0014). Como o token de acesso também passa a ser revogado, qualquer um deles conseguiria derrubar os demais na hora, repetindo o próprio token antigo.

## Decisão

O reuso revoga todas as sessões do usuário, web e mobile. **A única exceção existe por causa da conta demo:** nas contas de demonstração, enquanto `DEMO_LOGIN_ENABLED` estiver ligado, ele revoga só a sessão do token reapresentado. Desligado o login de demonstração, essas contas passam a seguir a regra geral, sem mudança de código.

O logout revoga o refresh token e os tokens de acesso da sessão, em qualquer conta.

## Alternativas consideradas

- **Revogar tudo, inclusive na conta demo:** um visitante derrubaria os outros à vontade.
- **Revogar só a sessão em todas as contas:** enfraquece a resposta ao roubo numa conta que tem um único dono, só para acomodar a demonstração.

## Consequências

- Positivas: conta com dono segue a recomendação da auditoria; o token de acesso roubado deixa de valer no mesmo instante.
- Negativas: na conta demo, outra sessão aberta por quem roubou o token continua de pé. A conta só tem dado sintético. Um reuso numa conta comum também desconecta o app mobile.
- Residual: um stream de leituras já aberto sobrevive à revogação até a próxima revalidação.
