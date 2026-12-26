---
name: configurar-kit
description: "Configura o kit num repositório e numa máquina: confere Node e GitHub CLI (com o escopo project), ativa os hooks de git do kit, monta o CI local (.agents/config/ci-local.json) e o workflow do GitHub a partir do 04 e do 13, fixa as actions por SHA, cria as labels do 08, configura o GitHub Project (campos Status, Priority, Size e Type, com as descrições) e roda o verificar-kit. Idempotente: pode rodar de novo a qualquer momento. Use SEMPRE que o usuário pedir \"configura o kit\", \"instala o kit\", \"configurar-kit\", \"prepara o repositório para o kit\", ao terminar o scaffold, depois de migrar o kit de versão ou quando uma pessoa nova clonar o repositório."
model: sonnet
effort: medium
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/configurar-kit/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
