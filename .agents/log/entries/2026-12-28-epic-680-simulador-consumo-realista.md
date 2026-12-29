## 2026-12-28 — Simulador grava a configuração em arquivo

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#681)
- **O que mudou:**
  - O `iot-simulator/server` grava redes, medidores, parâmetros, anomalia e o que está no ar em `SIMULATOR_STATE_FILE`, com gravação atômica, e restaura tudo ao subir com os mesmos identificadores. Falha de gravação vai para o log e para o campo `persistence` do `/health`.
  - O bootstrap da demonstração passa a agir só quando não há configuração gravada.
  - O `docker-compose.yml` ganha o volume `simulator_data`, e a imagem cria a pasta para o usuário `node`.
  - O `update-production.sh` deixa de chamar o `seed-simulator-devices.sh`, que fica só com o aviso. Saem o teste de paridade e o `scripts/simulator-devices.test.mjs`; entra o `scripts/simulator-state.test.mjs`.
  - Documentação e `02-requisitos.md` atualizados.
- **Decisão:** nenhuma nova; segue a ADR-0034. O formato começa na versão 1, só com o que já existe; programação e portas Modbus entram nos itens que as criam.
- **Verificação:** testes, lint, tipagem e regra de arquitetura do servidor do simulador; testes da raiz; teste manual com a imagem real e volume novo, com parada normal e `SIGKILL`.
- **Pendências:** corrigidas, nenhuma. Depois da promoção, fazer o reset real da VPS e anotar a hora da última leitura dos 11 medidores (critério 6 da #681, RNF12), e apagar o `seed-simulator-devices.sh` na promoção seguinte.

## 2026-12-28 — Sub-issue de épico não tem branch própria

- **Tipo:** docs
- **Branch:** `epic/680-simulador-consumo-realista`
- **O que mudou:** o `08`, as skills `criar-issues`, `preparar-pr`, `sincronizar-branch` e `onboarding` e o roadmap deixam de prever sub-branch ou PR por sub-issue. Os corpos das issues #680 a #686 foram ajustados.
- **Decisão:** do usuário: toda sub-issue é implementada na branch do épico. É personalização do kit, a preservar na próxima atualização.
- **Pendências:** nenhuma.

## 2026-12-28 — Só conta de demonstração liga medidor ao simulador

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#682)
- **O que mudou:**
  - O backend recusa, no cadastro e na edição, o medidor de conta comum cujo host é um endereço do simulador ou resolve para um deles. A mesma regra vale a cada conexão, inclusive na subida, sem nova tentativa.
  - Variáveis novas: `SIMULATOR_HOSTS` (em branco vale `localhost,simulator`) e `SIMULATOR_ALLOW_REGULAR_ACCOUNTS`, recusada em produção.
  - A configuração de conexão passa a informar se o dono do medidor é conta de demonstração.
  - `docker-compose.yml`, `render.yaml`, exemplo de variáveis, documentação e `02-requisitos.md` atualizados.
- **Decisão:** nenhuma nova; segue a RN42.
- **Verificação:** testes de regra, de rota, de repositório, de configuração e de conexão; lint, tipagem e regra de arquitetura do backend; testes da raiz.
- **Pendências:** corrigidas, nenhuma. A porta serial virtual do simulador entra na regra com o item 11 da Fase 31. Quem usa conta comum com o simulador local precisa definir a liberação no arquivo de variáveis do backend.
