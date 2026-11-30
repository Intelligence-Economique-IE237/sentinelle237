import { createContext } from "react"
import { cn } from "@/lib/utils"

/** La coque de l'app affiche-t-elle déjà le titre de la page ? (lu par MHero) */
export const PageChromeContext = createContext<{ titleInShell: boolean }>({ titleInShell: false })

/**
 * Boutons V2.
 * - dark : action principale (noir dans l'app et la connexion, bleu dans l'admin sombre)
 * - light : pastille neutre (fond gris clair)
 * - white : pastille blanche bordée
 * - outline : bord fin, fond transparent
 * - lime : état actif doux (menthe dans l'app)
 */
export type ButtonVariant = "dark" | "ink" | "light" | "white" | "outline" | "lime" | "danger" | "ghost"
export type ButtonSize = "md" | "sm" | "icon" | "icon-sm"

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  dark: "bg-m-shiraz text-white hover:opacity-90",
  ink: "bg-m-ink text-m-bg hover:opacity-90",
  light: "bg-m-surface-3 text-m-ink hover:bg-m-surface-4",
  white: "bg-m-surface text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)] hover:bg-m-surface-2",
  outline: "bg-transparent text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-ring)] hover:bg-m-surface-2",
  lime: "bg-m-lime text-m-ink hover:brightness-95",
  danger: "bg-m-peach text-m-orange-text hover:brightness-95",
  ghost: "bg-transparent text-m-soft hover:bg-m-surface-3 hover:text-m-ink",
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  md: "h-11 px-5 text-sm gap-2",
  sm: "h-9 px-4 text-[13px] gap-1.5",
  icon: "size-11",
  "icon-sm": "size-9",
}

export function mButtonClasses(variant: ButtonVariant = "dark", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-[background-color,opacity,filter,color] outline-none select-none focus-visible:ring-2 focus-visible:ring-m-ink/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  )
}

export function initials(name?: string | null) {
  if (!name) return "?"
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase()
}

const AVATAR_COLORS = ["#0b3d2e", "#b3261e", "#1f4fa8", "#7a3fb0", "#b8620a", "#22313f", "#0f6e6e"]

/** Couleur stable dérivée d'un nom (pastilles des sources). */
export function colorFor(name?: string | null) {
  const s = name ?? ""
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

