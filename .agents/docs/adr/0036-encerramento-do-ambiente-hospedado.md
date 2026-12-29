# ADR-0036: Encerramento do ambiente de demonstração no Render e no Neon

- **Data:** 2026-12-29
- **Status:** aceita
- **Branch/Issue relacionada:** `chore/689-encerrar-render-neon` (issue #689)
- **Relação com outras ADRs:** **substitui a ADR-0010** (demonstração em Render e Neon) e a **ADR-0013** (hibernação daquele ambiente), e **substitui em parte a ADR-0012**: a produção na VPS e o papel das branches `main` e `staging` continuam valendo; sai o ambiente de staging no Render e no Neon. A ADR-0014 continua vigente para a aplicação publicada. Também deixam de valer, na **ADR-0033**, o que ela prevê para o `Dockerfile` da raiz, o `deploy/demo-entrypoint.sh` e o Render, e, na **ADR-0027**, a retenção menor própria do ambiente encerrado.

## Contexto

Desde a ADR-0012, o LumiTrack mantinha dois ambientes: a produção numa VPS no Brasil, servindo a `main`, e um ambiente de validação no Render e no Neon, nos Estados Unidos, servindo a `staging`.

O segundo ambiente tinha custo próprio. Eram dois operadores no exterior sem DPA nem SCC, com registro de acesso de visitante saindo do país. No código, ele exigia um caminho que a produção não usa: interface e API em origens diferentes, o que pedia um bilhete de uso único para abrir o stream de leituras, duas variáveis de build para o frontend e arquivos de deploy separados (`render.yaml`, `Dockerfile` da raiz e o script que subia API e simulador no mesmo contêiner).

O autor decidiu deixar as duas plataformas.

## Decisão

O ambiente no Render e no Neon é encerrado, e o repositório deixa de ter código, configuração e procedimento de deploy para ele. A `staging` continua sendo a branch de integração do modelo de duas branches (`08-convencoes-git.md`).

## Alternativas consideradas

- **Manter o ambiente como estava:** conservava a transferência internacional e o código que só existia para ele.
- **Trocar por outra hospedagem gratuita no exterior:** mudaria o nome do operador sem resolver nenhum dos dois problemas.

## Consequências

- Positivas: a aplicação publicada passa a ter um único operador, no Brasil, sem transferência internacional. O stream de leituras tem um só caminho, na mesma origem, com cookie ou cabeçalho. A política de segurança de conteúdo passa a ter `connect-src 'self'` sem exceção configurável.
- Negativas/custos: deixa de haver deploy público da `staging`. Quem fizer fork e quiser interface e API em origens diferentes precisa reimplementar a autenticação do stream. O histórico do Git preserva a versão anterior.
- Os serviços no Render e o projeto no Neon são apagados pelo autor antes de esta mudança chegar à `main`. A exclusão é irreversível e leva os dados de demonstração e os registros de acesso guardados lá.
- ADRs, logs, auditorias e fases concluídas do roadmap ficam como estão: descrevem o que valia quando foram escritos.
