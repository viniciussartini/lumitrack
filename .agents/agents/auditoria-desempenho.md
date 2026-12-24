---
name: auditoria-desempenho
description: "Audita o desempenho da aplicação (queries N+1, índices, caching, payload, bundle, render, complexidade de tempo e espaço) e retorna um laudo completo. Use SEMPRE que o usuário pedir \"auditoria de desempenho\", \"ver performance\", \"está lento\", \"otimizar\", \"checar gargalos\" ou \"analisar queries/bundle\". Somente leitura — analisa e reporta, nunca aplica otimizações."
tools:
  - "read_file"
  - "run_command"
  - "send_message"
mainAgent: false
subagent: true
model: inherit
commandExecutionPolicy: sandbox
skills:
  - "//.agents/skills/auditoria-desempenho"
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/auditoria-desempenho/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
