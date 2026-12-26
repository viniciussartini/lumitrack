<!-- doc: fontes=frontend/src/routes/**/*.tsx,frontend/src/contexts/**/*.tsx,frontend/src/services/api.ts,frontend/src/lib/**/*.ts,frontend/index.html verificado=2026-12-26 hash=7b91a7639d73 -->

# Arquitetura do frontend

## Rotas

```mermaid
flowchart TB
    subgraph LIVRE["Abertas a qualquer pessoa"]
        L["/privacidade · /termos · /confirmar-email"]
    end
    subgraph PUB["PublicRoute: quem já entrou vai para /dashboard"]
        P["/ · /login · /registro · /esqueci-senha · /reset-password"]
    end
    subgraph PROT["ProtectedRoute e AppShell: exigem sessão"]
        N["Menu lateral<br/>/dashboard · /propriedades · /historico<br/>/relatorios · /alertas · /distribuidoras · /sobre"]
        U["Menu do usuário<br/>/perfil · /seguranca · /configuracoes"]
    end
```

| Rota | Tela |
| --- | --- |
| `/` | Apresentação |
| `/login`, `/registro`, `/esqueci-senha`, `/reset-password` | Acesso à conta. O caminho em inglês é o que vai no link do e-mail |
| `/confirmar-email` | Confirmação de troca de e-mail, funciona com ou sem sessão |
| `/privacidade`, `/termos` | Documentos legais |
| `/dashboard` | Painel com indicadores e potência ao vivo |
| `/propriedades` e filhas | Análise: árvore de propriedade, área e aparelho, com o detalhe de cada nível |
| `/propriedades/:id/comparacao-acl`, `/propriedades/:id/comparacao-branca` | Comparações de tarifa |
| `/historico` | Comparação de dois períodos |
| `/relatorios` | Emissão e histórico de relatórios |
| `/alertas` | Alertas e disparos |
| `/distribuidoras` | Catálogo de distribuidoras |
| `/perfil` | Dados pessoais, exportação e exclusão da conta |
| `/seguranca` | Verificação em duas etapas e sessões ativas |
| `/configuracoes/cadastro`, `/configuracoes/relatorios`, `/configuracoes/metas` | Cadastro da estrutura, envio agendado e metas |
| `/sobre` | Sobre o projeto, a partir de `content/about.md` |

Rota desconhecida leva ao `/login`. Criar e excluir a estrutura acontece em Configurações; editar, por janela na própria tela. Cada tela é carregada só quando visitada. Não há tela de administração: as rotas `ADMIN` da API não têm interface.

## Estado

```mermaid
flowchart TD
    Q["QueryClientProvider<br/>dados do servidor"] --> T["ThemeProvider<br/>claro, escuro ou sistema"]
    T --> A["AuthProvider<br/>usuário e sessão"]
    A --> R["AppRouter"]
    R -. rota protegida .-> S["AppShell"]
    S --> RT["RealtimeProvider<br/>uma conexão SSE"]
    RT --> O["Tela atual"]
```

- O que vem do servidor fica no TanStack Query, com as chaves reunidas em `lib/queryClient.ts`.
- As leituras ao vivo ficam em estado React, fora do cache: chegam a cerca de uma por segundo por medidor.
- A conexão em tempo real só existe nas telas autenticadas.
- O tema e a propriedade selecionada são lembrados no `localStorage`. Não há Redux nem Zustand.

## Chamadas à API

```mermaid
sequenceDiagram
    participant C as Componente
    participant S as service
    participant A as api.ts (axios)
    participant B as Backend

    C->>S: hook do TanStack Query
    S->>A: api.post("/properties", ...)
    A->>B: cookie de sessão e cabeçalho CSRF
    alt sessão válida
        B-->>C: dados, e o cache é invalidado
    else 401
        A->>B: POST /auth/refresh
        alt renovou
            A->>B: repete a requisição uma vez
        else falhou
            A-->>C: encerra a sessão local e volta ao /login
        end
    end
```

Só `services/` fala com `services/api.ts`.

## Sessão

- A sessão fica em cookie `HttpOnly`: o JavaScript nunca lê o token, e nada dele vai para o `localStorage`.
- Toda requisição que altera dados leva o cabeçalho `X-CSRF-Token`, copiado de um cookie legível. A renovação usa um cabeçalho próprio.
- A sessão é renovada aos 80% da duração, cerca de 48 min. O prazo de 1 h está fixo em `lib/sessionRefresh.ts` e precisa acompanhar `JWT_WEB_EXPIRES_IN` do backend.
- Com a verificação em duas etapas, a sessão só começa depois do código.

## Tempo real

O cliente usa `@microsoft/fetch-event-source`, que mantém a conexão aberta com a aba em segundo plano.

| Evento | Efeito na tela |
| --- | --- |
| `connected` | Nenhum |
| `reading` | Atualiza os valores e o gráfico ao vivo |
| `alert-firing` | Recarrega os alertas |
| `notification` | Entra na lista do sino e mostra um aviso com atalho |

O indicador "ao vivo" só aparece com a conexão de fato aberta. Queda de rede reconecta sozinha; resposta inválida na abertura, como sessão expirada, encerra as tentativas.

Quando `VITE_SSE_URL` aponta para outra origem, o cookie não acompanha a conexão. Nesse caso, cada tentativa pede antes um ticket de uso único. O fluxo está na [arquitetura do backend](../../backend/docs/arquitetura.md#stream-a-partir-de-outra-origem).

## Design system

O visual segue o design system Industry, com os tokens em `src/styles/industry.css`. O tema é aplicado pelo atributo `data-theme` no `<html>`, e um script no `index.html` o define antes de o React carregar, para a tela não piscar. As fontes Barlow e Barlow Condensed são servidas pela própria aplicação.

## Política de segurança de conteúdo

A mesma política existe em três lugares: `index.html`, `deploy/Caddyfile` (produção) e `render.yaml` (staging). O teste `src/config/securityHeaders.test.ts` mantém as três iguais.

O único script embutido é o do tema, liberado pelo hash do conteúdo. Ao mudar o script, recalcule o hash nos três lugares. `style-src` permite estilo embutido porque a biblioteca de avisos o exige.
