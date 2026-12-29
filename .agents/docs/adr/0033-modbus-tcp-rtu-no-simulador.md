# ADR-0033 — Modbus TCP e RTU embutidos no simulador, com a linha serial levada por TCP até o backend

- **Data:** 2026-12-28
- **Status:** aceita (2026-12-28). Revisar ao implementar os itens da Fase 31 que dependem dela
- **Branch/Issue relacionada:** Fase 31 do roadmap (sem épico ainda); #315 (escala dos registradores)
- **Relação com outras ADRs:** mantém a rede própria do simulador (ADR-0017) e usa a lista de grandezas da ADR-0022. A gravação da configuração fica na ADR-0034. A repetição da primeira conexão já existe no backend (#541). Pela ADR-0036, deixou de valer o que este texto prevê para o `Dockerfile` da raiz, o `deploy/demo-entrypoint.sh` e o Render.

## Contexto

O simulador só publica MQTT, então os outros adaptadores do worker nunca receberam dado de ponta a ponta. O `07-decisoes-em-aberto.md` deixava em aberto se o Modbus entraria no próprio simulador ou viria de um programa externo. Os requisitos RF52 a RF56, aprovados em 2026-12-28, pedem Modbus TCP e RTU. Na Metalúrgica Demo, o medidor geral e o Administrativo passam a usar TCP. Torno, solda e compressor dividem uma linha RTU.

O código atual (`staging`, commit `2196cf3`) impede isso em quatro pontos:

1. A porta serial virtual não atravessa contêineres. No Linux, ela é um pseudoterminal (PTY: um par de terminais em que um programa faz o papel do cabo), e cada contêiner tem o seu próprio `/dev/pts`. O simulador e o backend rodam em contêineres separados (ADR-0017).
2. O backend abre uma porta por medidor. Com três medidores na mesma porta, só o primeiro conecta. Os outros recebem `Cannot lock port`.
3. O valor chega cru, em 16 bits. Fator de potência 0,92 gravado como 920 chega como 920, e o `IoTDataProcessor` descarta a amostra (#315). Uma potência de 70.001 W, que ocupa dois registradores, chega como 1.
4. O adaptador lê quatro grandezas, uma por pedido. A amostra do simulador tem 25.

### O que foi testado

Os testes usaram os adaptadores do repositório sem alteração, um protótipo do servidor e um do barramento, com `serialport` 13.0.0, `jsmodbus` 5.0.0 e `socat` 1.8.0.0. Os contêineres eram `node:24-slim`, com usuário `node` e `no-new-privileges`, como no `docker-compose.yml`. O `cap_drop: ALL`, que o backend ganhou depois, foi testado à parte: sem nenhuma capability, o `socat` cria a porta e transmite.

| Teste | Resultado |
|---|---|
| PTY criado no contêiner do simulador, com o link em volume compartilhado | Falha: `No such file or directory` |
| PTY criado por `socat` no contêiner do backend, ligado por TCP ao simulador | O adaptador atual conecta e lê |
| Três medidores na mesma porta, com o adaptador atual | Um conecta, dois recebem `Cannot lock port` |
| Três medidores com uma porta e uma fila, 35 registradores cada, tempo de 9.600 bps | Ciclo de 274 a 278 ms, nenhum valor trocado |
| Um dos três sem responder, prazo de 500 ms, 50 registradores cada | Os outros dois lidos em todos os 11 ciclos, de cerca de 750 ms |
| 75 leituras avulsas de 2 registradores (25 por medidor) | 1.665 ms, quase todo o ciclo de 2 s (RN47) |
| Simulador reiniciado, com o protótipo do barramento | A porta reabre em cerca de 2 s |
| Simulador reiniciado, com o adaptador atual | 14 s sem amostra |
| Resposta atrasada de uma unidade, seguida de outro pedido à mesma unidade | O `jsmodbus` entrega a resposta antiga como se fosse a nova |
| Modbus TCP com o adaptador atual, unidade inexistente | Exceção `0x0B`, contada como falha de leitura |

## Decisão

**Vamos embutir os servidores Modbus TCP e RTU no `iot-simulator`. A linha RTU sai do simulador como fluxo TCP na rede interna, e o `socat`, dentro do contêiner do backend, a transforma em porta serial.** No backend, os medidores da mesma porta passam a dividir uma conexão, e cada grandeza ganha tipo e escala.

```mermaid
flowchart LR
  subgraph simulator [contêiner simulator]
    tcp[Modbus TCP<br/>:1502]
    linha[Linha RTU<br/>:1503]
  end
  subgraph backend [contêiner backend]
    atcp[Adaptador<br/>Modbus TCP]
    ponte[socat] --> pty["porta serial virtual<br/>ttyRS485-1"]
    fila[Barramento serial<br/>uma porta, uma fila] --> pty
    artu[Adaptadores RTU<br/>unidades 1, 2 e 3] --> fila
  end
  atcp -->|unidades 1 e 2| tcp
  ponte -->|bytes RTU por TCP| linha
```

### 1. Servidor Modbus do simulador

- Código próprio, sem biblioteca: só a função 03 (ler registradores), o cabeçalho TCP e o CRC do RTU. O protótipo coube em cerca de 40 linhas. A imagem do simulador continua sem módulo nativo.
- O TCP usa a porta 1502, uma só para todas as redes TCP, com unidade única entre elas (RN46).
- Cada rede RTU tem a própria porta, a partir da 1503. O número é gravado com a rede, para não mudar depois de um reinício. O limite é de oito linhas, de 1503 a 1510.
- O servidor responde com a última amostra gerada. A resposta inteira sai da mesma amostra.
- Medidor inexistente ou fora do ar: exceção `0x0B` no TCP e silêncio no RTU, como num barramento real. Registrador fora do mapa: exceção `0x02`.
- No RTU, a resposta espera o tempo que os bytes levariam na velocidade da linha. O PTY não impõe velocidade, e sem essa espera um ciclo longo demais só apareceria no equipamento real.
- Cada linha aceita um mestre. Conexão nova encerra a anterior.

### 2. Ponte serial no backend

O estágio final das duas imagens que têm backend (`backend/Dockerfile` e o `Dockerfile` da raiz) instala o `socat`. Um script lê `SERIAL_BRIDGES`, cria uma porta por item e depois inicia o servidor. Este é o script testado:

```sh
#!/bin/sh
# SERIAL_BRIDGES="/tmp/lumitrack/ttyRS485-1=simulator:1503,..." (vazia: nenhuma ponte)
for item in $(printf '%s' "${SERIAL_BRIDGES:-}" | tr ',' ' '); do
    porta=${item%%=*}
    destino=${item#*=}
    mkdir -p "$(dirname "$porta")"
    # $$ é o processo do servidor depois do exec: a ponte termina com ele.
    while kill -0 $$ 2>/dev/null; do
        socat "PTY,link=$porta,raw,echo=0" "TCP:$destino,nodelay" 2>/dev/null &
        ponte=$!
        while kill -0 $$ 2>/dev/null && kill -0 "$ponte" 2>/dev/null; do sleep 1; done
        kill "$ponte" 2>/dev/null
        sleep 1
    done &
done
exec "$@"
```

- O `exec` mantém o Node como processo 1, então ele recebe o `SIGTERM` direto e pode gravar o minuto corrente antes de sair. O teste com `docker stop` confirmou a chegada do sinal.
- Ele entra no `CMD`, e não no `ENTRYPOINT`, para que `docker compose run backend prisma migrate deploy` não abra a ponte.
- No Render, quem inicia o backend é o `deploy/demo-entrypoint.sh`, que passa a chamar o mesmo script.
- O mesmo script atende os quatro ambientes: `simulator:1503` na VPS e `localhost:1503` no Render, em desenvolvimento e no CI. Em desenvolvimento, é preciso ter o `socat` instalado. Os testes foram só em Linux.

### 3. Barramento serial compartilhado (RF54)

- Uma instância por caminho de porta, contada pelos medidores que a usam. O último a sair fecha a porta.
- Uma leitura por vez, com prazo de 500 ms contado a partir do envio. O tempo de espera na fila não entra na conta.
- Depois de uma falha, o barramento desiste daquela unidade até o próximo ciclo. Isso evita que uma resposta atrasada seja lida como resposta de outro pedido. A quantidade de registradores recebida também precisa ser igual à pedida, porque o `jsmodbus` não confere.
- Medidor sem resposta não fecha a porta. Ela é reaberta quando o sistema avisa que fechou (evento `close`) ou quando todas as unidades falham três ciclos seguidos.
- O cadastro recusa um medidor cuja velocidade difere da que já está em uso na porta. A mensagem não cita o outro medidor, que pode ser de outra conta.

### 4. Tipo e escala por grandeza (RF55, RF56)

`extra.registers` guarda um item por grandeza, com os mesmos nomes de campo da amostra:

```json
{
  "unitId": 1,
  "pollingIntervalMs": 2000,
  "registers": {
    "voltage": { "address": 0, "type": "uint16", "scale": 0.01 },
    "powerW": { "address": 12, "type": "uint32", "scale": 0.01 },
    "reactivePowerVar": { "address": 20, "type": "int32", "scale": 0.01 }
  }
}
```

- Tipos: `uint16`, `int16`, `uint32` e `int32`. O RF55 pedia só o tamanho. O sinal entrou porque a potência reativa pode ser negativa.
- Nos tipos de 32 bits, o registrador de endereço menor traz a parte alta.
- `voltage`, `current`, `powerW` e `powerFactor` são obrigatórias. As demais, quando ausentes, aparecem como "-" (RN34).
- Medidor no formato antigo (`currentAddress`, `powerAddress` e os outros) é convertido na leitura da configuração para `uint16` com escala 1. O banco não precisa de migração, e o adaptador conhece um formato só.
- Registradores vizinhos são lidos no mesmo pedido, até 125 por vez. O backend não lê endereços que o usuário não configurou, porque um medidor real pode recusá-los.

### 5. Mapa de registradores do simulador

São 35 registradores seguidos, iguais em TCP e RTU, com endereço a partir de zero. As escalas preservam as casas decimais que o simulador gera.

| Endereço | Grandeza | Tipo | Escala |
|---|---|---|---|
| 0 | `voltage` | `uint16` | 0,01 V |
| 1, 2, 3 | `voltagePhaseA`, `B`, `C` | `uint16` | 0,01 V |
| 4 | `current` | `uint32` | 0,01 A |
| 6, 8, 10 | `currentPhaseA`, `B`, `C` | `uint32` | 0,01 A |
| 12 | `powerW` | `uint32` | 0,01 W |
| 14, 16, 18 | `activePowerPhaseA`, `B`, `C` | `uint32` | 0,01 W |
| 20 | `reactivePowerVar` | `int32` | 0,01 var |
| 22 | `apparentPowerVa` | `uint32` | 0,01 VA |
| 24 | `powerFactor` | `uint16` | 0,001 |
| 25, 26, 27 | `powerFactorPhaseA`, `B`, `C` | `uint16` | 0,001 |
| 28 | `frequencyHz` | `uint16` | 0,001 Hz |
| 29, 30, 31 | `thdVoltagePhaseA`, `B`, `C` | `uint16` | 0,01 % |
| 32, 33, 34 | `thdCurrentPhaseA`, `B`, `C` | `uint16` | 0,01 % |

Esses tipos comportam os tetos de plausibilidade do `IoTDataProcessor` (500 V, 2.000 A, 1 MW, 65 Hz e 100 %). O mapa é do simulador e não reproduz o do CCK 7200D.

### 6. Exposição e acesso

- As portas 1502 a 1510 não são publicadas no `docker-compose.yml` (RNF13).
- As portas seriais listadas em `SERIAL_BRIDGES` pertencem ao simulador. O backend recusa medidor de conta comum que aponte para elas (RN42).
- A comparação usa o caminho real, resolvido a cada conexão. `/tmp/lumitrack/ttyRS485-1` é um atalho para algo como `/dev/pts/0`, e comparar só o texto deixaria esse segundo nome livre. O cadastro também recusa qualquer caminho em `/dev/pts`.

## Alternativas consideradas

- **Simulador Modbus externo no Compose**: não conhece a programação de horários, a soma do medidor geral nem as anomalias do simulador, e seria preciso sincronizar os dois.
- **PTY compartilhado por volume**: testado, não funciona. O volume leva o atalho, mas não o terminal.
- **Montar o `/dev/pts` da VPS nos contêineres**: daria a eles acesso aos terminais do servidor.
- **Módulo de kernel que cria portas seriais ligadas (`tty0tty`)**: exige compilar e carregar um módulo na VPS e no CI, e refazer isso a cada atualização do kernel.
- **Backend lendo RTU direto por TCP, sem porta serial**: testado, funciona com um pequeno adaptador para o `jsmodbus` e dispensa o `socat`. Foi descartado porque deixa sem teste a abertura, o bloqueio e a queda da porta, onde está o defeito do RF54. Conversores RS-485 para Ethernet também funcionam assim, então a opção volta a interessar se um equipamento desses entrar no projeto.
- **`modbus-serial` no simulador**: o servidor RTU dela abre uma porta pelo caminho, o que levaria o módulo nativo `serialport` para a imagem do simulador.
- **Ler cada grandeza em um pedido**: três medidores gastariam 1.665 ms de um ciclo de 2.000 ms, e um deles sem resposta estouraria o tempo.

## Consequências

**Positivas**

- Os adaptadores Modbus TCP e RTU passam a ser exercitados na demonstração e no CI, com o caminho serial real do Node.
- Escala, 32 bits, grandezas por fase e porta compartilhada também servem a medidores físicos. A #315 fica resolvida para Modbus e segue aberta para PROFINET.
- Reiniciar o simulador custa cerca de 2 s de leituras RTU, em vez de 14 s.

**Negativas e custos**

- As duas imagens com backend ganham o pacote `socat` e um processo auxiliar por linha.
- O simulador passa a manter um servidor Modbus próprio. O teste de integração com o adaptador do backend, que usa o `jsmodbus`, serve de conferência independente.
- Com 500 ms de prazo, cada medidor mudo ocupa um quarto do ciclo de 2 s. Uma linha com muitos medidores precisa de intervalo maior.
- O PTY ignora velocidade e paridade. Um medidor cadastrado com a velocidade errada funciona no simulador e falharia num equipamento real.
- O formulário de medidor precisa de campos de tipo e escala (quadros `analise/Medidor-Modbus*` do canvas).

**Falta verificar na implementação**

- `[VERIFICAR: instalação do socat pelo apt na imagem node:24-slim. O teste usou o binário do Ubuntu, porque o ambiente não alcançava os servidores do Debian.]`
- `[VERIFICAR: ordem das palavras de 32 bits, função de leitura e mapa do CCK 7200D, quando houver o manual. Se a ordem for inversa, o tipo ganha uma opção para isso.]`
