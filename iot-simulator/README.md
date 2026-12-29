<!-- doc: fontes=iot-simulator/package.json,iot-simulator/server/src/config/env.ts,iot-simulator/server/src/api/app.ts,iot-simulator/server/src/simulation/demoBootstrap.ts,iot-simulator/ui/vite.config.ts verificado=2026-12-29 hash=a8417bb728ee -->

# LumiTrack: simulador de IoT

Finge ser uma rede de medidores de energia, para ver o LumiTrack funcionando com dados ao vivo sem nenhum equipamento. Traz um broker MQTT embutido (o servidor que recebe e distribui as mensagens), então não depende de nuvem nem de serviço externo.

| Pacote | O que é | Porta |
| --- | --- | --- |
| `server/` | Motor de simulação, broker MQTT e API de controle | API `4100`, MQTT `1883` |
| `ui/` | Painel para criar redes e medidores, programar as cargas e provocar anomalias | `5180` |

> É uma ferramenta de desenvolvimento e demonstração. Os dois processos escutam só em `127.0.0.1` por padrão: não os exponha à internet.

| Documento | O que tem |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Como se liga ao backend, API de controle, modelo de simulação e painel |

## Como rodar

Você precisa de Node.js 24. Não há banco de dados.

```bash
cd iot-simulator
npm ci
cp server/.env.example server/.env
```

Em `server/.env`, troque `SIMULATOR_API_TOKEN` por um valor próprio de ao menos 16 caracteres. Depois:

```bash
npm run dev
```

O painel abre em `http://localhost:5180` e pede esse token. A sessão dura 12 horas e termina quando o servidor reinicia. Com o `npm run dev`, isso acontece a cada mudança no código do `server/`.

Na VPS, o próprio servidor entrega o painel na porta 4100, acessível só por túnel SSH ([DEPLOY.md](../.agents/docs/DEPLOY.md), passo 10.1).

## Ligar ao LumiTrack

O caminho mais curto usa os medidores de demonstração:

1. No `server/.env` do simulador, defina `DEMO_BOOTSTRAP_ENABLED=true`. Ao subir sem configuração gravada, ele cria e liga 11 medidores virtuais, nos mesmos tópicos das contas de demonstração. Cada carga segue uma programação de horários, então é normal um medidor informar zero. O medidor geral de cada imóvel soma os demais a uma carga de base.
2. No `.env` do [backend](../backend/README.md#como-rodar), defina `IOT_ALLOWED_HOSTS=localhost`. Se trocou as credenciais do broker, repita-as em `SIMULATOR_BROKER_USERNAME` e `SIMULATOR_BROKER_PASSWORD` antes de rodar o `db:seed:demo`.
3. Suba o simulador e o backend, em qualquer ordem. Enquanto o broker não responde, o backend tenta de novo cada medidor, com espera de até 30 segundos.

Para um medidor próprio, crie a rede e o dispositivo no painel do simulador e cadastre no LumiTrack um medidor com protocolo MQTT, host `localhost`, porta `1883`, o mesmo tópico e as credenciais do broker. As contas de demonstração não permitem cadastrar, e o simulador é reservado a elas: defina `SIMULATOR_ALLOW_REGULAR_ACCOUNTS=true` no `.env` do backend e use uma conta comum. A variável não funciona em produção.

## Configuração

`server/.env`:

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `SIMULATOR_API_TOKEN` | obrigatória | Abre o painel e protege a API de controle. Ao menos 16 caracteres |
| `BROKER_USERNAME`, `BROKER_PASSWORD` | obrigatórias | Credenciais que o broker exige de todo cliente |
| `DEMO_BOOTSTRAP_ENABLED` | `false` | Cria os medidores de demonstração quando não há configuração gravada |
| `SIMULATOR_STATE_FILE` | vazio | Arquivo onde redes e dispositivos são gravados. Vazio, ficam só em memória |
| `API_PORT`, `BROKER_PORT` | `4100`, `1883` | Portas |
| `API_HOST`, `BROKER_HOST` | `127.0.0.1` | Endereços em que escutam |
| `CORS_ORIGIN` | `http://localhost:5180` | Origem aceita além do próprio servidor: o painel em desenvolvimento |
| `LOG_LEVEL` | `info` | Nível de log |
| `NODE_ENV` | `development` | `development`, `production` ou `test` |

O painel não tem variáveis. Se existir um `ui/.env` de uma versão anterior, apague-o.

## Comandos

A partir de `iot-simulator/`:

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o servidor e o painel |
| `npm run dev -w server`, `npm run dev -w ui` | Só um dos dois |
| `npm run build -w server -w ui` | Compila |
| `npm test -w server -w ui` | Testes |
| `npm run lint -w server -w ui` | ESLint |
| `npm run depcruise -w server -w ui` | Regras de dependência |
| `npm run format:check -w server -w ui` | Prettier |

Os testes não precisam de `.env`. Os mesmos comandos rodam no [CI](../.github/workflows/ci.yml).

## Solução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| O servidor não sobe, com "Variáveis de ambiente inválidas" | Falta o token ou a credencial do broker, ou o token é curto | Preencher o `server/.env` |
| A tela de acesso mostra "Token incorreto" | O valor digitado é diferente de `SIMULATOR_API_TOKEN` | Conferir o `server/.env`. Depois de trocar o token, reiniciar o simulador |
| A tela de acesso mostra "Muitas tentativas" | Cinco tokens errados a partir do mesmo endereço | Aguardar 15 minutos |
| A API responde 403, "Endereço não permitido" ou "Origem não permitida" | O painel foi aberto por um endereço que o servidor não aceita | Em desenvolvimento, abrir `http://localhost:5180`, e não `127.0.0.1:5180`. Pelo túnel, `http://localhost:4100` |
| O painel aparece desconectado | O servidor não está rodando | Abrir `http://localhost:4100/health` |
| Medidor ligado e nada no LumiTrack | O backend ainda está esperando para tentar de novo | Aguardar até 30 segundos e procurar `Conectado` no log do backend |
| Backend registra "Conexão de saída recusada (SSRF)" | `IOT_ALLOWED_HOSTS` não cobre o host do medidor | Usar `localhost` no medidor e na variável |
| Conectado, mas sem leituras | O tópico do medidor difere do tópico do dispositivo | Conferir os dois, que são comparados letra a letra |
