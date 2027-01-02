import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * As escalas próprias do Industry precisam ser declaradas para uma classe
 * sobrescrever a outra: sem isso as duas ficam e quem decide é a ordem do CSS.
 *
 * A escala de fonte do Industry (`styles/industry.css`, `--text-10` a
 * `--text-44`) usa sufixos puramente numéricos: `text-19`, `text-12-5`.
 * Sem esta extensão, o tailwind-merge não reconhece esses sufixos como
 * tamanho de fonte — sua heurística padrão trata qualquer sufixo de
 * `text-` que não bate com o tamanho/cor conhecidos do Tailwind como um
 * possível nome de cor customizado, e descarta a classe de cor anterior
 * por achar que as duas definem a mesma propriedade (`cn("text-white",
 * "text-19")` virava só `"text-19"`, cor perdida).
 *
 * O conflito padrão de tamanho de fonte com entrelinha fica desligado: no
 * Tailwind v4 a classe `leading-*` vale em qualquer ordem, e descartá-la por vir
 * antes do `text-*`, que é como o Prettier ordena, perderia a entrelinha.
 */
const twMerge = extendTailwindMerge({
    override: { conflictingClassGroups: { "font-size": [] } },
    extend: {
        theme: {
            text: [(value: string) => /^\d+(-\d+)?$/.test(value)],
            spacing: [(value: string) => /^(\d+px|fluid-\d+px)$/.test(value)],
            tracking: [(value: string) => /^\d+em$/.test(value)],
            leading: [(value: string) => /^\d-\d+$/.test(value)],
        },
    },
})

export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs))
