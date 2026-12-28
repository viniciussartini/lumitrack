# Modo concepção

Transforma uma ideia em descrição e requisitos que outra pessoa, ou o Claude Code, consiga implementar sem adivinhar.

## 1. Questionar a ideia

Antes de escrever, teste o problema. Faça poucas perguntas por vez, começando pelas que podem mudar tudo:

1. **Problema:** quem sofre com isso, com que frequência, e o que faz hoje?
2. **Evidência:** isso foi observado, relatado por alguém ou é suposição?
3. **Usuário:** quem usa, quem paga, quem administra?
4. **Alternativas:** por que planilha, processo manual ou produto pronto não resolvem?
5. **Resultado:** o que muda para o usuário, e como medir?
6. **Limites:** prazo, equipe, custo, integração obrigatória, lei aplicável.

Diga com franqueza onde a ideia está fraca, com o motivo e uma forma barata de testar. Registre a suposição como suposição; ela não vira fato só porque entrou no documento.

Para cada escolha em aberto, ofereça duas ou três opções, a sua recomendação e a consequência prática. Se o usuário não souber decidir, registre como decisão em aberto e siga.

## 2. Fechar o escopo

- **Entra na primeira versão:** o menor conjunto que resolve o problema de um usuário real, do começo ao fim.
- **Fica para depois:** com o motivo.
- **Não faz parte:** o que alguém poderia esperar e não terá.

Essa última lista evita mais discussão do que as outras duas.

## 3. Descobrir o que ninguém disse

Percorra cada fluxo e pergunte:

- E se estiver vazio, repetido, no limite, sem internet ou com dois usuários ao mesmo tempo?
- Quem pode ver, criar, alterar e excluir? O que acontece com os dados de quem sai?
- O que precisa ficar registrado para auditoria?
- Há dado pessoal ou sensível? Com que finalidade, base legal e prazo de retenção (LGPD)?
- Qual o volume esperado de usuários, registros e acessos?
- Funciona no celular, no teclado e com leitor de tela?

## 4. Redigir

Use `documentos/produto.md`. Entregue primeiro a descrição, valide, e depois os requisitos por módulo.

**Se você está no repositório do projeto e ele usa o claude-kit**, escreva em `01-descricao.md` e `02-requisitos.md` da pasta de contexto, depois da aprovação do texto. Decisão em aberto vai para o `07`.

**No chat, sem acesso ao repositório**, gere `01-descricao.md` e `02-requisitos.md` prontos para a pasta de contexto. Peça os arquivos do kit se não estiverem disponíveis e preserve títulos e ordem. Sem eles, use as categorias do kit: RF, RNF, RN e FNC (funcionamento passo a passo).

Arquitetura e stack vêm depois dos requisitos. No kit, quem conduz essa parte é a skill `scaffold-projeto`; aqui, registre só as restrições que o usuário já impôs.

## 5. Conferir antes de entregar

- [ ] Cada objetivo tem ao menos um requisito, e cada requisito serve a um objetivo
- [ ] Todo requisito pode ser testado; nenhum depende de "rápido", "fácil" ou "adequado"
- [ ] Nenhum requisito contradiz outro ou uma regra de negócio
- [ ] Todo ator citado existe na descrição e tem permissões definidas
- [ ] Fluxos têm caminho de erro
- [ ] Suposições e decisões em aberto estão listadas

## 6. Passar para o desenvolvimento

No repositório com o kit, o próximo passo é a `scaffold-projeto` (projeto novo) ou a `planejar-roadmap` (projeto que já tem arquitetura). No chat, diga onde colocar cada arquivo, quais decisões bloqueiam o início e quais podem esperar.
