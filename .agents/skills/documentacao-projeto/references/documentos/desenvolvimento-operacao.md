# Documentos de desenvolvimento e operação

## README

Em um minuto o leitor sabe o que é; em poucos comandos, está rodando.

```markdown
# [Projeto]

[O que faz e para quem, em uma ou duas frases.]

## Pré-requisitos
[Com versão, tirada do manifesto ou da configuração.]

## Como rodar
[Passos numerados, do clone à tela aberta. Resultado esperado no fim.]

## Configuração
| Variável | Para que serve | Obrigatória | Exemplo |

## Comandos
| Comando | O que faz |

## Estrutura
[Só as pastas que orientam, com uma linha cada.]

## Documentação
[Links.]

## Licença e contato
```

- Siga os passos em ambiente limpo, se puder. Se não executou, diga ao usuário.
- Comandos vêm de `package.json`, `Makefile`, `pom.xml` ou CI, nunca de memória.
- Inclua os dois ou três erros que quase todo mundo encontra ao instalar, se forem conhecidos.
- Se a equipe usa mais de um sistema operacional, mostre a diferença onde ela existir.

## API

Havendo OpenAPI, ela é a fonte da referência. Escreva aqui o que ela não explica: autenticação, convenções, fluxos entre rotas. Sem OpenAPI, documente em Markdown e sugira adotá-la.

```markdown
# API

## Convenções
[URL base, versão, formato de data, paginação, idioma das mensagens.]

## Autenticação
## Erros
[Formato único e tabela de códigos com o que o cliente deve fazer.]

## [Recurso]
### Criar leitura
`POST /leituras`

[O que faz e quem pode.] Requisito: RF03.

| Campo | Tipo | Obrigatório | Regra |

[Exemplo de requisição]
[Exemplo de resposta]

| Código | Quando | O que fazer |
```

Tire as regras da validação e do teste, e não só do tipo. Exemplo com dados fictícios e coerentes entre requisição e resposta.

## Guia de contribuição

Preparar o ambiente, criar a branch, padrão de commit, testes exigidos, abrir PR, critérios de revisão. Aponte para as convenções do projeto (`08-convencoes-git.md` no kit) em vez de repeti-las.

## Deploy

```markdown
# Deploy

| Ambiente | Endereço | Publica quando | Quem pode |

## Antes de publicar
## Publicar
## Conferir
[O que verificar, onde e qual resultado indica sucesso.]
## Voltar à versão anterior
[Passos e o que acontece com migrações de banco.]
```

O caminho de volta é obrigatório. Se não existir, esse é um achado para o usuário, não uma seção a omitir.

## Runbook

Para alguém cansado, às três da manhã. Um procedimento por problema:

```markdown
## A fila parou de processar

**Sinais:** [alerta, mensagem ou sintoma]
**Impacto:** [quem é afetado]

### Conferir
1. [Comando e o que o resultado significa]

### Resolver
1. [Ação]

### Confirmar
[Como saber que voltou]

**Se não resolver:** [quem acionar]
```

- Escreva só procedimento que alguém executou ou que você consegue confirmar. Os demais levam `[VERIFICAR: procedimento não testado]`.
- Comando destrutivo traz aviso antes e a forma de desfazer.
- Backup: além de como fazer, como restaurar e quando a restauração foi testada.

## Changelog

Formato Keep a Changelog, para pessoas: o que mudou para quem usa, e não a lista de commits.

```markdown
## [1.2.0] - AAAA-MM-DD

### Adicionado
- Justificativa obrigatória quando a leitura é menor que a anterior.

### Corrigido
- O relatório mensal deixava de fora o último dia do mês.
```

Categorias: Adicionado, Alterado, Obsoleto, Removido, Corrigido, Segurança. Mudança que exige ação do leitor vem primeiro, com o que fazer. Se o projeto já registra o histórico em outro lugar, como `log/entries/` no kit, resuma a partir dele.
