# ADR-0041: Senha de 15 caracteres, com composição obrigatória e recusa de senhas vazadas

- **Data:** 2027-01-02
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/713-pendencias-avulsas`, #676

## Contexto

A senha exigia 8 caracteres com maiúscula, minúscula, número e símbolo, sem conferência contra vazamentos. O padrão do projeto (`05`, baseado no NIST SP 800-63B-4) pede 15 caracteres quando a senha é o único fator e 8 quando há MFA, nenhuma regra de composição, qualquer caractere imprimível e uma lista de senhas vazadas.

## Decisão

No cadastro e na redefinição, a senha tem ao menos 15 caracteres, com maiúscula, minúscula, número e símbolo, sem espaços, e não pode constar na lista de senhas vazadas nem ser só uma palavra comum (ou o nome do serviço) cercada de números e símbolos, tudo comparado sem diferenciar maiúsculas. A lista é um arquivo do backend com o scrypt de cada entrada, de sal fixo e custo baixo, porque a original traz nomes e números que parecem dados de pessoas. O login não muda: a regra vale para a conta existente na próxima redefinição.

## Alternativas consideradas

- **Seguir o padrão sem composição e aceitando espaços:** descartada por decisão do mantenedor, que mantém a composição e recusa espaços.
- **Mínimo de 8 para quem tem MFA:** quem redefinisse uma senha curta e depois desligasse o MFA ficaria com ela como único fator, e o hash não revela o tamanho.
- **Consulta externa por prefixo de hash:** cobre muito mais senhas, mas acrescenta um operador ao ROPA e uma dependência de rede no cadastro.

## Consequências

- Positivas: senhas curtas e as variações mais comuns de padrões de teclado passam a ser recusadas, sem chamada externa.
- Negativas: diverge do padrão em dois pontos. As regras de composição e a recusa de espaços dificultam o uso de frases como senha.
- O bcrypt descarta o que passa de 72 bytes, então o limite continua. Os 64 caracteres que o padrão pede cabem sem acentos; um texto longo e muito acentuado é recusado. Mudar isso exige trocar o algoritmo de hash.
- A lista tem cerca de 5,5 mil entradas, tiradas de `Pwdb_top-10000000` do SecLists (licença MIT, em `breached-passwords.LICENSE.txt`): só as que passariam pelas outras regras, sem as que têm formato de e-mail ou entidades HTML. Ela não se atualiza sozinha.
- O hash da lista evita publicar os textos e encarece a força bruta sobre eles; não os protege de quem tem a lista de origem, que é pública. Cada cadastro ou redefinição calcula um scrypt, de poucos milissegundos. A senha da conta continua guardada com bcrypt.
- As telas de cadastro e redefinição conferem tamanho, composição e espaços. A lista é conferida só no servidor, que devolve a mensagem.
