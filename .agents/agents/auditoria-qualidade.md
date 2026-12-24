---
name: auditoria-qualidade
description: "Audita a qualidade do código (SOLID, clean code, complexidade, direção de dependência, sinal de cobertura, drift de documentação) e retorna um laudo completo. Use SEMPRE que o usuário pedir \"auditoria de qualidade\", \"revisão de código\", \"checar a saúde do código\", \"ver code smells\" ou \"avaliar a arquitetura\". Somente leitura — analisa e reporta, nunca modifica."
tools:
  - "read_file"
  - "run_command"
  - "send_message"
mainAgent: false
subagent: true
model: inherit
commandExecutionPolicy: sandbox
skills:
  - "//.agents/skills/auditoria-qualidade"
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/auditoria-qualidade/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
