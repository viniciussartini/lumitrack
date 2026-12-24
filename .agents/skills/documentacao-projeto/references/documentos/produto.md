# Documentos de produto

## Visão e escopo

Uma ou duas páginas. No claude-kit, corresponde a `01-descricao.md`.

```markdown
# [Projeto]

[O que é, para quem e que problema resolve, em até três frases.]

## Problema
[Situação atual, quem é afetado e a consequência. Separe o observado do suposto.]

## Usuários
| Perfil | O que precisa fazer | Hoje faz como |

## Objetivos
| Objetivo | Como medir | Meta |

## Escopo da primeira versão
## Fora do escopo
## Restrições
## Suposições e riscos
| Suposição | Se estiver errada | Como confirmar |
```

## Requisitos

No claude-kit, `02-requisitos.md`. Siga o formato de ID que o projeto já usa; sem um, `RF01`, `RNF01`, `RN01`, `FNC001`.

| Tipo | O que é | Forma |
|---|---|---|
| RF | O que o sistema permite fazer | "O sistema deve permitir que [ator] [ação] [objeto]." |
| RNF | Com que qualidade | Medida, condição e forma de verificar |
| RN | Regra do negócio, válida até sem o sistema | "[Condição], [consequência]." |
| FNC | Funcionamento passo a passo | Sequência numerada com desvios |

**RF**

```markdown
### RF03: Registrar leitura
O sistema deve permitir que o operador registre a leitura de um medidor.

- **Prioridade:** [a escala do projeto]
- **Regras:** RN02, RN05
- **Critérios de aceite:**
  1. Dado um medidor ativo, quando o operador informa um valor maior ou igual ao anterior, então a leitura é gravada com data e autor.
  2. Dado um valor menor que o anterior, quando o operador confirma, então o sistema pede uma justificativa antes de gravar.
```

- Um requisito, uma capacidade. "Cadastrar e exportar" são dois.
- Descreva o que, não como: "autenticar por e-mail e senha", e não "usar JWT".
- Inclua critério para erro e para falta de permissão.

**RNF:** troque adjetivo por número e condição.

| Vago | Verificável |
|---|---|
| Deve ser rápido | 95% das consultas respondem em até 300 ms com 50 usuários simultâneos |
| Deve ser seguro | Cinco tentativas de login falhas bloqueiam a conta por 15 minutos |
| Deve ser acessível | As telas atendem à WCAG 2.2, nível AA |

Os números são do usuário. Sugira um valor de partida, identifique como sugestão e peça confirmação. Para não esquecer categoria, percorra a ISO/IEC 25010: desempenho, compatibilidade, interação, confiabilidade, segurança, manutenibilidade, flexibilidade. Registre só o que importa.

**RN:** cite a origem quando for lei, contrato ou política interna, e confirme a referência.

**FNC**

```markdown
### FNC002: Fechamento mensal
**Ator:** gestor · **Início:** todas as leituras do mês registradas · **Requisitos:** RF08, RN04

1. O gestor escolhe o mês.
2. O sistema mostra o consumo por setor e as leituras pendentes.
3. O gestor confirma.
4. O sistema bloqueia as leituras do mês e gera o relatório.

**Desvios**
- 2a. Há leituras pendentes: o sistema lista os medidores e impede a confirmação.

**Resultado:** mês fechado, com data e autor.
```

Use caso de uso em UML só se a instituição exigir; FNC cobre a mesma informação.

## Glossário

Os termos do negócio com o nome usado no código, para conversa, tela e banco falarem a mesma língua:

| Termo | Significado | No código | Inglês |
|---|---|---|---|

Inclua o que confunde: palavras com dois sentidos, siglas internas, termos parecidos que não são sinônimos.
