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

## 2026-12-28 — Alerta só acima da faixa

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#683)
- **O que mudou:**
  - Alerta de potência ganha a opção `onlyAbove` (migração aditiva, `false` por padrão). Ligada, só o limite superior abre o episódio. Trocar a opção com episódio aberto encerra e grava o episódio e recomeça a contagem.
  - A opção aparece no formulário, com os limites resultantes, na lista, no relatório de alertas e na exportação de dados do titular. O texto de abertura da página segue o design.
  - O seed cria os alertas de demonstração como só acima, e `prisma/seed-demo/mark-alerts-only-above.ts` corrige os que já existem.
- **Decisão:** nenhuma nova. O script fica em `prisma/`, e não em `scripts/`, porque a imagem de produção não copia essa pasta.
- **Verificação:** testes das áreas de alerta, relatório, exportação e seed no backend; suíte do frontend e e2e de alertas; lint, tipagem, build e regra de arquitetura; formulário conferido por captura em tela larga e estreita.
- **Pendências:** corrigidas, nenhuma. Antes do merge em `staging`, aplicar a migração à mão no banco do staging. Na promoção, rodar o script de `DEPLOY.md` na VPS.

## 2026-12-28 — Carga programada e medidor geral somado

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#684)
- **O que mudou:**
  - O `iot-simulator/server` separa medidor no ar de carga ligada. Cada medidor tem programação (sempre ligado, ou até 10 regras de horário fixo e de acionamentos variáveis), sorteio diário gravado, acionamento manual e, no medidor geral, soma dos submedidores com carga de base.
  - Rotas novas de programação, acionamento e soma. A resposta `422` ganha `details`, com o caminho do campo recusado.
  - O arquivo de configuração passa à versão 2, e o da versão 1 é convertido na leitura.
  - Os 11 medidores da demonstração nascem com a programação inicial do `02`.
  - Documentação e `02-requisitos.md` atualizados.
- **Decisão:** nenhuma nova. A soma tem um nível só, e o acionamento manual em curso continua quando a programação é salva.
- **Verificação:** testes, lint, tipagem, build e regra de arquitetura do servidor do simulador; verificadores da raiz. A aceitação da leitura desligada foi conferida contra as faixas do `IoTDataProcessor` do backend, sem teste integrado.
- **Pendências:** corrigidas, nenhuma. O painel ainda não mostra programação, acionamento nem soma (#685). Na promoção, o consumo da demonstração cai.

## 2026-12-28 — Painel novo do simulador

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#685)
- **O que mudou:**
  - O `iot-simulator/ui` segue a cópia de design: marca do LumiTrack, tema claro, escuro e do sistema, faixa de 24 horas por medidor, janelas de rede, medidor, programação (com exemplo do dia e consumo estimado), soma, acionamento, anomalia e remoção, e aviso de conexão perdida.
  - O servidor ganha `PATCH /api/networks/:id` e troca o comentário de keep-alive do stream por um evento `ping` a cada 5 segundos. Sem ele, o painel não percebia a queda atrás do proxy de desenvolvimento.
  - Saem Tailwind, `clsx`, `tailwind-merge`, a folha do Industry e os componentes antigos. Entra `axe-core` nos testes.
  - Documentação, `02-requisitos.md` e `10-design-system.md` atualizados.
- **Decisão:** nenhuma nova. A folha de estilo do design substitui o Tailwind neste pacote. O próximo acionamento de um dia ainda não sorteado aparece pela janela da regra, sem horário exato.
- **Verificação:** testes, lint, tipagem, build e regra de arquitetura dos dois pacotes do simulador; verificadores da raiz; painel rodando contra o servidor em 320, 390 e 1440 px, sem rolagem horizontal, com os fluxos de acionamento, inclusão, erro de programação e queda de conexão. O contraste é conferido pelos tokens, e não na tela renderizada.
- **Pendências:** corrigidas: a queda de conexão que o painel não percebia e o foco que não voltava a quem abriu a janela. A sessão com prazo e o botão de encerrar, que aparecem no design, são da #686.

## 2026-12-29 — Painel do simulador na VPS, por túnel SSH

- **Tipo:** feature
- **Branch:** `epic/680-simulador-consumo-realista` (#686)
- **O que mudou:**
  - A imagem do simulador leva o painel construído, e o servidor o entrega com uma política de conteúdo própria. O `docker-compose.yml` publica a porta 4100 só no `127.0.0.1`.
  - Tela de acesso por token. A sessão é um cookie `__Host-` (`HttpOnly`, `Secure`, `SameSite=Strict`) de 12 horas, guardado em memória no servidor, que o rodapé do painel encerra. Cinco tokens errados bloqueiam o endereço por 15 minutos.
  - Pedido com `Host` ou `Origin` fora do endereço do painel recebe 403. `CORS_ORIGIN` passa a ser a origem extra aceita, a do servidor de desenvolvimento.
  - Saem o `VITE_SIMULATOR_API_TOKEN`, o ticket do stream e o `ui/.env.example`. O stream usa o cookie ou o `Authorization`.
  - O `update-production.sh` passa a reconstruir o simulador quando só o painel muda.
  - `DEPLOY.md`, runbook, documentação do simulador, `02-requisitos.md` e `10-design-system.md` atualizados.
- **Decisão:** sessões só em memória, então reiniciar o simulador pede o token de novo. O cookie segue o padrão do projeto, o que deixa o Safari de fora do acesso pelo túnel.
- **Verificação:** testes, lint, tipagem e regra de arquitetura dos dois pacotes; build do painel; imagem construída e rodando em contêiner, com o fluxo de acesso no Chromium e no Firefox em 320, 390 e 1440 px; login e stream também pelo proxy de desenvolvimento. Falta conferir na VPS que as portas não respondem de fora.
- **Pendências:** corrigidas: o erro de leitura do corpo de um pedido registraria no log o texto recebido, que no login é o token. Sugeridas: nenhuma.

## 2026-12-29 — Revisão dos READMEs

- **Tipo:** docs
- **Branch:** `epic/680-simulador-consumo-realista`
- **O que mudou:**
  - O README do simulador troca a linha do erro 401, que mandava igualar dois arquivos de ambiente, pelos erros atuais do acesso, e cita a soma no medidor geral.
  - `backend/docs/configuracao.md` ganha `SIMULATOR_HOSTS`, `SIMULATOR_ALLOW_REGULAR_ACCOUNTS` e `INGESTION_STALE_AFTER_SECONDS`, que faltavam na lista que o README do backend chama de completa.
  - `backend/docs/api.md` passa a citar `GET /health/ingestion`. A marca de verificação dele não foi renovada, porque só essa linha foi conferida.
  - Os READMEs do backend e do frontend conferem com o código. Só a marca de verificação foi renovada.
- **Decisão:** nenhuma.
- **Verificação:** verificador de documentos, checagem de exposição, formatação e comentários.
- **Pendências:** corrigidas: nenhuma além das listadas. Sugeridas: revisar os documentos de API e de arquitetura dos pacotes, que o verificador de documentos não cobre.

## 2026-12-29 — Correções da revisão do PR

- **Tipo:** fix
- **Branch:** `epic/680-simulador-consumo-realista`
- **O que mudou:**
  - O nome do host é normalizado sem expressão de custo quadrático, e o cadastro de medidor limita o host a 253 caracteres.
  - A recusa do simulador reaproveita os endereços validados mesmo quando o host tem maiúscula ou ponto final.
  - A API do simulador recusa tópico repetido, com espaço, `#` ou `+`, e medidor repetido na soma.
  - O painel fecha a janela cujo medidor ou rede foi removido e mostra o carregamento antes da primeira leitura.
  - O registro de arquivo de configuração inválido informa só o sufixo do arquivo preservado.
  - O guia de segurança da VPS recupera as 139 linhas apagadas por engano. O FNC009, o FNC014 e o design system foram atualizados.
- **Decisão:** nenhuma. O carregamento é uma linha de texto, porque o design não tem essa tela.
- **Verificação:** testes novos antes de cada correção; testes de `shared/security`, `meter` e `iot` no backend; testes dos dois pacotes do simulador; tipos, lint, regra de arquitetura e formatação.
- **Pendências:** corrigidas: as listadas. Sugeridas: nenhuma.
