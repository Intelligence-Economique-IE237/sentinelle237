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

// V3 : indigo pour l'action principale, contour fin ou fond doux pour le reste
const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  dark: "bg-pri text-surpri hover:bg-pri75",
  ink: "bg-pri text-surpri hover:bg-pri75",
  light: "bg-pri12 text-pri hover:bg-pri25",
  white: "bg-fond text-encre border-[1.5px] border-ligne hover:bg-champ",
  outline: "bg-transparent text-encre border-[1.5px] border-ligne hover:bg-champ",
  lime: "bg-pri12 text-pri hover:bg-pri25",
  danger: "bg-err12 text-err hover:brightness-95",
  ghost: "bg-transparent text-pri hover:bg-pri12",
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  md: "h-11 px-5 ty-sub font-semibold gap-2",
  sm: "h-9 px-4 ty-foot font-semibold gap-1.5",
  icon: "size-11",
  "icon-sm": "size-9",
}

export function mButtonClasses(variant: ButtonVariant = "dark", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-[background-color,opacity,filter,color] outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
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

const AVATAR_COLORS = ["#4b4ba4", "#2c6a70", "#9a5a1c", "#3a3a8c", "#15151c"]

/** Couleur stable dérivée d'un nom (pastilles des sources). */
export function colorFor(name?: string | null) {
  const s = name ?? ""
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

