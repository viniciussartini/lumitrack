# Entrega: arquivos, inglês, Word e PDF

## Organização em `docs/`

Respeite a estrutura que o projeto já tem. Se não houver nenhuma:

```text
README.md                    porta de entrada, com links para o resto
CONTRIBUTING.md
CHANGELOG.md
docs/
  produto/                   visao.md, requisitos.md, glossario.md
  arquitetura/               visao-geral.md, dados.md, integracoes.md, adr/
  desenvolvimento/           api.md
  operacao/                  deploy.md, runbook.md
  usuario/                   manual.md, administracao.md
  entrega/                   termo-de-entrega.md
  rastreabilidade.md
```

Crie só as pastas usadas. Com o claude-kit, requisitos e ADRs ficam nas pastas do kit, e o README aponta para eles. Nomes de arquivo em minúsculas, sem acento nem espaço.

## Diagramas

Mermaid, no próprio Markdown. Um diagrama responde a uma pergunta; com mais de uns 12 elementos, divida.

- Escreva antes ou depois dele uma frase com a informação principal, para quem não consegue ver a imagem.
- Dê nome às setas ("envia pedido", "lê saldo").
- Não use cor como única diferença.
- Confira a sintaxe renderizando, se houver ferramenta; se não, avise que o diagrama não foi renderizado.

## Acessibilidade

Hierarquia de títulos sem saltos, texto alternativo que diga o que a imagem mostra, link com texto descritivo (nunca "clique aqui"), tabela com cabeçalho e sem célula mesclada.

## Versão em inglês

Arquivo ao lado do original: `README.en.md`, `manual.en.md`. No topo de cada um, um link para o outro idioma.

- Adapte em vez de traduzir literalmente: frases curtas, imperativo nas instruções, "you" para o leitor.
- Não traduza código, comando, variável, caminho, ID de requisito nem texto de tela que só existe em português; neste caso, dê a tradução entre parênteses.
- Fixe os termos no glossário antes de começar.
- Evite "It is important to note", "simply", "seamless", "robust", "leverage" e orações finais com -ing ("ensuring security").
- Mantenha a força das obrigações: "deve" é "must" (ou "shall", se o projeto adotar), "pode" é "may" ou "can", conforme o sentido.
- Carimbe com o original como fonte, para o verificador avisar quando o português mudar: `<!-- doc: fontes=docs/usuario/manual.md -->`.

Traduza só o que terá leitor em inglês. README e API costumam bastar.

## Word e PDF

1. Feche os marcadores no Markdown. Se algum precisar ficar, avise o usuário antes de gerar.
2. **Word:** use a skill de `.docx` do ambiente, se houver; senão, `pandoc`. Aplique estilos de título reais, para o sumário ser automático.
3. **PDF:** gere a partir do Word já conferido, para os dois ficarem iguais.
4. Converta os diagramas Mermaid em imagem antes, com texto alternativo. O Word não os renderiza. Sem ferramenta para isso, peça ao usuário para exportar ou para autorizar a instalação; não entregue o código do diagrama no lugar da figura.
5. Troque os links relativos: num arquivo enviado por e-mail eles não abrem. Aponte para a URL do repositório, se o leitor tiver acesso, ou para a seção correspondente.
6. Abra o resultado e olhe as páginas: tabela cortada, figura ilegível, título solto no fim.

**Documento para cliente ou empresa** leva capa e controle de versão. Use o modelo da organização, se existir:

| Versão | Data | Autor | Alteração |
|---|---|---|---|
| 1.0 | [PREENCHER] | [PREENCHER] | Primeira versão |

Na capa: nome do projeto, título, versão, data, autor e classificação de sigilo definida pelo usuário.

Arquivo gerado não é editado à mão. Guarde-o fora do repositório ou em `docs/entrega/`, conforme a preferência do usuário.
