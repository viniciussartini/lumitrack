import { Link } from "react-router"
import { BarChart3, Flag, Mail, TrendingUp, Zap } from "lucide-react"
import { Blueprint } from "@/components/ui/Blueprint"
import { Button } from "@/components/ui/Button"
import { LiveBadge } from "@/components/ui/LiveBadge"
import { Tag } from "@/components/ui/Tag"
import { useLiveTicker } from "@/hooks/useLiveTicker"
import { GITHUB_REPO_URL, GitHubIcon } from "@/components/ui/GitHubIcon"
import { PRIVACY_CONTACT_EMAIL } from "@/config/privacy"
import { useTariffFlag } from "@/hooks/queries/useTariffFlag"
import {
    TARIFF_FLAG_BORDER_CLASS,
    TARIFF_FLAG_LABELS,
    TARIFF_FLAG_TEXT_CLASS,
    formatTariffFlagNote,
    tariffFlagPer100Kwh,
} from "@/types/tariff-flag.types"
import { cn } from "@/lib/cn"

/**
 * Landing pública (rota `/`).
 * Layout conforme `LumiTrack Landing.dc.html`. Vive dentro de `PublicRoute`
 * (AppRouter.tsx): visitante não autenticado vê esta página; autenticado é
 * redirecionado para `/dashboard`, mesma regra já aplicada a /login e /registro.
 *
 * Puramente apresentacional — sem chamada de API. O painel "ao vivo" do hero
 * anima kW/custo/gráfico via `useLiveTicker` (`hooks/useLiveTicker.ts`,
 * compartilhado com o Login) e os valores de bandeira/relatório são
 * ilustrativos fixos — não há sessão nem medidor antes do login, então não
 * há dado real para mostrar.
 *
 * O protótipo não especifica comportamento mobile (10-design-system.md §
 * "comportamento não especificado") — os grids de 3/4 colunas do handoff
 * colapsam progressivamente em telas menores, e os links centrais da nav
 * somem abaixo de `md` (resta marca + Entrar + Criar conta).
 */
export const LandingPage = () => (
    <div className="min-h-screen">
        <LandingNav />
        <main>
            <LandingHero />
            <LandingMetrics />
            <LandingFeatures />
            <LandingFlags />
            <LandingReports />
            <LandingAudience />
            <LandingClose />
        </main>
        <LandingFooter />
    </div>
)

// Subcomponentes locais — só usados nesta página, sem motivo pra extrair.

const NAV_LINKS = [
    { href: "#recursos", label: "Recursos" },
    { href: "#bandeiras", label: "Bandeiras" },
    { href: "#relatorios", label: "Relatórios" },
    { href: "#planos", label: "Para quem é" },
]

const LandingNav = () => (
    <nav
        className="nav border-divider sticky top-0 z-20 gap-[28px] border-b"
        style={{
            background: "color-mix(in srgb, var(--color-bg) 88%, transparent)",
            backdropFilter: "blur(8px)",
        }}
    >
        <span className="nav-brand gap-9px inline-flex items-center tracking-[-.01em]">
            <img src="/lumitrack-logo.svg" alt="" className="w-26px block h-[29px]" />
            <span className="whitespace-nowrap">
                Lumi
                <span className="from-brand-blue via-brand-gradient-mid to-brand-gradient-end bg-linear-to-r bg-clip-text text-transparent">
                    Track
                </span>
            </span>
        </span>
        <div className="hidden md:contents">
            {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="lt-nav-link">
                    {link.label}
                </a>
            ))}
        </div>
        <Link to="/login" className="lt-nav-link ml-[8px]">
            Entrar
        </Link>
        {/* `.nav a` (industry.css, regra do próprio `.nav` base) tem mais
            especificidade que `.btn-primary` na mesma layer e vence: sem o
            style inline, o texto herda a cor escura do `<nav>` (`color:
            inherit`) em vez do `var(--color-bg)` do botão, e ainda muda de
            cor no hover via `.nav a:hover` — nenhum outro botão do app tem
            esse efeito, porque nenhum outro fica dentro de um `.nav`. Style
            inline sempre vence regra externa (com ou sem :hover), então
            resolve as duas coisas de uma vez. */}
        <Button asChild style={{ color: "var(--color-bg)" }}>
            <Link to="/registro">Criar conta</Link>
        </Button>
    </nav>
)

const LandingHero = () => (
    <section className="max-w-1200px mx-auto grid grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 md:py-16 lg:grid-cols-2 lg:gap-18 lg:py-24">
        <div>
            <span className="font-heading text-accent-700 text-13 tracking-09em block font-semibold uppercase">
                Monitoramento de energia · Brasil
            </span>
            <hr className="border-divider my-3.5 border-t" />
            <h1 className="font-heading text-[clamp(40px,5.4vw,72px)] leading-[1.02] font-semibold uppercase">
                Enxergue cada
                <br />
                kWh antes que
                <br />
                ele vire <span className="text-accent">conta</span>.
            </h1>
            <p className="text-text/80 mt-22px leading-1-55 max-w-[44ch] text-base">
                O LumiTrack acompanha o consumo das suas unidades em tempo real, projeta o valor da
                fatura e simula cenários para todos os grupos tarifários do Brasil, do residencial
                B1 ao industrial de alta tensão.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg">
                    <Link to="/registro">Criar conta</Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                    <a href="#recursos">Ver como funciona</a>
                </Button>
            </div>
            <div className="text-text/58 text-12-5 mt-26px flex flex-wrap gap-5">
                <span className="inline-flex items-center gap-1.5">
                    <span className="bg-accent h-1.5 w-1.5" />
                    Pessoas físicas e jurídicas
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="bg-status-highlight h-1.5 w-1.5" />
                    Leitura 24/7
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="bg-accent h-1.5 w-1.5" />
                    Conforme a LGPD
                </span>
            </div>
        </div>

        <LandingLivePanel />
    </section>
)

const numberFormatter = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
})

/**
 * Painel "ao vivo" do hero — números variando via `useLiveTicker`
 * (`hooks/useLiveTicker.ts`, compartilhado com o painel de marca do Login).
 * A bandeira, diferente do kW/custo, não é mock: vem de `GET /api/tariff-flag`
 * (leitura pública desde ADR-0007) — enquanto carrega ou em erro, a
 * tag simplesmente não aparece (sem chutar uma bandeira que pode não ser a
 * real).
 */
const LandingLivePanel = () => {
    const { kwh, cost } = useLiveTicker()
    const { data: tariffFlag } = useTariffFlag()

    return (
        <Blueprint className="p-0" data-testid="landing-live-panel">
            <div className="border-divider px-18px flex items-center justify-between border-b py-3.5">
                <span className="font-heading text-text/70 text-xs font-semibold tracking-widest uppercase">
                    Painel · Tempo real
                </span>
                <LiveBadge
                    label="Ao vivo"
                    className="font-heading text-11 text-status-success tracking-08em gap-1.5 font-semibold uppercase"
                />
            </div>
            <div className="border-divider grid grid-cols-2 border-b">
                <div className="border-divider p-18px border-r">
                    <div className="font-heading text-text/55 text-11 tracking-08em mb-2 font-semibold uppercase">
                        Potência agora
                    </div>
                    <div className="font-heading text-44 font-features-['tnum'_1] leading-[.9] font-semibold">
                        {numberFormatter.format(kwh)}
                        <span className="text-text/55 ml-1 text-lg">kW</span>
                    </div>
                </div>
                <div className="p-18px">
                    <div className="font-heading text-text/55 text-11 tracking-08em mb-2 font-semibold uppercase">
                        Custo projetado / h
                    </div>
                    <div className="text-status-warning font-heading text-44 font-features-['tnum'_1] leading-[.9] font-semibold">
                        <span className="mr-0.5 text-lg">R$</span>
                        {numberFormatter.format(cost)}
                    </div>
                </div>
            </div>
            <div className="px-18px pt-4 pb-1.5">
                <div className="font-heading text-text/55 text-11 tracking-08em mb-2.5 font-semibold uppercase">
                    Consumo · últimas 24h (kWh)
                </div>
                <LiveAreaChart />
            </div>
            {tariffFlag && (
                <div className="px-18px flex items-center justify-between py-3.5">
                    <Tag
                        variant="outline"
                        className={cn(
                            "gap-7px font-semibold",
                            TARIFF_FLAG_TEXT_CLASS[tariffFlag.currentFlag],
                            TARIFF_FLAG_BORDER_CLASS[tariffFlag.currentFlag],
                        )}
                    >
                        <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: "currentColor" }}
                        />
                        Bandeira {TARIFF_FLAG_LABELS[tariffFlag.currentFlag]}
                    </Tag>
                    <span className="text-text/60 font-features-['tnum'_1] text-xs">
                        {formatTariffFlagNote(
                            tariffFlagPer100Kwh(tariffFlag, tariffFlag.currentFlag),
                        )}
                    </span>
                </div>
            )}
        </Blueprint>
    )
}

/* Cores das ilustrações SVG: fixas nos dois temas, como no protótipo. */
const BRAND_STOP = { stopColor: "var(--color-brand-blue)" }
const GRID_STROKE = { stroke: "color-mix(in srgb, var(--color-ink) 8%, transparent)" }

/** Mesmo path/gradiente de `LumiTrack Landing.dc.html` — mock ilustrativo de
 * consumo, não dado real (sem sessão/medidor nesta página). */
const LiveAreaChart = () => (
    <svg
        viewBox="0 0 480 150"
        className="block w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
    >
        <defs>
            <linearGradient id="landing-live-chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={BRAND_STOP} stopOpacity="0.28" />
                <stop offset="1" style={BRAND_STOP} stopOpacity="0" />
            </linearGradient>
        </defs>
        <g style={GRID_STROKE} strokeWidth={1}>
            <line x1="0" y1="37" x2="480" y2="37" />
            <line x1="0" y1="75" x2="480" y2="75" />
            <line x1="0" y1="113" x2="480" y2="113" />
        </g>
        <path
            d="M0,118 L20,110 40,96 60,104 80,84 100,70 120,80 140,60 160,42 180,56 200,36 220,30 240,48 260,40 280,26 300,34 320,20 340,32 360,16 380,28 400,22 420,44 440,34 460,52 480,44 L480,150 L0,150 Z"
            fill="url(#landing-live-chart-fill)"
        />
        <path
            d="M0,118 L20,110 40,96 60,104 80,84 100,70 120,80 140,60 160,42 180,56 200,36 220,30 240,48 260,40 280,26 300,34 320,20 340,32 360,16 380,28 400,22 420,44 440,34 460,52 480,44"
            fill="none"
            className="stroke-brand-blue"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeDasharray={1400}
            strokeDashoffset={1400}
            style={{ animation: "lt-dash 1.8s ease-out forwards" }}
        />
        <circle cx={480} cy={44} r={4} className="fill-status-highlight" />
    </svg>
)

const METRICS = [
    { value: "24/7", accent: "", label: "leitura contínua de cada unidade" },
    {
        value: "B1 a A1",
        accent: "text-status-warning",
        label: "todos os grupos tarifários cobertos",
    },
    { value: "1 min", accent: "", label: "para cadastrar uma unidade e ver dados" },
]

const LandingMetrics = () => (
    <section className="max-w-1200px mx-auto px-5 py-2 sm:px-8">
        <Blueprint className="grid grid-cols-2 p-0 lg:grid-cols-3">
            {METRICS.map((metric, i) => (
                <div
                    key={metric.label}
                    className={cn(
                        "p-6",
                        i === 0
                            ? "col-span-2 lg:col-span-1"
                            : "border-divider border-t lg:border-t-0 lg:border-l",
                    )}
                >
                    <div
                        className={`font-heading font-features-['tnum'_1] text-4xl leading-none font-semibold ${metric.accent}`}
                    >
                        {metric.value}
                    </div>
                    <div className="text-text/65 text-13 mt-2">{metric.label}</div>
                </div>
            ))}
        </Blueprint>
    </section>
)

const FEATURES = [
    {
        icon: Zap,
        title: "Consumo em tempo real",
        description:
            "Veja a potência em kW e o custo estimado de cada unidade na hora, com a projeção da fatura no fim do ciclo.",
        colorClass: "border-accent text-accent",
    },
    {
        icon: TrendingUp,
        title: "Histórico e tendências",
        description:
            "Compare dias, meses e anos e encontre picos, sazonalidade e desvios antes de a fatura chegar.",
        colorClass: "border-accent text-accent",
    },
    {
        icon: BarChart3,
        title: "Comparação entre unidades",
        description:
            "Coloque casa, loja e galpão lado a lado e descubra qual unidade puxa o custo e por quê.",
        colorClass: "border-accent text-accent",
    },
    {
        icon: Flag,
        title: "Bandeiras tarifárias",
        description:
            "O painel mostra a bandeira vigente (verde, amarela ou vermelha) e recalcula seu custo automaticamente.",
        colorClass: "border-status-highlight text-status-highlight",
    },
]

const LandingFeatures = () => (
    <section id="recursos" className="max-w-1200px mx-auto px-5 py-10 sm:px-8 md:py-14">
        <span className="font-heading text-accent-700 text-13 tracking-09em block font-semibold uppercase">
            01 · O que você acompanha
        </span>
        <hr className="border-divider my-3.5 border-t" />
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
                <Blueprint key={feature.title} className="p-22px">
                    <div
                        className={`mb-4 flex h-10 w-10 items-center justify-center border-[1.5px] ${feature.colorClass}`}
                    >
                        <feature.icon
                            className="h-18px w-18px"
                            strokeWidth={1.5}
                            aria-hidden="true"
                        />
                    </div>
                    <h3 className="font-heading text-19 uppercase">{feature.title}</h3>
                    <p className="text-text/76 mt-2.5 text-sm leading-normal">
                        {feature.description}
                    </p>
                </Blueprint>
            ))}
        </div>
    </section>
)

/**
 * As 3 bandeiras reaproveitam os tokens `status-success/warning/danger`
 * (mesmos já usados em TariffFlagListCard) tanto na faixa superior quanto
 * no texto — o handoff usa 2 tons próximos (ex.: #3f8f52 na faixa e #2f6f3f
 * no texto) que não existem na escala de tokens; usar o mesmo token nos
 * dois lugares evita introduzir cor hardcoded fora da escala (10-design-
 * system.md § Tokens).
 */
const FLAGS = [
    {
        name: "Verde",
        description:
            "As condições de geração estão favoráveis e a tarifa não tem acréscimo. É a hora mais barata de consumir.",
        value: "+ R$ 0,00",
        colorClass: "text-status-success",
        barClass: "bg-status-success",
    },
    {
        name: "Amarela",
        description:
            "A geração está mais cara e há um acréscimo moderado a cada 100 kWh. Vale acompanhar o consumo de perto.",
        value: "+ R$ 1,885",
        colorClass: "text-status-warning",
        barClass: "bg-status-warning",
    },
    {
        name: "Vermelha",
        description:
            "A geração está no limite e o acréscimo a cada 100 kWh é o maior. Deslocar o consumo faz diferença na conta.",
        value: "+ até R$ 7,877",
        colorClass: "text-status-danger",
        barClass: "bg-status-danger",
    },
]

const LandingFlags = () => (
    <section id="bandeiras" className="max-w-1200px mx-auto px-5 py-10 sm:px-8 md:py-14">
        <span className="font-heading text-accent-700 text-13 tracking-09em block font-semibold uppercase">
            02 · Bandeiras tarifárias
        </span>
        <hr className="border-divider mt-3.5 mb-3 border-t" />
        <p className="text-text/78 leading-1-55 max-w-[60ch] text-base">
            A cor da bandeira indica quanto custa gerar energia. O LumiTrack aplica o acréscimo ao
            seu consumo e mostra quanto ele pesa na conta.
        </p>
        <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {FLAGS.map((flag) => (
                <Blueprint key={flag.name} className="p-0">
                    <div className={`h-1.5 ${flag.barClass}`} />
                    <div className="p-22px">
                        <h4 className={`font-heading text-lg uppercase ${flag.colorClass}`}>
                            {flag.name}
                        </h4>
                        <p className="text-text/74 text-13-5 mt-2 leading-normal">
                            {flag.description}
                        </p>
                        <div
                            className={`font-heading text-22 mt-3.5 font-features-['tnum'_1] font-semibold ${flag.colorClass}`}
                        >
                            {flag.value}
                        </div>
                    </div>
                </Blueprint>
            ))}
        </div>
    </section>
)

const LandingReports = () => (
    <section
        id="relatorios"
        className="max-w-1200px mx-auto grid grid-cols-1 items-center gap-9 px-5 py-10 sm:px-8 md:py-14 lg:grid-cols-[7fr_5fr] lg:gap-18"
    >
        <div>
            <span className="font-heading text-accent-700 text-13 tracking-09em block font-semibold uppercase">
                03 · Relatórios e simulações
            </span>
            <hr className="border-divider mt-3.5 mb-5 border-t" />
            <h2 className="font-heading leading-1-05 text-[clamp(28px,3.4vw,40px)] uppercase">
                Simule antes
                <br />
                de decidir
            </h2>
            <p className="text-text/78 text-15-5 leading-1-55 mt-5">
                Troque de grupo tarifário no simulador e veja o resultado em reais. Compare as
                tarifas convencional, branca e horária e exporte o relatório para a diretoria ou
                para o contador.
            </p>
            <ul className="mt-22px flex list-none flex-col gap-3 p-0">
                <li className="text-14-5 flex gap-3 leading-[1.4]">
                    <span className="text-accent font-bold">→</span>Projeção da fatura por unidade e
                    consolidada
                </li>
                <li className="text-14-5 flex gap-3 leading-[1.4]">
                    <span className="text-accent font-bold">→</span>Comparativo entre grupos e
                    modalidades tarifárias
                </li>
                <li className="text-14-5 flex gap-3 leading-[1.4]">
                    <span className="text-accent font-bold">→</span>Exportação em PDF e CSV para
                    auditoria
                </li>
            </ul>
        </div>

        <Blueprint className="order-first p-0">
            <div className="border-divider py-18px flex items-center justify-between border-b px-5">
                <span className="font-heading text-text/70 text-xs font-semibold tracking-widest uppercase">
                    Relatório · Simulação de custo
                </span>
                <Tag variant="outline" className="font-semibold">
                    PDF · CSV
                </Tag>
            </div>
            <div className="p-5">
                <div className="mb-4 flex flex-wrap gap-2.5">
                    <Tag
                        variant="accent"
                        className="font-semibold"
                        style={{ background: "var(--color-accent)", color: "var(--color-bg)" }}
                    >
                        Convencional
                    </Tag>
                    <Tag variant="neutral">Branca</Tag>
                    <Tag variant="neutral">Ponta / Fora ponta</Tag>
                </div>
                <ReportsBarChart />
                <div className="mt-3.5 flex items-end gap-5 text-xs">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="bg-accent h-2.5 w-2.5" />
                        Tarifa atual
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="bg-status-highlight h-2.5 w-2.5" />
                        Cenário simulado
                    </span>
                </div>
            </div>
        </Blueprint>
    </section>
)

/** Mock ilustrativo de comparação de cenários tarifários — mesmo path de
 * `LumiTrack Landing.dc.html`, não dado real (sem simulação nesta página). */
const ReportsBarChart = () => (
    <svg viewBox="0 0 440 150" className="block w-full" aria-hidden="true">
        <g style={GRID_STROKE} strokeWidth={1}>
            <line x1="0" y1="40" x2="440" y2="40" />
            <line x1="0" y1="80" x2="440" y2="80" />
            <line x1="0" y1="120" x2="440" y2="120" />
        </g>
        <g>
            <rect x={20} y={55} width={34} height={75} className="fill-brand-blue" />
            <rect x={60} y={40} width={34} height={90} className="fill-status-highlight" />
            <rect x={130} y={70} width={34} height={60} className="fill-brand-blue" />
            <rect x={170} y={58} width={34} height={72} className="fill-status-highlight" />
            <rect x={240} y={48} width={34} height={82} className="fill-brand-blue" />
            <rect x={280} y={30} width={34} height={100} className="fill-status-highlight" />
            <rect x={350} y={82} width={34} height={48} className="fill-brand-blue" />
            <rect x={390} y={66} width={34} height={64} className="fill-status-highlight" />
        </g>
    </svg>
)

const AUDIENCE = [
    {
        tagLabel: "Pessoa física",
        tagClass: "tag-accent",
        title: "Sua casa sob controle",
        description:
            "Acompanhe no painel o consumo do dia e a projeção da conta e descubra quais hábitos pesam na fatura, sem precisar de planilha.",
    },
    {
        tagLabel: "Pessoa jurídica",
        tagClass: "bg-status-highlight/15 text-status-highlight",
        title: "Todas as unidades, um painel",
        description:
            "Consolide filiais, compare centros de custo e simule mudanças de tarifa em várias unidades. Os relatórios servem à gestão de energia e ao compliance.",
    },
]

const LandingAudience = () => (
    <section id="planos" className="max-w-1200px mx-auto px-5 py-10 sm:px-8 md:py-14">
        <span className="font-heading text-accent-700 text-13 tracking-09em block font-semibold uppercase">
            04 · Para quem é
        </span>
        <hr className="border-divider my-3.5 border-t" />
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {AUDIENCE.map((item) => (
                <Blueprint key={item.tagLabel} className="p-30px">
                    <Tag className={`font-semibold ${item.tagClass}`}>{item.tagLabel}</Tag>
                    <h3 className="font-heading mt-4 text-2xl uppercase">{item.title}</h3>
                    <p className="text-text/78 text-14-5 leading-1-55 mt-3">{item.description}</p>
                </Blueprint>
            ))}
        </div>
    </section>
)

const LandingClose = () => (
    <section className="max-w-1200px mx-auto px-5 py-12 sm:px-8 md:py-18">
        <Blueprint className="bg-accent-900 relative isolate p-8 text-white sm:p-14">
            <div
                aria-hidden="true"
                data-testid="landing-close-decoration"
                className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            >
                <img
                    src="/lumitrack-logo.svg"
                    alt=""
                    className="absolute -top-24 -right-22 aspect-8/9 h-auto w-2/5 max-w-120 min-w-75 opacity-20"
                />
            </div>
            <h2 className="font-heading max-w-[20ch] text-[clamp(28px,3.6vw,44px)] leading-[1.03] uppercase">
                Comece a monitorar suas unidades hoje.
            </h2>
            <p className="text-15-5 mt-18px leading-1-55 max-w-[52ch] text-white/78">
                Crie sua conta em minutos, cadastre suas unidades e acompanhe o consumo em tempo
                real, com histórico, comparação e bandeiras tarifárias.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
                {/* --color-status-highlight não tem variante escura (industry.css
                    § "Cores semânticas") — o texto precisa ficar sempre escuro
                    sobre esse fundo, então não pode usar o token --color-text
                    (que inverte para claro no tema escuro). --color-ink é o valor
                    fixo que o próprio handoff usa para este botão específico. */}
                <Button
                    asChild
                    size="lg"
                    className="bg-status-highlight border-status-highlight text-ink"
                >
                    <Link to="/registro">Criar conta</Link>
                </Button>
                <Button
                    asChild
                    variant="secondary"
                    size="lg"
                    className="border-white/40 bg-transparent text-white"
                >
                    <a href="#recursos">Ver como funciona</a>
                </Button>
            </div>
        </Blueprint>
    </section>
)

interface FooterLink {
    href: string
    label: string
    /** Páginas legais sempre abrem em aba nova — o
     * comportamento não pode depender de onde o link foi clicado (hoje só o
     * Registro abria assim). */
    newTab?: boolean
}

interface FooterColumn {
    title: string
    links: FooterLink[]
}

const FOOTER_COLUMNS: FooterColumn[] = [
    {
        title: "Produto",
        links: [
            { href: "#recursos", label: "Recursos" },
            { href: "#bandeiras", label: "Bandeiras" },
            { href: "#relatorios", label: "Relatórios" },
            { href: "#planos", label: "Para quem é" },
        ],
    },
    {
        title: "Conta",
        links: [
            { href: "/login", label: "Entrar" },
            { href: "/registro", label: "Criar conta" },
            { href: "/esqueci-senha", label: "Recuperar senha" },
        ],
    },
    {
        title: "Legal",
        links: [
            { href: "/termos", label: "Termos de Uso", newTab: true },
            // LGPD não tem rota própria — a página de Privacidade cobre o
            // conteúdo (mesmo mapeamento do bundle p/ pages/legal/, ver
            // 10-design-system.md § Bundle vigente).
            { href: "/privacidade", label: "Política de Privacidade", newTab: true },
            { href: "/privacidade", label: "LGPD", newTab: true },
        ],
    },
]

const LandingFooter = () => (
    <footer className="border-divider border-t">
        <div className="max-w-1200px mx-auto grid grid-cols-1 gap-8 px-5 py-11 sm:grid-cols-2 sm:px-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <div>
                <span className="font-heading inline-flex items-center gap-2.5 text-lg font-semibold">
                    <img src="/lumitrack-logo.svg" alt="" className="block h-[27px] w-6" />
                    <span className="whitespace-nowrap">
                        Lumi
                        <span className="from-brand-blue via-brand-gradient-mid to-brand-gradient-end bg-linear-to-r bg-clip-text text-transparent">
                            Track
                        </span>
                    </span>
                </span>
                <p className="text-text/62 text-13 leading-1-55 mt-3.5 max-w-[34ch]">
                    Monitoramento de energia elétrica para pessoas físicas e jurídicas do Brasil.
                </p>
                {/* Canal de comunicação com o titular (LGPD Art. 18) —
                    precisa estar visível pra quem ainda não tem conta,
                    não só dentro do app autenticado. */}
                <a
                    href={`mailto:${PRIVACY_CONTACT_EMAIL}`}
                    className="text-text/55 hover:text-accent text-12-5 mt-3.5 inline-flex items-center gap-1.5"
                >
                    <Mail className="h-15px w-15px" strokeWidth={1.5} aria-hidden="true" />
                    {PRIVACY_CONTACT_EMAIL}
                </a>
            </div>
            {FOOTER_COLUMNS.map((column) => (
                <div key={column.title}>
                    <div className="font-heading text-text/55 text-11 tracking-09em mb-3.5 font-semibold uppercase">
                        {column.title}
                    </div>
                    <div className="text-13-5 flex flex-col gap-2.5">
                        {column.links.map((link) =>
                            link.href.startsWith("#") ? (
                                <a
                                    key={link.label}
                                    href={link.href}
                                    className="text-accent hover:text-accent-700"
                                >
                                    {link.label}
                                </a>
                            ) : (
                                <Link
                                    key={link.label}
                                    to={link.href}
                                    {...(link.newTab
                                        ? { target: "_blank", rel: "noopener noreferrer" }
                                        : {})}
                                    className="text-accent hover:text-accent-700"
                                >
                                    {link.label}
                                </Link>
                            ),
                        )}
                    </div>
                </div>
            ))}
        </div>
        <div className="border-divider border-t">
            <div
                data-testid="landing-footer-credit"
                className="text-text/55 max-w-1200px mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-4.5 text-xs sm:px-8"
            >
                <span>© 2026 LumiTrack · Todos os direitos reservados · Feito no Brasil</span>
                <span className="text-center whitespace-nowrap">
                    Logo desenhada por{" "}
                    <a
                        href="https://www.magnific.com"
                        target="_blank"
                        rel="noopener"
                        className="text-accent hover:text-accent-700"
                    >
                        Magnific
                    </a>
                </span>
                {/* Sem equivalente no handoff (LumiTrack Landing.dc.html não
                    tem logo do GitHub) — acréscimo pedido pelo usuário.
                    Posição e tamanho (16px) seguem o mesmo padrão de
                    BrandPanel.tsx (Login/Registro). Ícone sem texto:
                    aria-label dá o nome acessível. */}
                <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Ver o repositório do LumiTrack no GitHub (abre em nova aba)"
                    className="text-text/55 hover:text-accent justify-self-end"
                >
                    <GitHubIcon className="h-4 w-4" />
                </a>
            </div>
        </div>
    </footer>
)
