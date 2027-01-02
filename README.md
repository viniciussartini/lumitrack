# LumiTrack

Plataforma web que mede o consumo de energia elétrica e o traduz em reais. Ela recebe leituras de medidores IoT em tempo real e calcula o custo pelas regras tarifárias da ANEEL, para quem precisa saber onde a energia está indo antes de a conta chegar.

É um projeto de portfólio pessoal, publicado em produção como demonstração.

## O problema

A conta de luz chega uma vez por mês, com um total só. Não dá para saber qual cômodo ou aparelho gastou mais, nem quando um equipamento começou a puxar mais que o normal. Com um medidor no ponto de interesse, o LumiTrack mostra o custo daquela parte e avisa quando ela sai da faixa.

## O que ele faz

### Medição e análise

- Organiza o consumo em Propriedade, Área e Aparelho, com um medidor em qualquer um dos três níveis.
- Recebe as leituras por MQTT e outros protocolos industriais e as agrega por minuto.
- Mostra consumo em kWh por minuto, hora, dia, mês ou ano.
- Analisa grandezas elétricas por fase (tensão, corrente, potências, fator de potência, frequência e distorção harmônica), ao vivo e no histórico.
- Compara dois períodos quaisquer do mesmo ponto de medição.

### Custo

- Grupo B (baixa tensão): tarifa convencional e Tarifa Branca, com impostos, bandeira tarifária, iluminação pública e custo de disponibilidade.
- Grupo A (média e alta tensão): modalidades Horária Verde e Azul, demanda medida, ultrapassagem e energia reativa excedente.
- Mercado Livre de Energia: registro do contrato, conta calculada com o preço negociado e comparação com o mercado cativo.
- Usa o consumo real do usuário para mostrar se compensa mudar para a Tarifa Branca ou para o Mercado Livre.

### Acompanhamento

- Alertas por faixa de potência, por ultrapassagem de demanda e por meta.
- Metas mensais de consumo, custo e demanda.
- Relatórios de consumo, mensal, demanda, qualidade de energia e alertas, em PDF ou CSV, sob demanda ou agendados por e-mail. O PDF traz capa, indicadores e, conforme o tipo, gráficos e tabelas.
- Simulação de custo sem gravar nada.

### Conta e privacidade

- Verificação em duas etapas, lista de sessões ativas e encerramento remoto.
- Exportação e exclusão dos próprios dados, como prevê a LGPD.
- CPF, CNPJ, endereço e credenciais de medidor criptografados no banco.

## O que ainda não faz

- O PROFIBUS aparece no cadastro de medidor, mas o adaptador não conecta: falta o SDK do fabricante e o hardware.
- Só o MQTT é exercitado de ponta a ponta, com o simulador. Os demais protocolos não foram validados com equipamento real.
- Os valores das tarifas vêm da carga inicial do banco. Ainda não há tela para atualizá-los.
- Não há aplicativo móvel.

## A instância pública é uma demonstração

- O cadastro de usuários está desativado. O acesso é por duas contas de demonstração, com um botão na tela de login.
- Os dados são fictícios: CPF e CNPJ válidos no cálculo, mas nunca emitidos, e-mails em domínio inexistente e consumo gerado por simulação.
- Se o projeto passar a atender usuários reais, a hospedagem já está em infraestrutura brasileira.

## Como é construído

Um monólito modular em TypeScript, com o frontend separado e um simulador de medidores para operar o produto sem hardware.

```mermaid
flowchart LR
    SIM["Simulador ou medidor"] -- MQTT e outros --> API["Backend<br/>Node.js + Express"]
    API --> DB[("PostgreSQL")]
    WEB["Frontend<br/>React"] -- HTTPS --> API
    API -- "tempo real (SSE)" --> WEB
```

| Parte | Tecnologias | Documentação |
| --- | --- | --- |
| Backend | Node.js, Express, Prisma, PostgreSQL, Zod | [backend/README.md](backend/README.md) |
| Frontend | React, Vite, Tailwind CSS, TanStack Query | [frontend/README.md](frontend/README.md) |
| Simulador IoT | Node.js, broker MQTT embutido, React | [iot-simulator/README.md](iot-simulator/README.md) |

A cada mudança, o CI roda tipagem estrita, lint, regras de dependência entre módulos, testes de unidade, integração e ponta a ponta, análise estática de segurança e varredura de segredos.

## Como rodar

Você precisa de Node.js 24 e PostgreSQL. Os três projetos são independentes, cada um com suas dependências. Siga nesta ordem, cada um num terminal:

1. **Backend**: [instruções](backend/README.md#como-rodar). Crie o banco, preencha as variáveis e carregue os dados de demonstração. A API responde em `http://localhost:3333`.
2. **Frontend**: [instruções](frontend/README.md#como-rodar). A aplicação abre em `http://localhost:5173`.
3. **Simulador**: [instruções](iot-simulator/README.md#como-rodar). Sem ele o painel fica sem leituras ao vivo.

## Próximos passos

- Cadastro dos parâmetros tarifários com histórico de vigência.
- Modbus no simulador.
- Hardware próprio para medir grandezas elétricas e qualidade de energia.
- Testes com medidores comerciais.

O detalhamento está no [roadmap](.agents/docs/roadmap.md). A motivação, o contexto regulatório e a origem acadêmica estão no [wiki](https://github.com/viniciussartini/lumitrack/wiki).

## Desenvolvimento com agentes de IA

Boa parte do código, da documentação e das revisões foi feita com agentes de IA, guiados por um kit criado pelo autor e versionado neste repositório: contexto de arquitetura, padrões de segurança e qualidade, convenções de git e procedimentos para planejar, construir, corrigir e auditar. O kit é livre junto com o código. Veja o [guia do kit](README-DO-KIT.md).

## Como participar

Issues e pull requests são bem-vindos. Antes de um PR grande, abra uma issue com um dos [modelos](.github/ISSUE_TEMPLATE/) para alinhar o escopo. O projeto usa [Conventional Commits](https://www.conventionalcommits.org/) e o [modelo de PR](.github/PULL_REQUEST_TEMPLATE.md).

Você pode criar um fork. Referencie este repositório ([`viniciussartini/lumitrack`](https://github.com/viniciussartini/lumitrack)) e o autor original em qualquer distribuição ou README derivado.

### Antes de operar um fork

> O texto abaixo descreve obrigações legais e não é parecer jurídico. Consulte um advogado ou encarregado de dados antes de operar um fork com dados pessoais reais.

Um fork comercial, ou com cadastro aberto ao público, assume duas obrigações que a demonstração não precisa cumprir:

- **GPL-3.0:** o fork continua aberto sob a mesma licença, publica o código modificado e preserva a atribuição.
- **LGPD (Lei nº 13.709/2018):** quem trata dados de pessoas reais vira controlador. Isso inclui definir a base legal de cada operação, manter canal com o titular e registro das operações, contratar o tratamento com cada operador (e-mail, hospedagem, monitoramento) e adotar cláusulas-padrão se algum operador estiver fora do Brasil.

## Licença

[GNU General Public License v3.0](LICENSE).
