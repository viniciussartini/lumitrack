# Escrita técnica, clara e humanizada

Os padrões da segunda parte foram adaptados da skill `humanizer`, que se baseia em "Signs of AI writing", da Wikipédia em inglês (WikiProject AI Cleanup).

## Escrever para quem vai usar

Defina o leitor antes do texto e ajuste o nível:

| Leitor | Já sabe | Precisa |
|---|---|---|
| Usuário final | O próprio trabalho | Concluir a tarefa, sem termos de programação |
| Administrador | Usar o sistema | Configurar, dar acesso, resolver o comum |
| Cliente ou gestor | O problema do negócio | Escopo, prazo, riscos, o que recebe |
| Desenvolvedor novo no projeto | Programar | Rodar, achar as coisas, entender os porquês |
| Quem está de plantão | O sistema, sob pressão | O próximo passo, sem teoria |

- **Comece pelo que o leitor veio buscar.** Contexto vem depois, se ajudar.
- **Um documento, uma função.** Ensinar, orientar uma tarefa, servir de consulta e explicar conceitos pedem textos diferentes (é a divisão do Diátaxis). Misturados, nenhum funciona.
- **Explique o termo no primeiro uso**, numa frase curta: "idempotente (repetir a chamada não duplica o efeito)". Siglas também.
- **Um conceito, um nome.** Se o código diz `pedido`, o texto não alterna entre "pedido", "ordem" e "solicitação". Use o glossário.
- **Exemplo real do projeto** vale mais do que descrição abstrata. Confira se ele funciona.
- **Analogia** só para conceito difícil, uma por conceito, sem substituir a definição.

## Forma

- **Instrução** começa pelo verbo: "Execute", "Abra", "Escolha". Uma ação por passo. Depois do passo, o resultado esperado quando não for óbvio.
- **Condição antes da ação:** "Se a porta 3000 estiver ocupada, altere `PORT`."
- **Aviso antes do perigo**, não depois: "Este comando apaga os dados do banco local."
- **Descrição** no presente: "O serviço valida o token." Promessa ("será possível") só em roadmap.
- **Frase** com uma ideia. **Parágrafo** com um assunto.
- **Lista numerada** para sequência; **marcadores** para itens paralelos; **tabela** para comparar ou consultar; **prosa** para explicar causa e motivo.
- **Código** entre crases para comando, arquivo, variável, função e valor. **Negrito** para nome de botão ou campo da tela e para o termo que o leitor procura.
- **Bloco de comando** só com o que se copia. A saída vai em outro bloco.
- **Título** diz o que a seção contém: "Restaurar um backup", e não "Considerações sobre backup".

## Padrões a evitar

Humanizar aqui significa tirar o que não informa e deixar a frase soar como a de um colega que conhece o sistema. Nada de piada, opinião inventada ou coloquialismo forçado.

| Padrão | Antes | Depois |
|---|---|---|
| Contraste que só dá peso | "O cache não é apenas uma otimização, é um pilar do sistema." | "O cache reduz as consultas repetidas ao banco." |
| Fecho de efeito | "E é isso que torna o módulo tão poderoso." | (corte) |
| Preparação antes do ponto | "É importante ressaltar que o token expira em 15 minutos." | "O token expira em 15 minutos." |
| Frase profunda | "No fundo, tudo se resume à confiabilidade." | "Se a fila cair, os pedidos ficam gravados e são reprocessados." |
| Objeção que ninguém fez | "Alguém poderia pensar em usar sessão, mas..." | Afirme a escolha; alternativas reais vão no ADR |
| Tríade automática | "Rápido, seguro e escalável" | A característica que importa, com número |
| Palavra inflada | "robusto", "poderoso", "crucial", "de ponta", "alavancar", "potencializar" | O fato que justificaria a palavra |
| Gerúndio pendurado | "Valida a entrada, garantindo total segurança." | "Valida a entrada e recusa campos desconhecidos." |
| Fugir de "é" e "tem" | "O módulo atua como o responsável por" | "O módulo é responsável por" |
| Autoridade vaga | "Segundo as melhores práticas" | A norma ou o motivo concreto |
| Ressalvas empilhadas | "Pode eventualmente vir a ocorrer" | "Pode ocorrer" |
| Texto sobre o texto | "Esta seção tem como objetivo apresentar a instalação." | O primeiro passo da instalação |
| "Simplesmente", "basta", "é só" | "Basta configurar o proxy." | "Configure o proxy:" e os passos |
| Lista com rótulo em negrito em todo item | "**Segurança:** a segurança foi melhorada..." | Prosa, ou lista só com o que informa |
| Travessão entre orações | "O serviço, chamado pela fila — quando há itens — processa..." | Vírgula, ponto, dois-pontos ou parênteses |
| Emoji e seta de enfeite | "🚀 Começando" | "Instalação" |
| Resíduo de chat | "Espero que ajude!", "Segue a documentação" | (corte) |

Um caso isolado de travessão, voz passiva ou ressalva não é problema. Várias ocorrências juntas são.

**Exceções da documentação.** Ficam como estão: listas, tabelas e passos numerados que o leitor consulta; frases parecidas em referência de API, onde a regularidade ajuda; "deve" em requisito; termo técnico repetido; o formato de título que o template do projeto já usa; citação literal de log, tela, contrato ou lei. "Robusto" e "crítico" ficam quando têm sentido técnico definido.

## Revisão final

1. Leia como o leitor definido: ele consegue agir sem perguntar?
2. Corte toda frase cuja remoção não faria falta.
3. Compare com a origem: nomes, números, comandos, condições e obrigações continuam iguais?
4. Procure de novo contrastes, fechos, tríades e palavras infladas.

Se clareza técnica e estilo entrarem em conflito, fique com a precisão.
