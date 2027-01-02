# 10 — Design System & UI/UX

> Fonte única de verdade da **interface**. A UI/UX vem da **fonte de design declarada abaixo**; o código implementa a especificação — **nunca improvisa layout** quando existe design para a tela.

## Fonte de design do projeto

- **Ferramenta:** **Claude Design** (ADR-0001). A entrevista de fonte de design do `scaffold-projeto` não se aplica — a decisão já está tomada.
- **Fonte (link):** <https://claude.ai/artifact/9Rfk3WjHHVLVQtoT2C2xcR> (privado), canvas do produto. Os bundles anteriores existem só como exports no repositório.
- **Localização das entregas de design:** `.agents/design/{YYYY-MM-DD}-<escopo>/`, um diretório por export. **É a referência de implementação para todos os agentes.**
- **Autoridade sobre tokens:** os design tokens do bundle têm autoridade sobre o tema do frontend. O design system do produto é o **Industry** (ADR-0005); `design-system/styles.css` do bundle é a fonte única de tokens e classes.

## Localização e convenção dos bundles

- O escopo de um export pode ser **uma tela, um fluxo ou o produto inteiro** — nomeie o diretório pelo que ele de fato cobre (`...-login/`, `...-onboarding/`, `...-lumitrack-completo/`).
- **A estrutura interna do export é preservada como veio** — não reorganize nem renomeie arquivos. Os protótipos referenciam `_ds/`, `support.js` e `uploads/` por caminho relativo; mexer na árvore quebra o rendering.
- Ao receber um novo bundle, o diretório antigo **não é apagado**. "O mais recente é o vigente" vale **por tela**, não por diretório: um export amplo posterior não invalida automaticamente o bundle mais recente de uma tela específica. Em caso de dúvida, consulte "Bundle vigente".

## Bundle vigente

Há duas referências, cada uma com o seu escopo (ADR-0035):

| O que você vai alterar | Referência |
|---|---|
| Telas do app e do simulador, e-mails e relatório PDF | `.agents/design/2026-12-28-lumitrack-design/` |
| **Tokens** e o que só existe no bundle de setembro (Cálculos e tarifas) | `.agents/design/2026-09-06-lumitrack-completo/` |

### Canvas de 2026-12-28

214 telas em desktop e celular, com estados vazios, de erro e de carregamento, modais e tema claro e escuro. `project/canvas.json` lista cada tela com o título e a página.

- Para abrir: `npx serve .agents/design/2026-12-28-lumitrack-design/project` e acesse `Main.dc.html`.
- **Parte das telas ainda não tem código:** medidor Modbus, relatório PDF, e-mails, landing e textos revisados. Cada parte entra pelo item correspondente da Fase 31. Fora deles, mantenha o comportamento atual e pergunte antes de adotar o desenho novo.
- A tela de acesso do simulador (token) substitui o login de e-mail e senha do bundle de setembro.
- As páginas de relatório substituem o `LumiTrack Relatório A4.dc.html` como alvo do PDF.
- Capturar uma tela não a promove a desenhada: as versões provisórias listadas adiante continuam com `TODO(design)`.
- Nas telas do simulador, o caminho do `support.js` foi ajustado para a raiz, e os arquivos `/_blob/` viraram caminhos relativos. O resto é o export como veio.

O `app.css` do canvas traz as cores de status do tema claro também no escuro, onde ficam entre 2,2:1 e 2,7:1, e um verde e um amarelo abaixo de 4,5:1 no claro. As telas que usam essas cores sobrescrevem `--color-status-*` no `<helmet>`, com os valores de `frontend/src/styles/industry.css`; uma tela nova que as use precisa do mesmo trecho. O mesmo trecho pinta o texto "Dados ao vivo" (`.text-status-live`) com `--color-status-success`; o verde "live" fica só no ponto.

A cópia de 2026-12-27 (`2026-12-27-telas-implementadas/`) fica como retrato do que estava implementado naquele dia.

### Bundle de 2026-09-06

**`.agents/design/2026-09-06-lumitrack-completo/`** é o export do produto inteiro, fidelidade **hifi** (cores, tipografia, espaçamentos, estados e microinterações são finais). Design system: **Industry** (ADR-0005). A tabela e as notas abaixo descrevem este bundle. Para telas, e-mails e relatório, vale a cópia de 2026-12-28 (ADR-0035): o mapeamento abaixo serve para achar o código, e o arquivo citado só é alvo quando a tela não existe naquela cópia.

Este bundle é o export de 2026-07-31 **mais duas telas novas** — as 8 anteriores vieram byte-idênticas. O que mudou:

- **`LumiTrack Home v2.dc.html` substitui `LumiTrack Home.dc.html` como alvo do app logado.** A declaração é necessária porque as duas cobrem a mesma superfície e a v2 redesenha a arquitetura de informação inteira. Navegação-alvo: **Painel · Análise · Histórico · Relatórios · Alertas · Distribuidoras · Sobre o projeto**, mais **Configurações** (Cadastro, Relatórios, Metas, Conta). "Propriedades" deixa de ser item de menu e vira a tela de **Análise**; o CRUD da hierarquia migra para Configurações → Cadastro.
- **A v2 traz o handoff de Grupo A** (demanda contratada, postos horários, ultrapassagem, tarifas com vigência); a ressalva "sem handoff de design" da Fase 19 no roadmap deixou de valer. A v2 também alcança escopo das Fases 20–22 (demanda de ponta e fora de ponta, PLD/submercado/comercializadora do mercado livre).
- **`LumiTrack Relatório A4.dc.html`** é o template do relatório exportado (capa, consumo diário, por ambiente, por dispositivo, alertas, observações, paginação).

| Tela | Arquivo | Equivalente no código |
|---|---|---|
| Landing pública | `LumiTrack Landing.dc.html` | `pages/landing/LandingPage.tsx` |
| Login | `LumiTrack Login.dc.html` | `pages/auth/LoginPage.tsx` |
| Registro | `LumiTrack Registro.dc.html` | `pages/auth/RegisterPage.tsx` |
| Recuperar senha | `LumiTrack Recuperar Senha.dc.html` | `pages/auth/ForgotPasswordPage.tsx`, `pages/auth/ResetPasswordPage.tsx`; `pages/auth/ConfirmEmailChangePage.tsx` reaproveita o layout sem handoff próprio |
| LGPD / privacidade | `LumiTrack LGPD.dc.html` | `pages/legal/` |
| **App logado — alvo.** Chrome (sidebar, topbar, menu do usuário) | **`LumiTrack Home v2.dc.html`** | `components/layout/` |
| Painel | `Home v2` (view do painel) | `pages/dashboard/` |
| Análise (propriedade, área, dispositivo e a aba de grandezas elétricas) | `Home v2` | `pages/analysis/`, `pages/property/PropertyDetailsPage.tsx`, `pages/area/`, `pages/device/`, `components/electrical/` |
| Histórico e comparações | `Home v2` (view `hist`) | `pages/history/` |
| Relatórios | `Home v2` (view `reports`) e `LumiTrack Relatório A4.dc.html` | `pages/report/` |
| Alertas | `Home v2` | `pages/alert/` |
| Distribuidoras | `Home v2` | `pages/distributor/` |
| Configurações: Cadastro, Relatórios, Metas | `Home v2` | `pages/settings/` (`RegistrationPage`, `ReportSchedulesPage`, `GoalsPage`, com `SettingsLayout`) |
| Perfil e Segurança (MFA) | `Home v2` | `pages/profile/`, `pages/settings/SecurityPage.tsx` |
| Relatório exportado (template A4) | `LumiTrack Relatório A4.dc.html` | `backend/src/modules/report/generators/` (`reportPdf.ts`, `documentPdf.ts`, `pdfLayout.ts`) |
| App logado — versão anterior, **histórico** | `LumiTrack Home.dc.html` | substituída pela v2; não rege nenhuma tela |
| Login do simulador IoT | `LumiTrack IoT Login.dc.html` | — (não existe; o perímetro do simulador é protegido por token estático, então tela de login é decisão de UX, não lacuna de segurança) |
| Dashboard do simulador IoT | `LumiTrack IoT Simulator.dc.html` | `iot-simulator/ui/` |

> **Telas do código sem handoff no bundle** (cada uma carrega um `TODO(design)` e cai na **regra de ausência**):
>
> - **Sobre o projeto** (`pages/about/AboutPage.tsx`, rota `/sobre`) — a v2 traz o item na navegação, mas a seção é um espaço vazio; versão provisória no vocabulário Industry.
> - **Comparação ACR × ACL** (`pages/property/AclComparisonPage.tsx`) — só o formulário de contrato ACL, embutido no formulário da propriedade, tem handoff.
> - **Comparação Convencional × Branca** (`pages/property/BrancaComparisonPage.tsx`) — sem mockup; cobertura indireta pelos postos horários configuráveis.
> - **Campos de endereço por grandeza elétrica** (`components/meter/MeterForm.tsx`) — versão utilitária.
>
> A `ConfirmEmailChangePage` não tem handoff próprio nem `TODO(design)`: reaproveita o layout de Recuperar senha. Simulações não tem handoff nem tela (a página placeholder foi apagada na Fase 23).
>
> **A v2 é o design-alvo e o app implementa a maior parte dela** (Fases 23–28; o `02-requisitos.md` marca o status de cada requisito). **Desenhado na v2 e ainda sem código:** a aba Configurações → Cálculos e tarifas (histórico de tarifas vigentes, com os modais de editar e duplicar); ela **tem handoff**, e o `02-requisitos.md` mantém o catálogo tarifário com vigência como planejado. Trabalho de UI em tela **já implementada** segue a v2 direto; tela nova a partir dela é feature nova, com o rito normal de roadmap/issue.

- O `README.md` do bundle (em `design_handoff_lumitrack/`) é a especificação: mapa de telas, tokens, vocabulário de classes (`.lt-*`), estado mínimo e comportamento. **Ele descreve o export anterior** — não cobre `Home v2` nem `Relatório A4`; para essas duas, a especificação é o próprio `.dc.html`.
- `design-system/styles.css` é a **fonte única** de tokens e classes do Industry. O bundle traz também `_ds/modernist-*` e `_ds/classical-*`, que **não** são usados (ADR-0005).
- Os `.dc.html` são protótipos autocontidos (markup = layout, `renderVals()` = dados mock, `<style>` = tokens locais) — **referência de design, não código para copiar**.
- Para abrir: `npx serve .agents/design/2026-09-06-lumitrack-completo`.

> **Estado da migração (2026-08-09):** a migração do frontend para o Industry está **concluída**. O tema anterior (âmbar/slate, dark mode por classe `.dark`) não existe mais; o dark mode é por `data-theme` e os tokens vêm de `frontend/src/styles/industry.css` (ADR-0005 e ADR-0006). Trabalho de UI em tela já migrada segue o bundle direto.
>
> **Escala tipográfica e de espaçamento (Fase 18).** Tipografia: escala aditiva de 26 tokens (`--text-10` a `--text-44`, incluindo os passos de meio pixel do bundle), que coexiste com a escala nomeada do Tailwind. Espaçamento tem **duas camadas**: o multiplicador `--spacing: var(--space-1)` (3.4px×N) cobre só os componentes de base do Industry (`.btn`/`.card`/`.dialog`); o layout de página no bundle usa medida livre, sem grade, e há uma segunda escala de 8 tokens de alta frequência (`--spacing-9px/15px/22px/26px/30px/46px/1200px`). Sete valores repetidos 8 vezes ou mais também são tokens: `tracking-07em/08em/09em`, `leading-1-05/1-55`, `gap-7px` e `gap-fluid-20px` (este é o `clamp` do vão entre blocos); token novo dessas famílias precisa entrar no `lib/cn.ts`. O que já era arbitrário está contado por arquivo em `frontend/eslint-suppressions.json`; valor arbitrário novo reprova (`local/no-arbitrary-value`: medida, lista de medidas, `clamp`, `calc`, `min` e `max`), e quem remove um roda `eslint . --prune-suppressions`. A contagem é por arquivo, então trocar um valor arbitrário por outro no mesmo arquivo passa, e a revisão é o controle ali. **Sufixo `px` obrigatório nos nomes:** um nome puramente numérico colide com o namespace que o multiplicador resolve dinamicamente. Há também `--color-status-live` e 7 tokens de bandeira sobre fundo escuro (`--color-flag-*`). O lint anti-regressão está em `frontend/eslint.config.js`.
>
> **Blueprint vs. cantos manuais (Fase 18).** `.blueprint` (borda 1px + 4 marcas `+` nos cantos) veste todo elemento que é, ele mesmo, um cartão/painel autônomo (`design-system/industry-readme.md`). Dois casos ficam de fora: **(1)** conteúdo aninhado dentro de um `.blueprint` não ganha moldura própria; **(2)** estados vazios/de espera (borda tracejada, skeleton) sinalizam "sem conteúdo" e não recebem marcas. A Industry é "square-cornered": `rounded-lg`/`rounded-xl` em cartão é divergência.

## Regras universais (independem da ferramenta)

**Especificação, não sugestão**

- Componentes, hierarquia, espaçamento e tokens da entrega de design têm autoridade sobre qualquer default de biblioteca de UI ou preferência estética do agente.
- Quando existe design para a tela, **não se improvisa layout** — nem "melhorando", nem simplificando.

**Tokens são contrato**

- Cor, tipografia, espaçamento, raio e sombra vêm da escala de tokens; **proibido hardcodar** valor fora dela (`#3B82F6`, `mt-[13px]`).
- Valor pedido pelo design que não existe na escala é **decisão de token**: atualize o tema e reflita na ferramenta de design — não driblar inline.
- Mudança de token é mudança de design system: registre no changelog.

**Versionamento**

- A entrega de design é versionada junto do código, com data no nome; a mais recente é a vigente e as anteriores são histórico (mesma lógica append-only do changelog).
- **Implementa-se a partir da cópia versionada, nunca direto da fonte.** Fonte mais nova que a cópia é divergência: pare e pergunte se a nova versão deve ser exportada para `.agents/design/` antes de implementar.
- Assets referenciados são copiados para o projeto — nunca referenciados de caminho externo.

**Regra de divergência (pergunte antes de assumir — mesma do `07`)**

Se o design conflitar com um padrão do kit, **pare e pergunte**; não "corrija" o design silenciosamente nem viole o padrão:

- **Acessibilidade/segurança:** contraste insuficiente, campo sensível sem tratamento adequado, dado exposto na UI (`05`, `09`).
- **Componente fora do stack:** o design implica biblioteca ausente no `04` — decisão de stack, não de implementação.
- **Comportamento não especificado:** o design mostra o happy path mas não estados de erro, vazio, carregando, offline ou permissão negada. Proponha seguindo o padrão visual e **explicite a suposição**.
- **Responsividade não definida:** quais breakpoints o design cobre e o que acontece fora deles.

**Regra de ausência**

Sem design para a tela pedida: (1) avise; (2) pergunte se aguarda ou implementa **versão utilitária provisória** marcada com `// TODO(design): aguardando design — <tela>`; (3) registre como provisória no changelog. A `auditoria-qualidade` reporta `TODO(design)` remanescentes.

**Sincronização nos dois sentidos**

Componente ou token criado no código precisa voltar para a ferramenta de design; caso contrário, o próximo design nasce desalinhado com o que existe. Drift de design é drift de documentação (`06`) — mesma doença.

**Acessibilidade é requisito, não refinamento**

Alvo **WCAG 2.2 AA**: contraste, foco visível, navegação por teclado, rótulo associado a campo, `alt` significativo, ordem de leitura, `aria-live` em conteúdo dinâmico. Design que não especifica estados de foco e erro está incompleto — vale a regra de divergência.

## Particularidades por ferramenta

> Preencha a seção correspondente à ferramenta escolhida; ignore as demais.

**Artifact de Design do Claude** *(verificado em 2026-12)*
- Desde 14/12/2026 o design do Claude vive como **artifact do tipo Design**; o site separado claude.ai/design foi encerrado. Cria-se numa conversa do Claude (web ou desktop) ou no Claude Code com `/design <descrição>` (v2.1.265+). O artifact nasce privado. Em Team/Enterprise, um Owner precisa habilitar o tipo Design na organização.
- **Fonte:** registre o link do artifact no campo "Fonte (link)" acima. O design system do projeto é um artifact do tipo **Design System**, marcado como padrão da organização; no Claude Code, `/design-sync` (v2.1.334+, sessão local com artifacts) publica nele os componentes e tokens do código — confira se a sua stack de frontend é suportada antes de contar com ele.
- **Cópia versionada (obrigatória):** na biblioteca de artifacts, **Download project** → extraia em `.agents/design/{YYYY-MM-DD}-<tela>/`. O projeto traz o guia da marca (`project/README.md`) e os tokens (`project/tokens.json`); confira a estrutura na primeira exportação e registre no ADR da ferramenta. Codex, Cursor e Antigravity implementam só a partir desta cópia.
- **Claude Code:** pode ler o artifact pelo link para conferir se há versão mais nova que a cópia — se houver, vale a regra de divergência (pergunte antes de exportar e implementar).
- Comentário no artifact **não é requisito**: o que precisa valer vai para a issue ou para o `02`.
- **Descontinuados — não use:** MCP do Claude Design, `/design-login`, `/design consent`/`revoke` e o *handoff bundle* "Send to local coding agent" do site encerrado.

**Figma**
- Handoff por **Dev Mode**: inspecione medidas e propriedades a partir do frame publicado; combine com *component properties* nomeadas para que o código espelhe a nomenclatura do design.
- **Tokens** via Variables (ou Tokens Studio) exportados para o tema — evite transcrição manual, que é a origem mais comum de drift.
- Anexe ao repositório a **referência do frame** (link + versão/nome da página), já que o arquivo vive fora do controle de versão do código: sem isso não há como saber qual versão do design gerou aquela tela.
- Comentário no Figma **não é requisito**: o que precisa valer vai para a issue ou para o `02`.

**Penpot**
- Alternativa open-source com arquivo `.penpot` **versionável no próprio repositório** — vantagem real de rastreabilidade sobre ferramentas hospedadas.
- Inspeção de código nativa; exportação de tokens conforme o padrão W3C de design tokens.

**Code-first (sem ferramenta de design)**
- Válido quando não há designer: o **design system no código é a fonte de verdade** (biblioteca de componentes + tema).
- Exige compensação explícita: catálogo de componentes navegável (Storybook ou equivalente), tokens declarados num único lugar e revisão de UI no PR — sem isso, "code-first" vira "cada tela do seu jeito".
- A regra de ausência não se aplica; a de divergência vira **revisão de consistência**: componente novo que duplica um existente é dívida, não entrega.
