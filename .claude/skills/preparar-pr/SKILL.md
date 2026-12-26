---
name: preparar-pr
description: "Mapeia todas as alterações feitas em uma branch, roda a etapa completa do CI local (bloqueante: só segue com tudo passando ou com autorização explícita do usuário), monta a descrição do Pull Request nas convenções do kit e CRIA o PR no GitHub via gh pr create. Use SEMPRE que o usuário pedir \"preparar o PR\", \"cria o PR\", \"abre o pull request\", \"texto do pull request\", \"descrição do PR\", \"resumir a branch\" ou \"o que mudou nesta branch\". Exige a branch já publicada no remoto (o push continua manual). NÃO faz push nem merge — ambos bloqueados por hook."
model: sonnet
effort: medium
---
<!-- GERADO por .agents/scripts/gerar-ponteiros.mjs — não edite; altere a fonte e rode `node .agents/scripts/gerar-ponteiros.mjs`. -->

Leia e siga integralmente `.agents/skills/preparar-pr/SKILL.md`. Esse arquivo é o procedimento canônico do kit, compartilhado por todas as ferramentas; os caminhos citados nele são relativos à raiz do repositório. Se não conseguir lê-lo, pare e avise o usuário em vez de improvisar o procedimento.
