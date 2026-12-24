# Documentos para usuário e entrega

## Manual do usuário

Organize por tarefa, com as palavras que a pessoa usa no trabalho. Quem abre o manual está parado no meio de algo.

```markdown
# Manual do [sistema]

[Para que serve e quem usa, em duas frases.]

## Entrar no sistema
## Registrar uma leitura

[Quando usar.] É preciso ter o perfil **Operador**.

1. No menu, escolha **Leituras**.
2. Clique em **Nova leitura**.
3. Escolha o medidor e informe o valor.
4. Clique em **Salvar**.

A leitura aparece no topo da lista, com o seu nome e o horário.

**Se aparecer "Valor menor que o anterior":** confira o medidor. Se o valor estiver certo, por exemplo após a troca do equipamento, escreva a justificativa e salve.

## Problemas comuns
| O que acontece | Por quê | O que fazer |

## Palavras usadas no sistema
## Onde pedir ajuda
```

- **Nomes de tela** são copiados da interface ou do arquivo de textos do código, letra por letra. Se não conseguir confirmar, `[VERIFICAR: nome do botão]`.
- **Sem termos internos:** nada de endpoint, token, banco, exceção. "Sua sessão terminou; entre de novo."
- **Mensagens de erro** exatas, porque a pessoa vai procurar por elas.
- **Imagem** onde a tela confunde, com marcador `[CAPTURA: tela de leituras com o botão Nova leitura destacado]`. Os passos precisam funcionar sem ela, para quem usa leitor de tela. Captura com dados fictícios.
- **Perfis diferentes** veem coisas diferentes: diga de quem é cada tarefa.
- **Teclado e celular:** registre os atalhos e as diferenças que existirem.

Com perfis muito distintos, faça um manual por perfil.

## Guia de administração

Para quem mantém o sistema em uso, sem necessariamente programar:

1. Primeiros passos: o que configurar antes de liberar
2. Usuários e perfis: criar, alterar, bloquear, e o que cada perfil pode
3. Configurações: o efeito de cada uma e o valor recomendado
4. Rotinas: o que conferir por dia, semana e mês
5. Dados: importar, exportar, corrigir
6. Pedidos de titulares de dados (LGPD): como atender e em que prazo, conforme a política da organização
7. Problemas comuns e quando chamar o suporte técnico

Ação irreversível leva aviso antes do passo e a alternativa mais segura, como bloquear em vez de excluir.

## Termo de entrega

Registra o que foi entregue e aceito. Tem efeito contratual: use o modelo da organização e recomende revisão jurídica quando houver contrato. Você não é advogado.

```markdown
# Termo de entrega: [projeto]

| Projeto | Versão | Data | Responsável pela entrega | Responsável pelo aceite |

## O que está sendo entregue
| Item | Descrição | Onde está |

## Requisitos atendidos
[Resumo da rastreabilidade: total, implementados, parciais, com link ou anexo.]

## Fora desta entrega
## Pendências e limitações conhecidas
| Item | Impacto | Prazo combinado |

## Como o aceite foi verificado
[Testes feitos, por quem, quando e o resultado.]

## Suporte e garantia
[PREENCHER: condições combinadas]

## Aceite
Nome, cargo, data e assinatura de cada parte.
```

- Só declare atendido o requisito com situação "Implementado" na rastreabilidade.
- Pendência conhecida entra no termo, mesmo que incomode. Omitida, vira conflito depois.
- Prazo, garantia e responsabilidade vêm do usuário, nunca de sugestão sua.
- Deixe assinaturas e datas em branco.
- Lista de entrega: código e acesso ao repositório, documentação, acessos transferidos (por canal seguro, não no termo), dados, treinamento.
