## 2026-12-27 — Validação do destino de conexão em todos os protocolos de rede

- **Tipo:** fix
- **Branch:** fix/667-validacao-destino-conexao
- **Issue:** #667
- **O que mudou:** o destino de conexão do medidor passa a ser validado sempre que há host, com ou sem porta, no cadastro, na edição e na abertura da conexão. Testes novos nos três pontos.
- **Para o deploy:** medidor EtherNet/IP ou Profinet já cadastrado, sem porta e em rede interna, só conecta se o host estiver em `IOT_ALLOWED_HOSTS`.
- **Pendências:** nenhuma.
