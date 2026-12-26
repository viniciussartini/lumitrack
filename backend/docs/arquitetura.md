<!-- doc: fontes=backend/src/app.ts,backend/src/server.ts,backend/prisma/schema.prisma,backend/src/modules/iot/**/*.ts verificado=2026-12-26 hash=3a4499e6f80e -->

# Arquitetura do backend

Monólito modular: um processo serve a API e também recebe as leituras dos medidores. Cada domínio tem seu diretório, e o `depcruise` barra dependências proibidas entre eles. Os princípios valem para o projeto todo e estão em [03-arquitetura.md](../../.agents/context/03-arquitetura.md).

## Camadas

```text
*.routes.ts → *.controller.ts → *.service.ts → *.repository.ts
```

| Arquivo | Responsabilidade |
| --- | --- |
| `*.schema.ts` | Valida a entrada com Zod |
| `*.controller.ts` | Traduz HTTP para o domínio, sem regra de negócio |
| `*.service.ts` | Regra de negócio, testável sem Express |
| `*.repository.ts` | Acesso ao banco |

As dependências são injetadas em [app.ts](../src/app.ts), o ponto único de montagem. Os testes criam a aplicação por ele, com um banco de teste.

## Módulos

| Módulo | Responsabilidade |
| --- | --- |
| `user`, `auth`, `session` | Conta, login, verificação em duas etapas e sessões ativas |
| `export`, `admin` | Exportação de dados pessoais e trilha de auditoria |
| `property`, `area`, `device` | Hierarquia do consumidor |
| `distributor`, `tariff-flag` | Distribuidoras e bandeira tarifária, sincronizada com a ANEEL |
| `meter`, `iot` | Medidores, leituras, recepção e tempo real |
| `consumption`, `simulation` | Consumo, custo, comparações e simulação |
| `demand`, `demand-alert` | Demanda do Grupo A e alerta de ultrapassagem |
| `acl-contract`, `pld-quote` | Mercado Livre de Energia |
| `alert`, `alert-event`, `notification` | Alertas de potência, histórico e avisos |
| `goal` | Metas e alerta de meta |
| `report`, `report-schedule` | Relatórios e envio agendado |

O que não pertence a um domínio fica em `src/shared/`: criptografia, auditoria, tarifação, retenção, segurança (CSRF, proteção contra SSRF, redirecionamento HTTPS), middlewares, SSE, logger e banco.

## Caminho de uma requisição

```mermaid
flowchart LR
    REQ["Requisição"] --> H["Host canônico e HTTPS<br/>(só em produção)"]
    H --> S["helmet, CORS, compressão"]
    S --> L["Cookies, log sem dados pessoais,<br/>limite de requisições, JSON"]
    L --> A{"Rota pública?"}
    A -- não --> AU["authenticate"]
    A -- sim --> M["Módulo"]
    AU --> M
    M --> DB[("PostgreSQL")]
```

`authenticate` consulta no banco se o token foi revogado ou expirou, e relê o papel do usuário. `/health` responde antes dos cookies, do log e do limite, para o monitor externo.

## Tarefas em segundo plano

Sobem em [server.ts](../src/server.ts), no mesmo processo:

| Tarefa | Quando roda | O que faz |
| --- | --- | --- |
| Gravação por minuto | A cada minuto cheio | Persiste as leituras acumuladas |
| Demanda | A cada minuto | Apura a demanda por janela de 15 minutos e avalia o alerta |
| Alerta de meta | A cada 15 minutos | Compara o realizado com a meta |
| Relatórios agendados | A cada 15 minutos | Gera e envia por e-mail |
| Bandeira tarifária | Uma vez por dia | Busca a bandeira na fonte oficial |
| Expurgo | Uma vez por dia | Apaga dados vencidos |

No desligamento, o servidor grava o minuto em andamento antes de encerrar.

## Modelo de dados

A fonte é o [schema.prisma](../prisma/schema.prisma), com os campos e os índices. Abaixo, só os relacionamentos.

```mermaid
erDiagram
    User ||--o{ AuthToken : tem
    User ||--o{ RefreshToken : tem
    User ||--o{ PasswordReset : pede
    User ||--o{ EmailChange : pede
    User ||--o{ MfaBackupCode : tem
    User |o--o{ AuditLog : gera
    User ||--o{ Property : possui
    User ||--o{ Report : emite
    User ||--o{ ReportSchedule : agenda
    User ||--o{ Goal : define

    EnergyDistributor ||--o{ Property : abastece
    EnergyDistributor ||--o{ TariffEnergyRate : tarifa
    EnergyDistributor ||--o{ TariffDemandRate : tarifa
    EnergyDistributor ||--o{ GroupBEnergyRate : tarifa

    Property ||--o{ Area : contem
    Area ||--o{ Device : contem
    Property |o--o| Meter : medida
    Area |o--o| Meter : medida
    Device |o--o| Meter : medido
    Property ||--o{ AclContract : contrata
    Property ||--o{ Goal : tem

    Meter ||--o{ MeterReading : produz
    Meter ||--o{ MeterDemandRollup : resume
    Meter ||--o{ Alert : monitorado
    Meter ||--o{ DemandAlert : monitorado
    Alert ||--o{ AlertTriggerEvent : dispara
```

Sem relacionamento com os demais: `TariffFlagConfig` (bandeira vigente), `TariffFlagHistory` e `PldQuote`.

## Da leitura ao banco

```mermaid
sequenceDiagram
    participant C as Conexão do protocolo
    participant P as Processador
    participant B as Acumulador do minuto
    participant A as Avaliador de alertas
    participant S as Stream SSE
    participant DB as PostgreSQL

    C->>P: amostra (cerca de 1 por segundo)
    P->>P: descarta se for inválida
    P->>B: acumula, ponderada pelo tempo
    P->>A: avalia o alerta
    P->>S: envia ao navegador
    Note over B,DB: a cada minuto cheio
    B->>DB: grava uma leitura por medidor
    Note over B: se a gravação falhar, a amostra volta ao acumulador
```

O horário da leitura é o do servidor, não o do medidor.

## Alerta de potência

O alerta abre depois de 3 amostras seguidas fora da faixa e fecha depois de 5 dentro dela, para não ficar alternando.

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Disparado: 3 amostras seguidas fora
    Disparado --> Normal: 5 amostras seguidas dentro
    Disparado --> Normal: alerta desligado ou excluído
```

Ao fechar, o episódio é gravado com duração e potências mínima, média e máxima, e gera uma notificação.

## Sessão web

```mermaid
sequenceDiagram
    actor C as Navegador
    participant API
    participant DB as PostgreSQL

    C->>API: POST /auth/login
    API->>DB: confere a senha
    API-->>C: cookies de sessão, renovação e CSRF
    C->>API: POST /auth/refresh
    API->>DB: revoga o token antigo e cria outro
    API-->>C: novos cookies
    C->>API: POST /auth/refresh com token já trocado
    alt dentro de 5 s (duas abas)
        API-->>C: sessão nova
    else reuso de fato
        API->>DB: encerra todas as sessões
        API-->>C: 401
    end
```

## Stream a partir de outra origem

Na demonstração pública de staging, a API e a aplicação ficam em origens diferentes, e o cookie não acompanha a conexão SSE. O navegador pede um ticket pela mesma origem (`POST /api/iot/stream-ticket`) e abre `GET /api/iot/stream?ticket=...` direto na API. O ticket vale 30 s e uma única conexão. Decisão registrada na [ADR-0010](../../.agents/docs/adr/0010-demo-publica-free-tier-render-neon.md).
