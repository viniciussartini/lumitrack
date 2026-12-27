## 2026-12-27 — Validação do destino de conexão em todos os protocolos de rede

- **Tipo:** fix
- **Branch:** fix/667-validacao-destino-conexao
- **Issue:** #667
- **O que mudou:** o destino de conexão do medidor passa a ser validado sempre que há host, com ou sem porta, no cadastro, na edição e na abertura da conexão. Testes novos nos três pontos.
- **Para o deploy:** medidor EtherNet/IP ou Profinet já cadastrado, sem porta e em rede interna, só conecta se o host estiver em `IOT_ALLOWED_HOSTS`, e até lá qualquer edição dele, mesmo só do nome, responde 422.
- **Pendências:** nenhuma.

## 2026-12-27 — Ajustes da revisão nos testes do destino de conexão

- **Tipo:** test
- **Branch:** fix/667-validacao-destino-conexao
- **Issue:** #667
- **O que mudou:** os testes do service conferem a mensagem da recusa, e o do worker limpa o spy e a conexão mesmo quando falha.
- **Pendências:** nenhuma.
