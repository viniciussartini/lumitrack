---
name: sincronizar-projeto
description: "Reconcilia o GitHub Project com o estado real do repositório: issues fechadas fora de Done, PR aberto com a issue fora de In Review, issue ou PR fora do Project, campos Priority/Size/Type divergentes do corpo e das labels, e itens promovidos à main que ainda estão em In Review. Propõe as correções e aplica só depois da aprovação. Use SEMPRE que o usuário pedir \"sincroniza o project\", \"atualiza o board\", \"o project está desatualizado\", \"arruma os status\" ou depois de mesclar a promoção staging → main."
model: sonnet
effort: medium
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/sincronizar-projeto/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
