## [2026-12-26] fix: a conexão inicial com o medidor é tentada de novo até o broker subir
- **Branch:** fix/541-retry-conexao-mqtt-inicial
- **Tipo:** fix
- **O quê:** uma falha na primeira conexão deixava o medidor sem dado até um restart. O gerenciador de conexões agora tenta de novo, com espera crescente de 1 a 30 segundos, e revalida o destino a cada vez; parar, reiniciar ou excluir o medidor cancela a tentativa. A reconexão do client MQTT também passa a ter espera crescente.
- **Arquivos principais:** `backend/src/modules/iot/iot-worker/`, `backend/src/shared/security/outboundHost.ts`, `backend/src/server.ts`, `deploy/demo-entrypoint.sh`, `.agents/docs/SEGURANCA-VPS.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** corrigidas junto, por estarem nas mesmas linhas: parar um medidor MQTT com o broker fora do ar não encerrava a reconexão; a conexão fechada pelo broker antes da resposta nunca terminava; o log do boot contava como restaurada toda conexão que falhava. Nenhuma sugerida.
- **Notas:** a nova tentativa vale para todos os protocolos, menos o PROFIBUS, que ainda não tem implementação. Destino proibido e configuração inválida não são tentados de novo; host que o DNS ainda não resolve, sim.

## [2026-12-26] fix: ajustes da revisão do PR da nova tentativa de conexão
- **Branch:** fix/541-retry-conexao-mqtt-inicial
- **Tipo:** fix
- **O quê:** uma conexão cancelada antes de terminar deixa de entregar leitura; as tentativas que falham avisam na primeira e a cada vinte, em vez de um erro por vez; guias e comentários deixam de dizer que a primeira conexão não se repete.
- **Arquivos principais:** `backend/src/modules/iot/iot-worker/`, `backend/src/shared/security/outboundHost.test.ts`, `.agents/docs/DEPLOY.md`, `iot-simulator/README.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma corrigida fora do escopo. Sugerida: excluir propriedade, área, dispositivo ou conta encerrar a conexão do medidor.
- **Notas:** o nível de log vale também para a reconexão dos demais adaptadores.
