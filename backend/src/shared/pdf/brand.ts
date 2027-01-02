// Identidade visual do LumiTrack para documentos gerados no backend
// (exportação de dados em PDF). Cor extraída de frontend/public/favicon.svg
// (stroke="#fcac00") — não há fonte de marca customizada no frontend (usa a
// stack padrão do sistema), então o PDF usa as fontes embutidas do PDFKit.

export const BRAND = {
    appName: "LumiTrack",
    primaryColor: "#fcac00",
    textColor: "#0f172a", // slate-900
    mutedColor: "#64748b", // slate-500
} as const

// Path `d` do ícone lucide-zap em frontend/public/favicon.svg, viewBox
// original "0 0 24 24". Desenhado via doc.path(...).fill(...) no PDFKit —
// evita depender de uma lib de parsing de SVG só para reproduzir o logo.
export const ZAP_ICON_PATH =
    "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"

export const ZAP_ICON_VIEWBOX_SIZE = 24

/** Cores dos relatórios, da cópia de design. */
export const REPORT_COLORS = {
    ink: "#1d2d3d",
    text: "#1d1f20",
    muted: "#424244",
    faint: "#5d5d60",
    rule: "#d4d4d7",
    accent: "#416180",
    accentRule: "#5980a6",
    lime: "#d4e277",
    coverLine: "#7e9cb8",
    coverLabel: "#b5d9fd",
    coverPeriod: "#d6ebff",
    white: "#ffffff",
    grid: "#e0e0e3",
    cardBorder: "#9ebbd8",
    bar: "#3f79b3",
    barSoft: "#8fb0d6",
    other: "#8a8a8d",
    track: "#e7edf4",
    warning: "#c2700a",
    warningText: "#8a4b00",
    warningFill: "#fdf5ea",
    adequate: "#e7f0e6",
} as const
