---
name: auditoria-seguranca
description: "Audita o código e a infraestrutura contra OWASP Top 10:2025 e ASVS 5.0 (alvo L2), incluindo banco de dados, CI/CD, deploy e segredos, e retorna um laudo completo. Use SEMPRE que o usuário pedir \"auditoria de segurança\", \"revisão de segurança\", \"checar vulnerabilidades\" ou \"ver se está seguro\". Somente leitura — analisa e reporta, nunca modifica. Para conformidade legal/LGPD use auditoria-conformidade."
tools:
  - "read_file"
  - "run_command"
  - "send_message"
mainAgent: false
subagent: true
model: inherit
commandExecutionPolicy: sandbox
skills:
  - "//.agents/skills/auditoria-seguranca"
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/auditoria-seguranca/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
