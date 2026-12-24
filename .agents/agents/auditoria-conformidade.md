---
name: auditoria-conformidade
description: "Audita a conformidade legal do projeto com a LGPD e a legislação brasileira e retorna um laudo completo. Use SEMPRE que o usuário pedir \"auditoria de conformidade\", \"auditoria LGPD\", \"revisão LGPD\", \"checar conformidade legal\", \"estamos em conformidade com a LGPD?\" ou \"transferência internacional de dados\". Somente leitura — analisa e reporta, nunca modifica nem dá parecer jurídico."
tools:
  - "read_file"
  - "run_command"
  - "send_message"
mainAgent: false
subagent: true
model: inherit
commandExecutionPolicy: sandbox
skills:
  - "//.agents/skills/auditoria-conformidade"
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/auditoria-conformidade/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
