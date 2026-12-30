# ADR-0039: Segundo fator de uso único e espera progressiva por conta

- **Data:** 2026-12-29
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/508-sessao-e-mfa`, #515

## Contexto

O código TOTP podia ser usado várias vezes na janela de cerca de 90 s, o código de reserva podia passar em dois pedidos simultâneos e o `mfaToken` aceitava tentativas sem limite. O único freio era o limite por IP, que não segura quem já tem a senha e tenta de muitos endereços.

## Decisão

Cada código vale uma vez. No login, 5 erros seguidos deixam a etapa do segundo fator em espera **por conta**: 15 min, 1 h, depois 24 h a cada novo bloco de erros. Um acerto, a redefinição de senha ou a desativação do MFA zeram a contagem. A tentativa é contada antes de o código ser conferido, para que pedidos simultâneos não passem do limite.

## Alternativas consideradas

- **Limite por `mfaToken` (o que a auditoria pede no achado):** quem tem a senha refaz o login e ganha outro token. A espera por conta já cumpre a intenção: nenhum token passa de 5 erros, e a menor espera (15 min) é maior que a validade dele (5 min).
- **Espera fixa de 15 min:** permite cerca de 480 tentativas por dia para sempre.
- **Bloqueio com desbloqueio por e-mail:** exige um fluxo novo.

## Consequências

- Positivas: a força bruta do código deixa de crescer com o número de endereços.
- Negativas: quem tem a senha consegue segurar o dono fora da conta por até 24 h; a saída é redefinir a senha. Ativar o MFA e entrar nos mesmos 30 s exige o código seguinte.
- A objeção ao bloqueio de conta (travar a conta alheia sabendo só o e-mail) não se aplica a esta etapa. O bloqueio no login por senha segue em aberto no `07`.
- O MFA é recusado nas contas de demonstração, que não são afetadas.
