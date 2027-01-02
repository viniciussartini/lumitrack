import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const fontFile = (file: string): string => require.resolve(`@expo-google-fonts/${file}`)

/** Nomes com que as fontes são registradas no documento. */
export const FONTS = {
    regular: "Barlow",
    bold: "Barlow-Bold",
    title: "BarlowCondensed-SemiBold",
} as const

const FILES: Record<(typeof FONTS)[keyof typeof FONTS], string> = {
    [FONTS.regular]: fontFile("barlow/400Regular/Barlow_400Regular.ttf"),
    [FONTS.bold]: fontFile("barlow/700Bold/Barlow_700Bold.ttf"),
    [FONTS.title]: fontFile("barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf"),
}

/**
 * Embute no documento as fontes do design.
 *
 * @param doc - Documento em montagem.
 */
export function registerReportFonts(doc: PDFKit.PDFDocument): void {
    for (const [name, file] of Object.entries(FILES)) doc.registerFont(name, file)
}
