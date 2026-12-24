---
name: revisao-codigo
description: "Revisa o diff de uma branch ou PR contra os padrões do kit e devolve comentários acionáveis separados entre BLOQUEIA e SUGERE. Use SEMPRE que o usuário pedir \"revisa esse PR\", \"revisa a branch\", \"faz o code review\", \"revisão de código antes do merge\" ou \"o que você mudaria nesse diff\". Somente leitura — analisa e reporta, nunca modifica. Escopo é o diff, não o projeto inteiro (para varredura completa use as skills de auditoria)."
tools:
  - "read_file"
  - "run_command"
  - "send_message"
mainAgent: false
subagent: true
model: inherit
commandExecutionPolicy: sandbox
skills:
  - "//.agents/skills/revisao-codigo"
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/revisao-codigo/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
