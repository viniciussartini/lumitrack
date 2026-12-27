# 05 — Padrões de Segurança (OWASP Top 10:2025)

> Fonte única de **segurança técnica**, referenciada por todas as skills. Cada controle deve ser **verificável** (teste ou regra automatizada). Use bibliotecas maduras — não reinvente auth, cripto, nada.
>
> **Conformidade legal (LGPD, ECA Digital, transferência internacional, direitos do titular, incidentes) vive em `09-conformidade-legal.md`.** **Banco de dados, CI/CD, deploy, ciclo de vida de segredos e o ambiente de desenvolvimento com agentes de IA vivem em `11-seguranca-infraestrutura.md`.** Este arquivo cobre os controles da **aplicação** e a interseção *segurança × proteção de dados* (PII em log, criptografia).
>
> **Profundidade: OWASP ASVS 5.0, alvo L2** (L3 em auth, authz, pagamento e dado sensível). O Top 10 abaixo é o ranking de risco; o ASVS é a checklist verificável — ver `11`.
>
> **Este arquivo é universal — vale para qualquer linguagem, framework ou ferramenta.** Aqui aparecem **mecanismos**, nunca nomes de biblioteca. As particularidades (como cada tecnologia expõe ou mitiga cada risco, e o nome do middleware, validador ou SDK que resolve) vivem em `12-seguranca-por-tecnologia.md`, consultado sob demanda conforme o `04`. Princípio aqui, gatilho lá: o risco é o mesmo em toda parte; o que muda é o nome do mecanismo que o dispara.
>
> **Referências vigentes (verificadas em 2026-12):** OWASP Top 10:2025 (versão final, jan/2026; a próxima edição é esperada para 2028–2029) · OWASP ASVS 5.0.0 · CWE Top 25 2026 (dez/2026, primeira edição que pondera exploração real — catálogo KEV e EPSS) · NIST SP 800-63B-4 (ago/2025) · OWASP Top 10 for LLM Applications 2026 · OWASP Top 10 for Agentic Applications 2026. Ao revisar o kit, confira se alguma delas ganhou versão nova (ver "Manutenção do kit" no README).

## OWASP Top 10:2025

- **A01 — Broken Access Control:** authz server-side em toda rota **e em toda ação**; *deny by default*; checagem de ownership (previne IDOR), com recurso de outra conta respondendo 404 igual ao inexistente e a tentativa registrada na auditoria (ADR-0030); proteção SSRF (allowlist) em requisições saída-servidor. **Autenticação e autorização ausentes ou contornáveis dominam o CWE Top 25 2026:** falta de autenticação em função crítica (CWE-306) subiu de 21º para 4º, controle de acesso impróprio (CWE-284) de 19º para 5º, e entraram autenticação imprópria (CWE-287), *bypass* por caminho alternativo (CWE-288) e gestão de privilégio (CWE-269). Rota ou ação nova sem checagem explícita é bloqueio de revisão, não sugestão. **Caminho alternativo** é o padrão recorrente: barra final, parâmetro duplicado, maiúsculas, rota antiga ou método HTTP diferente casam com a rota mas não com a regra de segurança — por isso a checagem mora **junto do dado**, não só na camada de roteamento, e o teste de autorização inclui essas variações (exemplos no `12`).
- **A02 — Security Misconfiguration:** cabeçalhos de segurança configurados (ver "Hardening"); CORS restrito por allowlist; sem stack trace ao usuário; sem credenciais default; recursos de debug/admin desligados em produção; config separada por ambiente.
- **A03 — Software Supply Chain Failures:** ver a seção própria abaixo. É a categoria com a maior taxa de incidência do Top 10:2025.
- **A04 — Cryptographic Failures:** TLS em prod; senha com hash adaptativo (Argon2id preferido, bcrypt aceitável — parâmetros no `12`); segredos via env/secret manager (nunca no código); criptografia em repouso para PII sensível; algoritmos e parâmetros **configuráveis** (agilidade criptográfica), não fixos espalhados pelo código.
- **A05 — Injection:** injeção de comando de SO (CWE-78) subiu para 2º e injeção de código (CWE-94) para 6º no CWE Top 25 2026. Processo externo só por API que recebe **lista de argumentos, sem shell**; nenhuma linguagem de expressão (SpEL, EL, OGNL, template) avalia entrada do usuário. 100% das queries parametrizadas — **inclusive nas portas "raw" do ORM** (`12`); validação por schema na borda que **também restringe campos** (allowlist, não só tipo); escape de output por contexto; nenhuma entrada do usuário em comando de SO, template, expressão ou caminho de arquivo.
- **A06 — Insecure Design:** rate limiting **global** + reforçado em login/reset/OTP; modelagem de abuso além do happy path; decisões em ADR.
- **A07 — Authentication Failures:** ver a seção "Autenticação" abaixo.
- **A08 — Software/Data Integrity:** validar payloads contra schema antes de processar; sem desserialização de dado não confiável — **isso inclui protocolos de framework que desserializam a requisição por você** (o exemplo mais grave é o protocolo de Server Components do React, com RCE sem autenticação em dez/2025 e de novo em nov/2026 — `12`); integridade de artefato de build e deploy no `11`.
- **A09 — Logging & Alerting:** logar eventos de auth e de autorização negada; **nunca** logar dado sensível (senha, token, CPF); estrutura pronta para alertas.
- **A10 — Mishandling of Exceptional Conditions:** error handler central que **falha fechado**, mensagem genérica ao usuário, detalhe só no log interno.

## Cadeia de suprimentos de dependências (A03)

> Toda dependência é código de terceiro rodando com os privilégios da sua aplicação, do seu CI e da sua máquina. As ondas de worm em registros de pacote de 2025–2026 entraram por um caminho só: **versão maliciosa recém-publicada + script de instalação executado automaticamente**. Os controles abaixo cortam esse caminho. A configuração concreta por gerenciador de pacote e o lado do pipeline (Actions, runners, publicação) estão no `11`.

- **Lockfile versionado e instalação congelada** no CI e no deploy (instalação que falha se o lockfile divergir do manifesto). Lockfile alterado em PR sem mudança correspondente no manifesto é sinal de alerta na revisão.
- **Cooldown de versões novas:** não instalar versão publicada há menos de **3 dias** (padrão do kit; mínimo aceitável 1 dia). A maioria das versões maliciosas é detectada e removida em horas ou poucos dias — o cooldown transforma essa janela em proteção. Exceções explícitas e registradas: correção de segurança urgente e pacotes internos.
- **Scripts de instalação desligados por padrão**, liberados por allowlist só para os pacotes que precisam compilar. Declare isso explicitamente no projeto — não dependa do default da versão do gerenciador que cada máquina tem.
- **Proveniência e assinatura atestam o build, não o código.** No worm de ago/2026 (família Mini Shai-Hulud, mais de 400 pacotes npm a partir do `keyv`), as versões maliciosas saíram do CI legítimo de mantenedores comprometidos, com proveniência válida. Proveniência ajuda a rastrear; não substitui cooldown, lockfile congelado nem revisão de dependência nova.
- **Pacote publicado ≠ repositório:** o artefato do registro pode não corresponder ao código do repositório linkado (casos no NuGet em 2026). Para dependência nova e pouco conhecida, confira o conteúdo do pacote, não só o repositório.
- **Extensões de IDE e plugins de agente também são dependências** — ver `11`.
- **Varredura de vulnerabilidade** das dependências no CI e **atualização automatizada** (Dependabot, config entregue em `.github/dependabot.yml`, já com cooldown).
- **Dependência nova é decisão revisada:** antes de adicionar, confira que o pacote existe com o nome **exato**, tem mantenedor ativo, histórico e uso real. Typosquatting e *slopsquatting* (nome de pacote inventado por IA e depois registrado por um atacante) exploram justamente a adição sem checagem. Vale em dobro para dependência sugerida por agente (`06`).
- **Menos dependências, menos superfície:** função trivial não justifica pacote.
- **[P2]** SBOM no release e proveniência de build (`11`).

## Autenticação (A07)

- Auth via biblioteca ou framework consolidado; nunca protocolo próprio.
- **Política de senha (NIST SP 800-63B-4):**
  - mínimo de **15 caracteres** quando a senha é o único fator; mínimo de 8 quando ela faz parte de MFA;
  - aceitar senhas longas (ao menos 64 caracteres) e qualquer caractere imprimível, incluindo espaço;
  - **sem regras de composição** ("uma maiúscula, um símbolo…") e **sem troca periódica forçada** — troca só sob suspeita de comprometimento;
  - **verificar contra lista de senhas vazadas e comuns** no cadastro e na troca;
  - permitir gerenciador de senhas (colar e autopreenchimento).
- **MFA** obrigatório em ação sensível e em conta privilegiada. Onde houver MFA, ofereça ao menos **uma opção resistente a phishing — passkeys/WebAuthn** (`12`). OTP por SMS ou e-mail é o fator mais fraco: aceitável como alternativa, nunca como único fator de conta privilegiada.
- **Sessão e token:** cookies `HttpOnly` + `Secure` + `SameSite` + prefixo `__Host-`; **rotação de refresh token com detecção de reuso** (reuso ⇒ revogar a família inteira); **timeout absoluto** além do idle; invalidação no logout, na troca de senha e na revogação de acesso.
- **Recuperação de conta e reset de MFA** com o mesmo rigor do login — é o caminho de contorno mais comum de todo o esquema.
- **Resposta idêntica** (conteúdo e tempo) para usuário inexistente e senha errada.

## CSRF (requisição forjada entre sites)

> 3º lugar no CWE Top 25 2025. Qualquer mecanismo em que o **navegador anexa a credencial sozinho** (cookie) está exposto.

- Toda requisição que **muda estado** e é autenticada por **cookie** (sessão, refresh, SSO) tem defesa anti-CSRF verificada no servidor: **token** (sincronizado ou *double-submit* assinado) **ou** checagem de origem (`Origin` / `Sec-Fetch-Site`). `SameSite=Lax|Strict` é camada adicional, não a única.
- Métodos seguros (`GET`, `HEAD`, `OPTIONS`) **nunca** mudam estado.
- API autenticada **só** por header `Authorization` não sofre CSRF clássico — mas basta um fluxo usar cookie (refresh, login social) para a regra voltar a valer naquele fluxo.
- **CORS não é defesa anti-CSRF:** formulários e requisições "simples" não passam por preflight.
- **Token anti-CSRF é credencial:** nunca vai para outra origem. Os mecanismos embutidos de cada framework, e as falhas conhecidas deles, estão no `12`.
- WebSocket e SSE: validar `Origin` no handshake (`12`).

## Hardening de runtime (backend, independente de framework)

- **Rate limiting global** por IP/identidade, além do reforço em rotas de autenticação; resposta `429` sem revelar a política.
- **Limite de tamanho de body** e de campos em multipart; **timeouts** em toda chamada de saída e em query de banco.
- **Paginação obrigatória com teto** em listagens (default + máximo).
- **Upload de arquivo:** tipo validado por *magic bytes* (nunca por extensão ou `Content-Type`), teto de tamanho, nome sanitizado e gerado pelo servidor, storage sem permissão de execução, servido por domínio/rota que não executa código.
- **ReDoS:** sem regex de origem do usuário; cuidado com backtracking catastrófico em validações complexas.
- **Prototype pollution:** merge profundo de objeto vindo do cliente é proibido; bloquear `__proto__`/`constructor` na desserialização.
- **Limite de recurso por requisição, em toda entrada que o servidor processa** — tamanho e profundidade de payload, número de partes, taxa de descompressão, dimensões e formato de imagem, conexões e *streams* por cliente. A maior parte das falhas de framework publicadas em 2026 foi negação de serviço por alocação sem limite (ASP.NET Core em dez/2026, otimizador de imagem e *Route Handler* de *streaming* no Next.js, HTTP/2 no Node.js — `11`, `12`).
- **Idempotência** em operações não repetíveis (pagamento, criação de pedido) via chave de idempotência.
- **Cabeçalhos de segurança** emitidos por middleware dedicado do framework (`12`), indo além do default: HSTS com `includeSubDomains`; CSP com nonce (sem `unsafe-inline`); `frame-ancestors` contra clickjacking; `X-Content-Type-Options: nosniff`; `Referrer-Policy` e `Permissions-Policy`.
- **Runtime, framework e banco em versão com suporte de segurança.** Versão em fim de vida não recebe correção — política e verificação no `11`.

## Segurança de cliente (universal — web, SPA, SSR, mobile)

- **Armazenamento de credencial** — decisão crítica (ver `07-decisoes-em-aberto.md`): cookie `HttpOnly` (preferido para refresh token, inacessível a script) vs. memória do processo. Storage persistente legível por script (`localStorage`, `sessionStorage`, `AsyncStorage`) **não é lugar de token de longa duração** — qualquer XSS o lê. Em mobile, use o cofre do sistema (Keychain/Keystore).
- **Injeção de HTML/marcação:** todo framework tem uma API de escape *bypass* — usá-la com conteúdo de origem externa é XSS (1º lugar no CWE Top 25 2025). Sanitize com biblioteca dedicada quando inevitável. Nomes por tecnologia no `12`.
- **Segredo nunca alcança o artefato do cliente.** Todo build tool expõe variáveis por convenção de prefixo, e o prefixo é o **mecanismo do vazamento**, não uma proteção. Chave de API de terceiro que exige sigilo vai para o backend, sempre — se foi publicada, trate como vazada (procedimento no `11`). O mesmo vale para código "de servidor" que o framework pode serializar: segredo nunca fica hardcoded no código-fonte, nem em função que roda só no servidor (`12`).
- **Source maps não vão para produção** (ou vão só para a ferramenta de erro, com upload privado).
- **Open redirect:** parâmetros de retorno (`?next=`, `?redirect=`) validados contra allowlist de caminhos internos; nunca refletir URL absoluta recebida do cliente.
- **Comunicação entre janelas/frames:** validar sempre a origem da mensagem; nunca enviar dado sensível com destino curinga.
- **Código de terceiro no cliente é leitor do DOM autenticado.** Minimize; use **SRI** para script externo; nada de tag de analytics com acesso a formulário de credencial ou a dado sensível.
- **Nada de PII em storage do cliente** (cruza com `09`).
- **Autorização não existe no cliente.** Esconder botão é UX; a decisão vale no servidor. Toda rota/ação renderizada condicionalmente tem checagem equivalente no backend.
- **Deep link / URL scheme (mobile e web):** parâmetro de deep link é entrada não confiável — valide como qualquer input, nunca use para autenticar.

## IA no produto (LLM e agentes)

> Só se aplica quando o **produto** integra modelo de linguagem, agente ou servidor MCP (pergunta da entrevista do `scaffold-projeto`). Referências: OWASP Top 10 for LLM Applications 2026 e OWASP Top 10 for Agentic Applications 2026. Gatilhos por tecnologia em "APIs de LLM" e "MCP" no `12`. A segurança do **nosso** uso de agentes no desenvolvimento está no `11`.

- **Saída do modelo é entrada não confiável.** Prompt injection segue em 1º no LLM Top 10: nunca execute a saída, nunca a interpole em SQL/HTML/comando, nunca a use para decidir autorização.
- **Injeção indireta:** conteúdo recuperado (RAG, página, e-mail, arquivo, resposta de ferramenta) pode reescrever a instrução. Trate-o como dado, separado da instrução, e nunca com o mesmo nível de confiança do prompt do sistema.
- **Autorização é da aplicação, nunca do modelo.** Cada ferramenta que o modelo aciona revalida a permissão **do usuário final** — o modelo não é sujeito de authz.
- **Agência mínima** (agência excessiva subiu para 3º no LLM Top 10 2026): o modelo só recebe as ferramentas e os escopos de que a tarefa precisa; ação irreversível, financeira ou de alto impacto exige confirmação humana explícita.
- **Dado pessoal no prompt, no contexto ou na memória do agente** é tratamento e, quase sempre, transferência a terceiro (`09`). Minimize antes de enviar; memória persistente de agente com dado pessoal exige base legal e retenção definidas.
- **Custo e abuso:** limite por usuário e por período (tokens, chamadas, ferramentas) — endpoint de IA sem teto é prejuízo financeiro direto.
- **Cache e memória do modelo são por usuário:** cache semântico de respostas compartilhado entre usuários vaza dado de um para outro e permite plantar resposta (exemplo: CVE-2026-59417, no cache semântico do Spring AI); isole por usuário/tenant e defina expiração.

## Proteção de PII em observabilidade (segurança × LGPD)

- **Scrubbing antes do envio:** toda ferramenta de rastreamento de erro precisa de um hook que remova PII (corpo de requisição, headers, identificação do usuário, query string) **antes** de sair da aplicação. O nome do hook em cada SDK está no `12`.
- **Redaction no logger:** lista de campos sensíveis (senha, token, `authorization`, CPF, e-mail conforme o caso) removidos na origem, não no destino. A opção de cada logger está no `12`.
- **Log estruturado, não interpolado:** string concatenada impede redaction automática e facilita *log injection* (quebra de linha forjada pelo usuário poluindo a trilha).
- **A trilha de auditoria é o oposto do log de aplicação:** ela precisa registrar quem fez o quê, com retenção definida e acesso restrito — não misture as duas.
- A obrigação legal por trás disso está em `09-conformidade-legal.md` (A09 + minimização).

## Definition of Done — Segurança

- Negar por padrão. Validar no servidor. **Falhar fechado.**
- Nenhuma concatenação de input em query/comando.
- Nenhum segredo no código-fonte.
- Todo controle crítico (A01, A04, A05, A07, A10 e CSRF) tem teste/regra que **falha se o controle for removido**.
- Toda mudança de estado autenticada por cookie tem defesa anti-CSRF.
- Política de senha conforme NIST SP 800-63B-4; onde houver MFA, existe opção resistente a phishing.
- Dependências instaladas por lockfile congelado, com cooldown e scripts de instalação desligados (config no `11`); dependência nova conferida antes de entrar.
- PII fora dos logs e criptografada em repouso.
- Nenhum segredo alcança o bundle do frontend.
- Se há IA no produto: cada ferramenta do modelo tem authz própria, a agência é mínima e ação de alto impacto pede confirmação humana.
- Controles de infraestrutura (banco, pipeline, deploy, segredos, ambiente com agentes) verificados conforme o **DoD do `11`**.
- **Particularidades do stack em uso** conferidas no `12-seguranca-por-tecnologia.md` (as seções correspondentes ao `04`).
