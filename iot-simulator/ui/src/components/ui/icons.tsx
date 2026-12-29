const PATHS = {
    plus: "M12 5v14M5 12h14",
    close: "M18 6 6 18M6 6l12 12",
    down: "M6 9l6 6 6-6",
    warning: "M12 3 2 21h20zM12 10v5M12 18h.01",
    bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
    idle: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
    offline: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
    moon: "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",
    system: "M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M8 21h8M12 17v4",
    eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
    eyeOff: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 4l16 16",
} as const

export type IconName = keyof typeof PATHS

interface IconProps {
    name: IconName
    size?: number
    filled?: boolean
    className?: string
}

/** Ícone decorativo: o texto ao lado ou o rótulo do botão é que o descreve. */
export function Icon({ name, size = 18, filled = false, className }: IconProps) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d={PATHS[name]} />
        </svg>
    )
}
