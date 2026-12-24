---
name: sincronizar-branch
description: "Traz a branch base (staging, main ou a do épico) para a branch atual, prevendo conflitos antes de tocar em qualquer arquivo e resolvendo-os com aprovação do usuário. Use SEMPRE que o usuário pedir \"sincroniza minha branch\", \"puxa a staging\", \"traz a staging\", \"atualiza minha branch\", \"resolve os conflitos\", \"deu conflito de merge\" ou antes de abrir um PR com a branch atrás da base. Nunca commita, nunca faz push e nunca rebaseia — deixa o commit de merge para o usuário."
model: opus
effort: high
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/sincronizar-branch/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
