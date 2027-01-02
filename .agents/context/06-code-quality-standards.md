# 06 — Padrões de Qualidade de Código

> Fonte única referenciada por todas as skills. **Princípio-guia: qualidade é enforçada por ferramenta, não por disciplina manual.** Toda regra que puder virar lint, type-check ou gate de CI **deve** virar. Este arquivo diz **o que** precisa ser verificado; as ferramentas de cada linguagem estão no `13-perfis-de-linguagem.md`.

> **Trava anti-over-engineering (ler antes do resto):** aplique os princípios **onde eles se pagam**, não por ritual. Abstração especulativa, camadas e generalizações "para o futuro" custam mais do que rendem. **YAGNI e KISS têm precedência** sobre qualquer princípio abaixo em caso de conflito.
>
> **Calibre pelo contexto, não pelo hábito:** o que é over-engineering num protótipo de uma pessoa pode ser requisito num sistema com equipe, rotatividade e dado de terceiro. Em equipe, o custo de leitura por outra pessoa entra na conta — explicitude vence esperteza. Segurança, conformidade e os controles verificáveis do `05`/`11` **nunca** são cortados por YAGNI.
>
> **Calibragem deste projeto:** solo (`01`), mas **maduro e com dado pessoal real de titulares em jogo** — não é protótipo descartável. Na prática: abstração especulativa continua fora, e os controles de `05`, `09` e `11` continuam inegociáveis. O agente `revisao-codigo` é a única camada de revisão antes do merge; escreva para ele conseguir julgar.

## Modelo de referência: ISO/IEC 25010:2023

> Vocabulário comum para "qualidade". A edição 2023 tem **nove características** — acrescentou *safety* (segurança operacional), renomeou usabilidade para *interaction capability* e portabilidade para *flexibility*. O kit usa o modelo para três coisas: classificar os RNF do `02`, organizar o laudo da `auditoria-qualidade` e mostrar onde cada característica é tratada.

| Característica (ISO/IEC 25010:2023) | Onde o kit trata |
|---|---|
| Adequação funcional (*functional suitability*) | RF, RN e critérios de aceite (`02`); testes |
| Eficiência de desempenho (*performance efficiency*) | "Eficiência e complexidade" (abaixo); `auditoria-desempenho` |
| Compatibilidade (*compatibility*) | contratos entre módulos e integrações (`03`) |
| Capacidade de interação (*interaction capability*, antes usabilidade) | `10` (UI/UX, WCAG 2.2 AA) |
| Confiabilidade (*reliability*) | A10 (falhar fechado, `05`); backup, rollback e healthcheck (`11`) |
| Segurança da informação (*security*) | `05`, `11`, `12` |
| Manutenibilidade (*maintainability*) | este arquivo (SOLID, clean code, comentários, enforcement) |
| Flexibilidade (*flexibility*, antes portabilidade) | `03` (fronteiras, DIP); config por ambiente (`11`) |
| Segurança operacional (*safety*) | RN de origem legislação ou de risco a pessoa/patrimônio (`02`) — relevante quando o produto pode causar dano físico, financeiro ou a menores (`09`) |

Característica sem nenhum RNF no `02` não é erro, mas é decisão: registre "não se aplica" ou leve para o `07`.

## SOLID (com pragmatismo)

- **S — Single Responsibility:** cada módulo/classe/função tem uma razão para mudar.
- **O — Open/Closed:** estender sem alterar código estável — **só quando** já há variação real, não antecipada.
- **L — Liskov:** subtipos honram o contrato do tipo base.
- **I — Interface Segregation:** interfaces pequenas e focadas.
- **D — Dependency Inversion:** depender de abstrações, não de implementações concretas.

## Clean Code

- Nomes que revelam intenção; funções pequenas com uma responsabilidade.
- Sem números/strings mágicos — constantes nomeadas.
- Comentário explica o **porquê**, não o **o quê** (regras completas em "Comentários e documentação de código", abaixo).
- Sem código morto, sem log de depuração esquecido (`console.log`, `System.out.println`, `Console.WriteLine`), sem TODO órfão.
- Tratamento de erro explícito e consistente (falhar fechado — ver A10).

## Comentários e documentação de código

> **Critério único: o comentário é funcional?** Ele deve explicar o que o código é, o que faz, como funciona ou por que faz assim. Se não explica nada disso, não entra.

**O que documentar (no formato de documentação da linguagem — JSDoc/TSDoc, Javadoc, comentário XML do C#; formato e exemplo de cada um no `13`):**

- **Classes, interfaces e tipos de domínio** — responsabilidade e papel no módulo.
- **Funções e métodos públicos** — propósito, parâmetros, retorno e erros lançados.
- **Trechos de lógica complexa** — algoritmos, regras de negócio não óbvias, cálculos, máquinas de estado.
- **Decisões não óbvias no código** — por que esta abordagem e não a esperada (ex.: ordem de operações que evita race condition, workaround de limitação de biblioteca).
- **Invariantes e pré-condições** que o tipo não consegue expressar.

A documentação de contrato é sempre em bloco, no formato da linguagem; comentário de linha (`//`) só para esclarecer um trecho pontual dentro do corpo.

**Proibido — comentário de rastreabilidade:**

Nada de referências a **issues, PRs, relatórios de auditoria, achados, sprints, datas, autores ou números de RF/RNF/RN/FNC**. Não é funcional, não explica o código e envelhece mal.

```text
// ❌ Corrigido conforme achado A-03 da auditoria de segurança de 12/03
// ❌ Ver issue #142
// ❌ Adicionado no PR #87 por solicitação da revisão
// ❌ TODO(#55): refatorar depois
// ❌ RN23 — Grupo A não tem piso de disponibilidade
// ❌ Implementa RF25 (subgrupo/modalidade/demanda contratada obrigatórios)

// ✅ Compara os hashes em tempo constante para não vazar o tamanho do prefixo correto.
// ✅ Grupo A não tem piso de disponibilidade — o papel equivalente é da
//    demanda contratada, paga integralmente mesmo sem uso.
```

**Por quê:** rastreabilidade já tem lugar próprio no kit — histórico no **git** (Conventional Commits com `Closes #N`), o que foi decidido nos **ADRs**, o que foi entregue no **log de implementações**, o que falta nas **issues**. Repetir isso no código cria uma quinta fonte, que ninguém atualiza e que sobrevive ao contexto que a originou: seis meses depois, "achado A-03" não significa nada para quem lê, enquanto a explicação do *porquê* continua valendo.

RF/RNF/RN/FNC são um caso à parte: são identificadores **estáveis e append-only** do `02-requisitos.md`, e por isso é tentador tratá-los como citação normativa legítima (a exemplo de "REN 1.000/2021 art. 291", que é sobre a *norma externa* e continua permitida). A direção da citação, porém, é sempre **do `02-requisitos.md` para o código** ("RN01: regra cruzada validada no `meter.service.ts`"), nunca o inverso — o código explica a regra por extenso. Um comentário como "mesmo padrão de RN01 do Medidor" ainda é rastreabilidade.

**Higiene:**

- Comentário desatualizado é pior que comentário ausente — ao alterar a função, atualize o bloco.
- Não comente código morto: **apague**. O git guarda.
- Nada de comentário redundante que repete o nome (`// incrementa o contador` sobre `contador++`).
- `TODO` sem dono e sem prazo vira issue, não comentário. Exceção do kit: `TODO(design)` para tela aguardando handoff (ver `10`).

**Enforcement (obrigatório — esta regra é ignorada com frequência quando fica só na prosa):**

- **Documentação de contrato verificada** pelo linter ou pelo compilador: bloco ausente em tipo ou membro público quebra o build.
- **Comentário de rastreabilidade bloqueado** com a lista de termos de `.agents/config/comentarios-proibidos.json` — fonte única, copiada para a regra do linter da linguagem (`no-warning-comments` no ESLint, `TodoComment` no Checkstyle) e verificada pelo script `node .agents/scripts/verificar-comentarios.mjs`, que vale para qualquer linguagem e é a trava do C#.
- Configuração de cada linguagem: seção do perfil no `13`.

**Neste projeto:**

- `jsdoc/require-jsdoc`, `require-param` e `require-returns` valem **só nas camadas que cada pacote lista**: `backend` em `src/shared/`, `src/modules/` e `src/app.ts`, sem rotas, schemas e testes (tipos e interfaces não são exigidos); `frontend` em `src/services/*.ts`; `iot-simulator/server` em `src/simulation/`, `src/broker/` e `src/mqtt/`; `iot-simulator/ui` em `src/services/` e `src/hooks/`. Fora desses caminhos a regra continua valendo para quem escreve, mas **nada a impõe**; a revisão de código é o único controle ali.
- `no-warning-comments` usa a mesma lista de termos nos quatro pacotes, com `location: "anywhere"`. A palavra "auditoria" sozinha **não** é termo, porque o projeto tem trilha de auditoria legítima no código.
- **Requisito, issue e fase do roadmap** são pegos pela regra local `local/no-comment-req-refs` (`eslint-rules/no-comment-req-refs.js`, cópias idênticas nos quatro pacotes), em TypeScript e nos `*.js` de configuração: identificador `RF`/`RN`/`RNF`/`FNC` seguido de número, `#` com dois ou mais dígitos (fora cor em hexadecimal, entidade HTML e âncora) e "Fase N". O `no-warning-comments` só casa substring literal e não cobre esses casos.
- O que o lint dos pacotes não alcança (`scripts/` e configurações da raiz, CSS, HTML, `schema.prisma`, `*.cjs`, `Dockerfile`, compose, `deploy/` (`*.sh`, `*.service`, `*.timer`), `.husky/`, `.gitleaks.toml`, `.gitignore`, `.prettierignore` e `.env.example`) é verificado por `npm run check:rastreabilidade` na raiz, que roda no CI com o mesmo padrão. Migration aplicada fica de fora, porque editar muda o checksum.
- **Lacuna que continua exigindo revisão:** nome de teste, referência a laudo ou a PR por extenso, número de issue escrito sem `#` ou seguido de hífen e letra (lido como âncora), "fase" em minúscula ou toda em maiúsculas e "Fase" separada do número por um novo `//` ou `#` passam pelas travas. No sentido oposto, cor de três dígitos escrita num comentário é acusada. "O lint não acusou" não significa "está limpo".

Coerente com o princípio do topo: o que pode virar lint, vira lint. Se um termo legítimo cair na regra, a saída é reescrever o comentário em termos funcionais — não adicionar exceção.

## DRY · KISS · YAGNI

- **DRY** com cautela: não deduplicar coincidências.
- **KISS:** a solução mais simples que resolve.
- **YAGNI:** não construir para requisito hipotético.

## Eficiência e complexidade (consciência, não otimização prematura)

> Sujeito à trava do topo: **otimização prematura está sob o YAGNI**. Isto não é "espremer ciclos" — é não escrever código *acidentalmente* ineficiente.

- **Conheça a complexidade no caminho quente / não-limitado:** evite O(n²) em loops aninhados sobre coleções que crescem; cuidado com N+1 (laço que dispara uma query por item).
- **Escolha a estrutura de dados certa:** estrutura de hash (O(1) — `Map`/`Set`, `HashMap`/`HashSet`, `Dictionary`/`HashSet`) em vez de busca linear em lista (O(n)) quando há muitas buscas.
- **Não materialize o desnecessário:** pagine listagens; faça `select` só dos campos usados; não carregue coleção inteira em memória sem necessidade.
- **Meça antes de otimizar:** para dados pequenos e limitados, prefira o código mais simples (KISS). Otimize com base em medição, não em palpite.

> Lado proativo (build-time) da `auditoria-desempenho`, que faz o lado detective. Mesma linguagem: Big-O, N+1, estruturas de hash.

## Enforcement automatizado (verificável)

Requisitos que todo perfil de linguagem cumpre — as ferramentas e os comandos de cada um estão no `13`:

- **Tipagem estrita e aviso de compilador como erro.** O sistema de tipos não pode ser contornado: proibido `any` no TypeScript, tipo cru no Java, `dynamic`/`object` como escape no C#; supressão de aviso só com justificativa funcional.
- **Lint com limites de complexidade** (ciclomática, profundidade, tamanho de função) e **formatação automática** verificada — estilo não é discutido em revisão. Neste projeto, exceção por arquivo tem como teto o medido arredondado para cima, de 5 em 5 na complexidade e de 10 em 10 nas linhas por função. `scripts/verificar-excecoes-eslint.mjs`, parte do `npm run lint` de cada pacote, reprova a folgada, a de arquivo que não existe, a regra desligada ou só como aviso fora dos testes e o bloco sem `files` que mude o teto do pacote. Um `eslint-disable` dessas regras dentro do arquivo não é visto pela verificação, e a revisão é o controle ali.
- **Documentação de contrato e bloqueio de comentário de rastreabilidade** (seção "Comentários", acima).
- **Regra de arquitetura executável:** teste ou checagem que **falha se o domínio depender de framework ou infraestrutura** e se um módulo atravessar a fronteira de outro (`03`).
- **Pre-commit** com lint, formatação e tipagem/compilação só dos arquivos alterados, para continuar rápido. A suíte e o build ficam para a verificação antes do PR (`08`, "CI local").
- **CI falha** se tipagem/compilação, lint, formatação, regra de arquitetura ou testes falharem — o gate é o build, não a disciplina.
- **Versão da linguagem e do runtime declarada no repositório** e com suporte de segurança. Prazos de fim de vida e a verificação no CI estão no `11`.

## Arquitetura limpa (nível de módulo)

- Direção de dependência apontando para dentro (DIP); domínio testável sem framework nem banco.

## Testes como qualidade

- **Pirâmide:** muitos unitários (regra de negócio), integração nos contratos, poucos E2E nos fluxos críticos. Ferramentas por linguagem no `13`.
- Testes legíveis (arrange-act-assert); o nome descreve o **comportamento**.
- Cobertura como **sinal**, não meta cega — priorizar caminhos de negócio e segurança.
- **[Opcional] Teste de mutação** (ferramenta do perfil no `13`) no módulo de domínio quando a cobertura parecer enganosa — mede se os testes falham quando o código é alterado, não só se ele foi executado.

## Abordagem de desenvolvimento (test-first onde se paga)

> Mesma lógica de proporcionalidade da trava do topo: TDD é ferramenta, não ritual.

- **TDD obrigatório em correção de bugs** — reproduzir com teste que falha antes de corrigir (já é o procedimento da skill `correcao-bugs`).
- **TDD recomendado em lógica de domínio** — regras de negócio, cálculos, validações: escreva o teste antes (red → green → refactor). O teste força a pensar o contrato antes da implementação.
- **Teste-depois é aceitável** em UI exploratória, código de cola e scaffold — nesses, test-first custa mais do que rende.
- **ATDD-lite:** os critérios de aceite da issue viram os primeiros casos de teste da feature.
- **Estilo BDD nos nomes:** estruture testes por comportamento, no espírito Given/When/Then ("dado X, quando Y, então Z") — sem framework adicional (Cucumber etc. é tooling desnecessário aqui).
- **Type-driven na borda:** estados inválidos irrepresentáveis via tipos estritos + schema de validação na borda (biblioteca do perfil no `13`) — "parse, don't validate": o tipo elimina classes inteiras de teste.

## Código gerado por agente de IA

> No kit, boa parte do código nasce de um agente. A origem não muda o critério: **o mesmo padrão, os mesmos gates, a mesma revisão**.

- **Nenhum atalho de gate:** lint, type-check, regra de arquitetura e testes valem igual. Desabilitar regra "para o agente passar" é proibido — se a regra está errada, mude a regra num PR próprio.
- **Teste escrito pelo agente para o próprio código não é prova suficiente.** Para RN, exija o teste que **falha se a regra for removida** (`02`) e confira que ele testa comportamento, não detalhe de implementação; teste que só espelha o código passa sempre.
- **API inexistente ou alucinada** é pega pelo type-check/compilação — por isso eles são gate, não sugestão.
- **Dependência nova sugerida pelo agente** passa pela checagem do A03 (`05`): o nome pode ter sido inventado (*slopsquatting*).
- **Quem aprova entende o que aprova:** PR cujo corpo não explica o *porquê* da mudança volta para o autor, humano ou agente. Os comentários seguem a regra de comentário funcional acima — agente costuma gerar comentário de rastreabilidade ou redundante, e o lint existe para isso.
- **Mudança maior que o pedido** (refatoração de brinde, arquivo não relacionado) é devolvida: escopo do PR = escopo da issue. A exceção é a correção **pequena, na área tocada e relatada** prevista em "Pendências fora do escopo" (`08`) — em commit próprio e listada na seção "Fora do escopo" do PR; o resto vira issue.
