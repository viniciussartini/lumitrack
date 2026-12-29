import { useState } from "react"

export type Theme = "claro" | "escuro" | "sistema"

const STORAGE_KEY = "lumitrack-simulador-tema"
const NEXT: Record<Theme, Theme> = { claro: "escuro", escuro: "sistema", sistema: "claro" }

function storedTheme(): Theme {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === "claro" || stored === "escuro" ? stored : "sistema"
}

/**
 * @returns O tema escolhido, que segue o sistema até haver escolha, e a função
 * que passa ao próximo e o guarda.
 */
export function useTheme(): { theme: Theme; nextTheme: () => void } {
    const [theme, setTheme] = useState(storedTheme)

    function nextTheme(): void {
        const next = NEXT[theme]
        localStorage.setItem(STORAGE_KEY, next)
        setTheme(next)
    }

    return { theme, nextTheme }
}
