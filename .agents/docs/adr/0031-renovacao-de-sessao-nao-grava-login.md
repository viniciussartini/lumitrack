# ADR-0031 — A renovação de sessão não grava `LOGIN` na trilha de auditoria

- **Data:** 2026-12-27
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/665-pendencias-avulsas`, #551

## Contexto

Cada renovação bem-sucedida da sessão WEB gravava um registro `LOGIN` em `audit_logs`, com `metadata.refreshed`, IP e user-agent completos, retido por 730 dias. Uma aba aberta renova a cada hora, então a maior parte dos registros de `LOGIN` não correspondia a alguém entrando na conta. Nenhum código lia `refreshed`.

## Decisão

A renovação bem-sucedida não grava nada na trilha. Continuam gravados o login, o logout, o reuso de refresh token (`REFRESH_TOKEN_REUSE_DETECTED`) e o uso de token revogado (`REVOKED_TOKEN_USE`).

## Alternativas consideradas

- Manter o registro: guarda IP e user-agent a cada hora por dois anos sem consumidor, contra a minimização.
- Criar uma ação própria para a renovação: separa a contagem de logins, mas mantém o mesmo volume de dado pessoal.
- Registrar só quando o IP muda: exige guardar e comparar o IP anterior, sem que haja hoje quem consulte o resultado.

## Consequências

- Positivas: menos IP e user-agent retidos, e `LOGIN` passa a significar só entrada na conta.
- Negativas/custos: a trilha deixa de mostrar de onde uma sessão foi usada depois do login, a não ser quando há outra ação auditada. Na investigação de um token roubado e ainda não reusado, esse dado não existe.
- A guarda de registros de acesso do Marco Civil (Art. 15) já não é implementada (ADR-0018). Se isso for revisto, o registro de acesso deve ter desenho e retenção próprios, sem voltar a passar pela trilha de auditoria como `LOGIN`.
