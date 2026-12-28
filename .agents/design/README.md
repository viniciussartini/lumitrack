# Entregas de design

Cópia versionada das entregas da **fonte de design declarada no `10-design-system.md`** (artifact de Design do Claude, Figma, Penpot ou code-first). É daqui — e não da fonte — que todos os agentes implementam.

Convenção: um diretório por tela/fluxo — `{YYYY-MM-DD}-<tela-ou-fluxo>/`. A mais recente por data é a vigente; as anteriores são histórico.

| Diretório | Escopo | Design system |
|---|---|---|
| `2026-12-28-lumitrack-design/` | 214 telas do app, do simulador, e-mails e relatório PDF, desktop e celular. **Vigente** (ADR-0035); parte delas ainda não tem código (Fase 31). | Industry (ADR-0005) |
| `2026-12-27-telas-implementadas/` | Retrato do que estava implementado em 2026-12-27: 178 telas. Histórico. | Industry (ADR-0005) |
| `2026-09-06-lumitrack-completo/` | Produto inteiro — 10 telas: as 8 do export anterior (byte-idênticas) mais `LumiTrack Home v2` (app logado redesenhado, com Grupo A) e `LumiTrack Relatório A4` (template do relatório exportado). **Vigente para os tokens e para o que só existe nele** (Cálculos e tarifas). | Industry (ADR-0005) |
| `2026-07-31-lumitrack-completo/` | Produto inteiro — 8 telas (landing, auth, LGPD, app logado, simulador IoT). Histórico: superado pelo bundle acima, que contém as mesmas 8 telas. | Industry (ADR-0005) |

Índice das telas, mapeamento para o código e como abrir os protótipos: seção "Bundle vigente" do `10-design-system.md`.

Regras completas (tokens como contrato, divergência, ausência, acessibilidade e particularidades de cada ferramenta) em `../context/10-design-system.md`.
