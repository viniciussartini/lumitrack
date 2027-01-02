## [2027-01-02] feat: landing com a cópia nova

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** a landing segue a cópia de design de 2026-12-28. Sai a promessa de economia na conta média, os indicadores passam a ser três, os acréscimos das bandeiras aparecem com três casas e a chamada final ganha o desenho de fundo.
- **Arquivos principais:** `frontend/src/pages/landing/LandingPage.tsx`, `frontend/src/pages/landing/LandingPage.test.tsx`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] feat: telas de acesso e "Sobre o projeto" com a cópia nova

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o "Sobre o projeto" segue a cópia nova e passa a descrever o atendimento ao Grupo A, que o texto anterior dava como fora do escopo. A descrição do código de verificação no login e a confirmação da troca de e-mail foram reescritas.
- **Arquivos principais:** `frontend/src/content/about.md`, `frontend/src/pages/auth/LoginPage.tsx`, `frontend/src/pages/auth/ConfirmEmailChangePage.tsx`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] feat: área logada com a cópia nova

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** painel, análise, comparações, alertas, relatórios, cadastro, metas, segurança e perfil passam a usar a cópia de design. Os textos e rótulos com travessão foram reescritos. Nos alertas de potência, fica a redação atual, que descreve o lado vigiado; as capturas do design que citam só a faixa são anteriores a ele.
- **Arquivos principais:** `frontend/src/components`, `frontend/src/pages`, `frontend/src/types/property.types.ts`, `frontend/src/lib/peakHours.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] feat: valor ausente como "-" e bandeiras com três casas

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** valor ausente aparece como "-" em toda a interface. O acréscimo das bandeiras aparece com três casas, como é publicado, e o Painel passa a usar o mesmo formatador da lista de bandeiras.
- **Arquivos principais:** `frontend/src/lib/format.ts`, `frontend/src/types/tariff-flag.types.ts`, `frontend/src/components/dashboard/DashboardKpiRow.tsx`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.
