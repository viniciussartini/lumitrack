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

## [2027-01-02] feat: mensagens de erro e leitor de tela em português

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** login recusado, erro do servidor e link de redefinição ou de confirmação inválido usam as frases da cópia. Falha sem mensagem do backend (proxy, rede) deixa de mostrar o texto em inglês do cliente HTTP. A área de avisos se chama "Notificações", o botão de fechar é "Fechar" e a página declara `lang="pt-BR"`, para o leitor de tela pronunciar em português.
- **Arquivos principais:** `frontend/src/services/api.ts`, `frontend/src/App.tsx`, `frontend/index.html`, `backend/src/modules/auth/`, `backend/src/shared/middlewares/errorHandler.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** validação do servidor sem mensagem própria ainda responde em inglês; só é alcançável fora da interface.

## [2027-01-02] feat: redação nova de Privacidade e Termos

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** a Política de Privacidade e os Termos de Uso ganham a redação da cópia nova (frases reescritas, sem travessão), mantendo os fatos atuais sobre infraestrutura, e-mail e retenção. A Política vai para a 1.8, os Termos para a 1.1 e a versão do consentimento para 1.8.
- **Arquivos principais:** `frontend/src/legal/`, `backend/src/shared/legal/consentVersion.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.

## [2027-01-02] feat: e-mails no modelo novo

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** redefinição de senha, confirmação do e-mail novo, aviso de troca e relatório agendado usam um modelo comum com a identidade e a redação da cópia nova. O texto puro sai do mesmo conteúdo do HTML, e todo valor é escapado pelo modelo.
- **Arquivos principais:** `backend/src/shared/email/layout.ts`, `logo.ts` e os três módulos de envio.
- **Decisões/ADRs:** o logo vai anexado à mensagem (CID), sem carregar nada de fora.
- **Pendências:** sem provedor SMTP, a conferência foi pelo conteúdo gerado; falta ver o resultado num cliente de e-mail real.

## [2027-01-02] feat: regras das frases de resumo do relatório

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** RN54 define o que cada seção do relatório de consumo e do mensal pode afirmar, inclusive nas ausências, e as frases ficam em funções puras com teste. Ainda não aparecem no PDF.
- **Arquivos principais:** `backend/src/modules/report/summaries.ts`, `.agents/context/02-requisitos.md`.
- **Decisões/ADRs:** limite de 20% para "variou pouco"; sem comparação com o mês anterior quando o mês está em curso.
- **Pendências:** ligar as frases ao PDF; a RN54 segue `[planejado]` até lá.

## [2027-01-02] feat: capa, cabeçalho e rodapé dos relatórios PDF

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** todos os tipos de relatório abrem com capa e levam em cada página o cabeçalho com o alvo e o período e o rodapé com a emissão e "Página N de M". O texto usa Barlow e Barlow Condensed, e o logo é desenhado em vetor. O miolo não muda.
- **Arquivos principais:** `backend/src/modules/report/generators/frame.ts`, `fonts.ts`, `pdfLayout.ts`, `backend/src/shared/pdf/logo.ts`, `brand.ts`.
- **Decisões/ADRs:** fontes pelos pacotes `@expo-google-fonts/barlow` e `barlow-condensed` (OFL), porque o `pdfkit` não recorta o WOFF2 do `@fontsource`.
- **Pendências:** o PDF da exportação de dados pessoais mantém a identidade antiga.

## [2027-01-02] feat: relatório mensal e de consumo com indicadores e gráficos

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o mensal traz consumo, custo, média diária, meta do mês, consumo por dia, por ambiente e o consumo contra a meta no ano; o de consumo traz o panorama e a tabela diária. Cada seção abre com a frase da RN54, e o bloco sem dado é omitido ou diz que não há. O CSV não muda. Um mensal de exemplo (30 dias, 5 ambientes, 11 meses de meta) sai em menos de 0,1 s, com cerca de 50 KB.
- **Arquivos principais:** `backend/src/modules/report/generators/consumptionBody.ts`, `charts.ts`, `report.service.ts`.
- **Decisões/ADRs:** o relatório lê a meta em kWh e o consumo mensal da propriedade, sem cálculo próprio de consumo.
- **Pendências:** o mensal do Grupo A usa este mesmo miolo até ganhar o próprio.

## [2027-01-02] feat: regras das frases dos relatórios do Grupo A

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** RN55 define o que o mensal do Grupo A e o relatório de demanda podem afirmar sobre demanda, consumo, conta, ponta e mercado livre, e as frases ficam em funções puras com teste. Ainda não aparecem no PDF.
- **Arquivos principais:** `backend/src/modules/report/groupASummaries.ts`, `.agents/context/02-requisitos.md`.
- **Decisões/ADRs:** a tolerância de demanda vem da mesma constante do cálculo da conta.
- **Pendências:** ligar as frases ao PDF; a RN55 segue `[planejado]` até lá.

## [2027-01-02] feat: relatório de demanda no modelo novo

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o relatório de demanda passa a abrir com três cartões (postos acima da contratada, excesso e folga até o limite de tolerância), traz o aviso de ultrapassagem, uma barra de medida e contratada por posto, a tabela por posto e as notas de leitura. A capa mostra a modalidade tarifária. O CSV não mudou.
- **Arquivos principais:** `backend/src/modules/report/generators/` (`demandPdf.ts`, `demandBar.ts`, `demandNotice.ts`, `blocks.ts`), `documents/demandDocument.ts`.
- **Decisões/ADRs:** quando o excesso passa da tolerância, o terceiro cartão vira "Acima do limite de tolerância", para não mostrar folga negativa. Os cartões e o título de seção saíram do corpo de consumo para `blocks.ts`, usado pelos dois.
- **Pendências:** a citação da REN ANEEL 1.000/2021, art. 301, na nota de rodapé veio do desenho e não foi conferida na norma.

## [2027-01-02] feat: relatório mensal do Grupo A, panorama e demanda

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o relatório mensal de uma propriedade do Grupo A ganha capa própria (modalidade, ambiente de contratação e demanda contratada), uma página de panorama (indicadores, aviso de demanda, consumo por dia com os domingos destacados, demanda ao lado da divisão da conta e meta) e uma de demanda, horário de ponta, consumo e custo por posto e consumo por área. A conta vem do módulo de consumo, sem cálculo próprio. Área, dispositivo e CSV não mudaram.
- **Arquivos principais:** `backend/src/modules/report/` (`groupAContent.ts`, `report.service.ts`), `generators/` (`groupAMonthlyBody.ts`, `groupAPanorama.ts`, `groupADemandPage.ts`, `stackedBar.ts`, `charts.ts`).
- **Decisões/ADRs:** sem catálogo tarifário ou sem leitura, o relatório sai sem o custo e diz isso, em vez de falhar. Corrigido no gráfico de colunas o eixo que quebrava números acima de 10.000 em duas linhas, também no relatório mensal comum.
- **Pendências:** composição da conta e comparação entre mercado livre e cativo, incluindo o cartão de economia.

## [2027-01-02] feat: relatório mensal do Grupo A, conta e mercado livre

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o relatório mensal do Grupo A ganha a página da conta (composição por parcela) e, no mercado livre, a comparação com o cativo de janeiro ao mês do relatório, em gráfico e tabela, mais o cartão de economia no panorama. Os valores vêm do mesmo serviço da tela de comparação. RN55 passa a `[implementado]`.
- **Arquivos principais:** `backend/src/modules/report/` (`groupAContent.ts`, `report.service.ts`, `report.routes.ts`), `generators/` (`groupABillPage.ts`, `billParts.ts`, `charts.ts`).
- **Decisões/ADRs:** sem contrato no mês do relatório, a comparação mostra os meses anteriores e o cartão de economia não aparece. Quando o livre sai mais caro, o cartão vira "Custo a mais no mercado livre".
- **Pendências:** nenhuma nova.

## [2027-01-02] feat: regras das frases do relatório de qualidade de energia

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** RN56 no `02` e as funções que deduzem a tensão nominal, comparam as fases com a faixa adequada e resumem a tensão e a distorção harmônica por dia. Ainda sem uso no PDF.
- **Arquivos principais:** `backend/src/modules/report/qualitySummaries.ts`, `.agents/context/02-requisitos.md`.
- **Decisões/ADRs:** tensão nominal deduzida da média medida, sem campo novo no cadastro. A comparação com a faixa é indicativa.
- **Pendências:** os limites foram conferidos nas Tabelas 4 e 5 do Anexo 8.A da REN 956/2021, numa cópia hospedada por terceiro. O site da ANEEL recusou a leitura automática, então revisões posteriores do Módulo 8 não foram verificadas.

## [2027-01-02] feat: relatório de qualidade de energia no modelo novo

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o relatório de qualidade de energia ganha seis indicadores, a tensão por fase contra a faixa adequada, os gráficos diários de tensão e de distorção harmônica e, em seguida, as duas tabelas. A capa mostra os dias com leituras. O CSV não mudou. RN56 passa a `[implementado]`.
- **Arquivos principais:** `backend/src/modules/report/generators/` (`qualityPdf.ts`, `lineChart.ts`, `voltageRangeChart.ts`, `pdfLayout.ts`, `documentPdf.ts`), `documents/powerQualityDocument.ts`.
- **Decisões/ADRs:** título de coluna que não cabe numa linha agora quebra, em vez de terminar em reticências; vale para todas as tabelas dos relatórios.
- **Pendências:** nenhuma nova.

## [2027-01-02] feat: relatório de alertas no modelo novo

- **Branch:** `epic/724-revisao-design`
- **Tipo:** feature
- **O quê:** o relatório de alertas ganha três indicadores, a lista de disparos com o lado vigiado e o aviso sobre o disparo ainda em curso. O CSV não mudou. Com os três tipos de documento desenhando o próprio PDF, o gerador genérico de resumo e tabelas saiu.
- **Arquivos principais:** `backend/src/modules/report/generators/` (`alertsPdf.ts`, `documentTables.ts`, `pdfLayout.ts`, `reportPdf.ts`), `documents/alertsDocument.ts`.
- **Decisões/ADRs:** colunas de texto podem quebrar em várias linhas; a data fica numa linha e a hora na outra.
- **Pendências:** nenhuma nova.

## [2027-01-02] docs: revisão dos READMEs

- **Branch:** `epic/724-revisao-design`
- **Tipo:** docs
- **O quê:** o README da raiz passa a listar os cinco tipos de relatório e o que o PDF traz. O `backend/README.md` foi conferido depois das duas dependências de fonte e carimbado de novo, sem mudança no texto.
- **Arquivos principais:** `README.md`, `backend/README.md`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** o `frontend/.env.example` traz `VITE_API_BASE_URL`, que o código não lê.

## [2027-01-02] fix: correções do CI e da revisão do PR

- **Branch:** `epic/724-revisao-design`
- **Tipo:** fix
- **O quê:** o teste da versão do consentimento passa a ler o cabeçalho novo da política, que era a falha do CI. Nos gráficos, um dia isolado deixa de apagar o trecho de linha anterior. A frase da meta ignora o mês em curso e não cita intervalo quando há lacuna. Tabela que começa no fim da página sai com um cabeçalho só (#731). Com um posto sem medição, os cartões de demanda ficam como "-", e no mês em curso a frase diz "até a emissão". A tensão nominal sai da fase de maior média. O CSV deixa de buscar o que só o PDF desenha, o e-mail chama o período do mensal pelo mês, e o relatório do Grupo A diz "área", como no desenho.
- **Arquivos principais:** `backend/src/modules/report/`, `backend/src/modules/report-schedule/ReportScheduleRunner.ts`, `backend/src/shared/legal/consentVersion.test.ts`, `.agents/context/02-requisitos.md`.
- **Decisões/ADRs:** RN54, RN55 e RN56 detalham o mês em curso e a tensão nominal.
- **Pendências:** nenhuma nova.

## [2027-01-02] refactor: tipos dos documentos de relatório

- **Branch:** `epic/724-revisao-design`
- **Tipo:** refactor
- **O quê:** os três documentos de relatório viram uma união discriminada, sem `as` na escolha do gerador. A escolha do pior posto de demanda, os nomes dos meses e o limite de 5% passam a ter uma origem só.
- **Arquivos principais:** `backend/src/modules/report/report.types.ts`, `generators/reportPdf.ts`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** nenhuma.
