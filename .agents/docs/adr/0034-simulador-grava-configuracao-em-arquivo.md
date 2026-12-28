# ADR-0034 — Simulador grava a configuração em arquivo

- **Data:** 2026-12-28
- **Status:** aceita (2026-12-28). Revisar ao implementar os itens da Fase 31 que dependem dela
- **Branch/Issue relacionada:** Fase 31 do roadmap (sem épico ainda). Completa a #444, já na `staging`
- **Relação com outras ADRs:** completa a ADR-0017, que separou as redes mas manteve o estado do simulador em memória. Grava também a porta de cada linha RTU, definida na ADR-0033.

## Contexto

Na `staging` (commit `2196cf3`), a demonstração já volta sozinha depois de um reset da VPS: o `docker-compose.yml` liga `DEMO_BOOTSTRAP_ENABLED`, que recria os 11 medidores (#444), e o backend repete a primeira conexão até conseguir (#541).

Isso basta enquanto ninguém muda nada no painel. O `SimulationStore` continua em memória, então cada reinício apaga redes, parâmetros e medidores criados pelo administrador e traz de volta os que ele removeu. A Fase 31 aumenta a perda, porque inclui a programação de horários e o sorteio do dia (RF57, RN45), que não pode mudar num reinício.

Os requisitos RF50 e RNF15, aprovados em 2026-12-28, pedem que a configuração sobreviva ao reinício e que uma queda no meio da gravação não a corrompa.

### O que foi testado

Os testes usaram o simulador do repositório com um protótipo de gravação. O reset da VPS foi simulado com `SIGKILL` no Docker e nos contêineres, seguido de novo início do Docker. O código era o da `main`, em que o `SimulationStore` também só guarda em memória.

| Teste | Resultado |
|---|---|
| Medidor removido pelo painel, depois reset simulado | Os 10 restantes voltam com os mesmos identificadores, e o backend reconecta sem comando |
| 40 interrupções com `SIGKILL` durante gravação direta no arquivo | 14 arquivos corrompidos |
| 40 interrupções com arquivo temporário e troca de nome | Nenhum arquivo corrompido |
| Arquivo cortado pela metade | Preservado com outro nome, e a demonstração é criada de novo |
| Volume novo, com a pasta ausente na imagem | O usuário `node` não consegue gravar |
| Volume novo, com a pasta criada na imagem e dada ao `node` | Grava, mesmo com `cap_drop: ALL` |

## Decisão

**O simulador vai gravar a configuração num arquivo JSON em um volume do Docker e lê-la ao iniciar.**

### 1. Arquivo de configuração

- O caminho vem de `SIMULATOR_STATE_FILE`. Na VPS, é `/app/data/state.json`, no volume `simulator_data`. Sem a variável, o simulador funciona só em memória, como nos testes automáticos.
- O nome evita `STATE_FILE`, que o `deploy/update-production.sh` já usa para outra coisa.
- O `iot-simulator/server/Dockerfile` cria `/app/data` e a entrega ao usuário `node`.

| Gravado | Não gravado |
|---|---|
| Versão do formato | Última amostra e contadores |
| Redes, com protocolo, velocidade e porta da linha | Estado das conexões |
| Medidores, com identificador, parâmetros e programação | Credenciais, que continuam no `.env` |
| Se o medidor está no ar | |
| Acionamentos sorteados para o dia (RN45) | |
| Anomalia e acionamento manual, com a hora de término | |

Anomalia ou acionamento manual cujo prazo venceu durante a parada é descartado. Se ainda houver prazo, continua até a hora prevista.

### 2. Gravação

- Toda mudança de configuração grava o arquivo inteiro. As amostras, uma por segundo em cada medidor, não gravam nada.
- A gravação usa um arquivo temporário na mesma pasta, `fsync` (força a escrita no disco), troca de nome e `fsync` da pasta. O arquivo antigo só é substituído quando o novo está completo.
- Só há uma gravação por vez. Mudanças que chegam nesse intervalo entram na seguinte.
- No `SIGTERM`, o simulador espera a gravação pendente antes de sair.
- Se a gravação falhar, o simulador continua funcionando, registra o erro, tenta de novo a cada 30 segundos e informa a falha no `/health`, sem mudar o código 200. Um código de erro marcaria como indisponível um simulador que ainda envia leituras.

### 3. Leitura ao iniciar

A configuração é lida antes de o broker MQTT e as portas Modbus abrirem.

| Situação | O que o simulador faz |
|---|---|
| Arquivo válido | Restaura e retoma o envio dos medidores que estavam no ar |
| Arquivo válido e sem redes | Fica vazio, porque o administrador removeu tudo |
| Sem arquivo, com `DEMO_BOOTSTRAP_ENABLED=true` | Cria os 11 medidores e grava |
| Arquivo cortado, fora do formato ou de versão mais nova | Muda o nome para `state.invalid-<data>.json`, registra o erro e segue como se não houvesse arquivo |
| Arquivo que não pode ser lido nem renomeado | Registra o erro, trabalha em memória e não grava |

`DEMO_BOOTSTRAP_ENABLED` continua ligada no `docker-compose.yml`, mas passa a agir só quando não há arquivo. Um medidor de demonstração removido no painel continua removido.

### 4. Implantação

- O `deploy/update-production.sh` roda o `deploy/seed-simulator-devices.sh` sempre que o contêiner do simulador muda. Esse script cria os medidores que faltam e liga os que estão desligados, então desfaria as mudanças do painel a cada deploy. Quando a Metalúrgica Demo passar para Modbus, ele ainda criaria cinco medidores MQTT a mais. A chamada sai do `update-production.sh` nesta entrega.
- No primeiro deploy, quem roda é o `update-production.sh` antigo, já carregado antes do `git pull`. Ele ainda chama o script de seed. Se o arquivo não existir, o deploy para com erro. Por isso o `seed-simulator-devices.sh` fica nessa entrega como um script que só avisa e termina com sucesso, e é apagado na promoção seguinte.
- Os testes `demoBootstrap.seed-parity.test.ts` e `scripts/simulator-devices.test.mjs` perdem a função e são removidos. A lista de medidores passa a existir só em `demoBootstrap.ts`.
- Os textos que descrevem o estado em memória ou citam o script precisam mudar: `DEPLOY.md` (passos 7.3 e 7.5, atualização da produção e solução de problemas), `SEGURANCA-VPS.md`, `04-tech-stack.md` e o comentário do `docker-compose.yml`. O passo 7.6 do `DEPLOY.md` continua: o seed grava os medidores direto no banco, e o backend só os lê ao iniciar.

No Render, o disco não é persistente. O simulador continua recriando a demonstração quando o serviço acorda, com novos identificadores e novo sorteio do dia.

## Alternativas consideradas

- **Manter só `DEMO_BOOTSTRAP_ENABLED`, como está na `staging`**: os 11 medidores voltam, mas cada reinício apaga o que o administrador mudou no painel (RF50) e refaz o sorteio do dia (RN45).
- **Tabela no PostgreSQL**: já tem backup e gravação segura, mas o simulador ganharia dependência do banco, credencial própria e migrações, e não subiria com o banco fora do ar.
- **SQLite**: também resiste a quedas. Para um arquivo de poucos KB, reescrito inteiro a cada mudança, não traz vantagem que justifique a dependência.

## Consequências

**Positivas**

- As alterações feitas no painel sobrevivem a um reset, a um deploy e a um reinício do simulador.
- Os horários sorteados para o dia não mudam no meio do dia.
- O deploy perde um script e uma lista duplicada de medidores.

**Negativas e custos**

- A VPS ganha mais um volume. `docker compose down -v` apaga a configuração.
- O arquivo não entra no backup do PostgreSQL. Se o volume se perder, a demonstração volta ao padrão, e as mudanças do painel precisam ser refeitas.
- Mudar `demoBootstrap.ts` não altera uma VPS que já tem arquivo. O medidor novo entra pelo painel ou por uma migração do formato.
- Cada mudança futura no formato precisa aumentar a versão e converter a anterior.

**Falta verificar na implementação**

- `[VERIFICAR: RNF12, com reset real da VPS e a hora da última leitura dos 11 medidores. O teste local não reproduz o tempo de início da máquina e do PostgreSQL.]`
