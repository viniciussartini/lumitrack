# ADR-0030: Recurso de outra conta responde 404

- **Data:** 2026-12-27
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/665-pendencias-avulsas`, #545

## Contexto

A API respondia de dois jeitos a quem pedia um registro que não é seu. Metas, agendamentos de relatório, relatórios emitidos e sessões respondiam 404. Imóveis, áreas, dispositivos, medidores, leituras, consumo, simulação, demanda, alertas e contratos respondiam 403 com "Acesso negado", enquanto um id inexistente nesses mesmos recursos respondia 404. A diferença permitia a uma conta autenticada confirmar que um id existe em outra conta.

Os ids são UUIDs aleatórios, então descobrir um por tentativa não é viável. A confirmação só vale para quem já obteve o id por outro meio.

## Decisão

Recurso que existe mas é de outra conta responde como recurso inexistente: status 404 e a mesma mensagem. Vale também para o filho pedido sob o pai errado, como uma área que não é do imóvel da URL. No servidor, o caso usa `HiddenResourceError`, subclasse de `NotFoundError`, e a tentativa continua registrada como `ACCESS_DENIED` na auditoria.

O 403 fica para as recusas que não dependem de o recurso existir: conta de demonstração, papel insuficiente, CSRF, cadastro fechado e `/api/users/:id` com id diferente do da própria sessão, que é comparado antes de qualquer consulta.

## Alternativas consideradas

- **Manter 403 e escrever a regra no `05`:** nada muda no código, mas a API continuaria com duas respostas para a mesma situação.
- **Lançar `NotFoundError` direto:** resposta idêntica, mas a tentativa sobre recurso alheio sumiria da auditoria.
- **Filtrar pelo dono na própria query:** também esconde a existência, e o servidor deixa de saber se o id era de outra conta. Exigiria reescrever os métodos dos repositories.

## Consequências

- Positivas: uma regra só para todos os módulos, sem resposta que diferencie "não existe" de "não é seu".
- Negativas/custos: quem integra com a API e errar de conta recebe "não encontrado" em vez de "acesso negado". A diferença entre os dois casos só aparece no log de auditoria.
- Rota nova com recurso de dono entra na tabela de `backend/src/app.ownership-404.test.ts`.
