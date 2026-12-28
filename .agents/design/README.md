# Entregas de design

Cópia versionada das entregas da **fonte de design declarada no `10-design-system.md`** (artifact de Design do Claude, Figma, Penpot ou code-first). É daqui — e não da fonte — que todos os agentes implementam.

Convenção: um diretório por tela/fluxo — `{YYYY-MM-DD}-<tela-ou-fluxo>/`. A mais recente por data é a vigente; as anteriores são histórico.

| Diretório | Escopo | Design system |
|---|---|---|
| `2026-12-27-telas-implementadas/` | Retrato do que está implementado: 178 telas do app, e-mails, relatório PDF e simulador, desktop e celular. **Vigente para as telas já implementadas** (ADR-0032). | Industry (ADR-0005) |
| `2026-09-06-lumitrack-completo/` | Produto inteiro — 10 telas: as 8 do export anterior (byte-idênticas) mais `LumiTrack Home v2` (app logado redesenhado, com Grupo A) e `LumiTrack Relatório A4` (template do relatório exportado). **Vigente para o que ainda não tem código, o relatório A4 e os tokens.** | Industry (ADR-0005) |
| `2026-07-31-lumitrack-completo/` | Produto inteiro — 8 telas (landing, auth, LGPD, app logado, simulador IoT). Histórico: superado pelo bundle acima, que contém as mesmas 8 telas. | Industry (ADR-0005) |

Índice das telas, mapeamento para o código e como abrir os protótipos: seção "Bundle vigente" do `10-design-system.md`.

Regras completas (tokens como contrato, divergência, ausência, acessibilidade e particularidades de cada ferramenta) em `../context/10-design-system.md`.
