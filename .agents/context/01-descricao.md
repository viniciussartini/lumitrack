# 01 — Descrição do Projeto

## Modo de trabalho

**Modo:** `solo`.

> Regras marcadas com **`[EQUIPE]`** ao longo dos context files só se aplicam no modo `equipe`. Todo o resto vale nos dois modos.
>
> **No modo solo, o agente `revisao-codigo` substitui a revisão por pares** — é o controle que compensa a ausência de um segundo par de olhos, e por isso deixa de ser opcional antes do merge.
>
> **Mudou de solo para equipe?** Siga o passo a passo "Migrar de solo para equipe" do `README-DO-KIT.md` — ele cobre a ordem correta (fechar o que estava aberto antes de abrir o acesso): rotação de segredos, branch protection, CODEOWNERS, auditorias, onboarding e offboarding.

## Descrição

### O que é

**LumiTrack** é uma plataforma web de monitoramento de consumo de energia elétrica. Ela coleta leituras de **medidores IoT** em tempo real (tensão, corrente, potência, fator de potência) e as traduz em grandezas que o usuário entende: **consumo em kWh**, **demanda em kW** e **custo em reais**, calculado com a estrutura tarifária da **ANEEL** (REN 1.000/2021), não com uma média estimada.

### O problema

A conta de luz chega uma vez por mês, fechada, agregada e tarde demais. O consumidor brasileiro não consegue responder três perguntas básicas:

1. **Onde** a energia está indo — qual cômodo, qual aparelho.
2. **Quanto** cada um custa de fato, considerando TUSD, TE, ICMS/PIS/COFINS, bandeira tarifária vigente e CIP municipal.
3. **Quando** algo saiu do normal — um equipamento puxando fora da faixa esperada, uma anomalia que só apareceria na fatura 30 dias depois.

### Usuário-alvo

Consumidores de energia no Brasil, pessoa física ou jurídica:

- **Grupo B (baixa tensão)**, o público principal: **B1** residencial, **B2** rural e **B3** demais (comércio, serviços e pequena indústria), com tarifa convencional ou **Tarifa Branca**.
- **Grupo A (média e alta tensão)**: modalidades **Verde** e **Azul**, com demanda contratada, ultrapassagem e energia reativa excedente.
- **Mercado Livre de Energia (ACL)**: registro de contratos e comparação com o mercado cativo.

## Modelo de domínio

Uma hierarquia de três níveis, com medição opcional em qualquer um deles:

```text
Propriedade (unidade consumidora, com distribuidora e sistema elétrico)
  └─ Área (cômodo, setor, galpão)
       └─ Aparelho (equipamento individual)
```

Um **Medidor** se vincula a exatamente um alvo — Propriedade, Área **ou** Aparelho — e no máximo um medidor por alvo. Isso permite tanto medir a unidade inteira quanto instrumentar só a geladeira, sem mudar o modelo. A posse de qualquer recurso é resolvida pela cadeia `Medidor → alvo → Propriedade → Usuário`.

## O que o produto entrega hoje

- **Ingestão IoT multiprotocolo**: MQTT, Modbus TCP/RTU, EtherNet/IP, PROFINET, RS232 e RS485; amostras (~1/s) agregadas em leituras por minuto com médias ponderadas por tempo. O **PROFIBUS** é um stub deliberado: aceito no cadastro, não conecta. Só o MQTT é exercitado de ponta a ponta, pelo simulador.
- **Consumo e custo** em qualquer nível da hierarquia, por minuto, hora, dia, mês ou ano.
- **Tarifação fiel**: decomposição TUSD + TE com tributos calculados "por dentro", bandeira tarifária sincronizada com a fonte oficial, CIP municipal e piso de disponibilidade (30/50/100 kWh conforme mono/bi/trifásico). Tarifas vêm de carga inicial (seed), sem atualização automática.
- **Comparações e planejamento**: Tarifa Branca, Mercado Livre, comparação de dois períodos, simulação de custo e metas anuais com alerta.
- **Alertas** por faixa de potência (com anti-flapping por amostras consecutivas e histórico de episódios) e de ultrapassagem de demanda.
- **Tempo real**: leituras, disparos de alerta e notificações entregues ao navegador via SSE.
- **Relatórios** em PDF ou CSV, sob demanda ou agendados por e-mail.
- **Segurança e conformidade**: verificação em duas etapas (TOTP), sessões ativas, RBAC mínimo, trilha de auditoria com redação de PII, criptografia de PII em repouso, guard de SSRF nas conexões de saída, consentimento versionado, exportação dos dados pessoais e expurgo automático por retenção. Os laudos de auditoria ficam em `.agents/docs/*-audit.md`; o que falta tratar está no roadmap.
- **Simulador de dispositivos IoT** (`iot-simulator/`) e seed de demonstração, para operar o produto ponta a ponta sem hardware físico.

## Estágio

Projeto **solo, maduro e em evolução**, não é greenfield. Está **em produção como demonstração permanente** (sem operação comercial nem titulares reais), numa VPS no Brasil, com um ambiente de staging separado (`.agents/docs/DEPLOY.md`).

O backend é um monólito modular, com um diretório por domínio. A suíte cobre unidade, integração HTTP e E2E (Playwright). O CI roda o mesmo script do CI local, mais E2E, secret scanning (gitleaks), CodeQL e revisão de dependências. As decisões estruturais estão registradas em `.agents/docs/adr/` (índice em `.agents/docs/README.md`); o que permanece em aberto está em `07-decisoes-em-aberto.md`.

O andamento das fases está em `.agents/docs/roadmap.md`: concluídas as Fases 1–30, 32 e 33; a Fase 31 está adiada; faltam as Fases 34–36 (endurecimento de segurança, ingestão e qualidade). Não há aplicativo móvel.
