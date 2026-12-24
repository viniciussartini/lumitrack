# Documentos de arquitetura

O leitor quer saber onde mexer, o que quebra se mexer e por que está assim.

## Visão geral

Baseada no modelo C4: contexto e contêineres bastam na maioria dos projetos. Desça a componentes só em módulo complexo, e nunca ao nível de classe, que o código já mostra.

```markdown
# Arquitetura

[Estilo adotado e o motivo principal, em até quatro frases, com link para o ADR.]

## Contexto
[Diagrama: usuários e sistemas externos.]

## Partes do sistema
[Diagrama: aplicações, banco, filas, com protocolo nas setas.]
| Parte | Responsabilidade | Tecnologia | Onde fica |

## Módulos e fronteiras
| Módulo | Responsável por | Depende de | Não pode |

## Fluxos principais
[Dois ou três, em diagrama de sequência, com o que acontece na falha.]

## Preocupações transversais
[Autenticação, erros, logs, configuração, transações: onde ficam e como usar.]

## Decisões
[Lista de ADRs com uma linha cada.]

## Limites e dívidas conhecidas
```

Exemplo de diagrama de contêineres com `flowchart`, que renderiza no GitHub:

```mermaid
flowchart LR
  usuario([Operador]) -->|usa, HTTPS| web[Aplicação web<br/>React]
  web -->|JSON, HTTPS| api[API<br/>Node.js]
  api -->|SQL| banco[(PostgreSQL)]
  api -->|envia e-mail| email[Serviço de e-mail<br/>externo]
```

A coluna "Não pode" registra as fronteiras: "não acessa tabela de outro módulo". Se uma ferramenta impõe a regra (dependency-cruiser, ArchUnit), cite-a.

## ADR

Um por decisão difícil de reverter ou que alguém vai questionar. Use o template do projeto; sem um:

```markdown
# ADR-0001: [Decisão em uma frase]

- **Data:** AAAA-MM-DD
- **Situação:** proposta | aceita | substituída por ADR-XXXX

## Contexto
[O problema, as restrições e o requisito que pesou.]

## Decisão
[O que foi escolhido, no presente: "O sistema usa...".]

## Alternativas consideradas
[Cada uma com o ponto a favor e o motivo de ter ficado de fora.]

## Consequências
[O que melhora, o que piora e o que passa a ser obrigação.]
```

- Todo ADR tem custo nas consequências. Se só há vantagem, falta pensar.
- ADR aceito não é reescrito; um novo o substitui.
- **ADR retroativo:** quando a decisão já está no código, pergunte o motivo e as alternativas a quem decidiu. Registre a data real da decisão, se conhecida, e que o registro é posterior. Não invente alternativas que ninguém avaliou.

## Modelo de dados

```markdown
# Modelo de dados

[Diagrama erDiagram com as entidades centrais.]

## [Entidade]
[O que representa no negócio.]
| Campo | Tipo | Obrigatório | Significado e regra |
**Relações e exclusão:** [o que acontece com os filhos]
**Índices que importam:** [e a consulta que atendem]
**Dados pessoais:** [quais, finalidade, retenção]
```

Não repita o que o esquema já diz. Documente o que ele não mostra: significado, unidade, valores possíveis de um status e quem pode mudá-los.

## Integrações

Por serviço externo: finalidade, dados enviados e recebidos, autenticação (o mecanismo, nunca a credencial), limite de uso, tempo máximo, novas tentativas, o que o usuário vê quando falha, ambiente de teste e contato.

## Segurança

Autenticação, autorização (matriz de perfil por ação), dados sensíveis e como são protegidos, registros de auditoria, gestão de segredos e como relatar vulnerabilidade.

- Afirme só o controle que você localizou. "O sistema é seguro" não é informação.
- Vulnerabilidade aberta não entra em documento público. Relate ao usuário em separado.
- No claude-kit, as regras vivem em `05`, `09` e `11`; aqui descreva o que foi implementado.

Matriz de permissões:

| Ação | Operador | Gestor | Administrador |
|---|---|---|---|
| Registrar leitura | Sim | Sim | Sim |
| Fechar mês | Não | Sim | Sim |
