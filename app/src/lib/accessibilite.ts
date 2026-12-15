import { useSyncExternalStore } from "react"

/**
 * Réglages d'accessibilité, propres à cet appareil (localStorage) et appliqués à toute l'app :
 * - taille du texte (échelle des styles ty-*), texte en gras, contraste renforcé ;
 * - animations réduites, avance automatique du mode défilement ;
 * - lecture à voix haute (synthèse vocale du navigateur).
 */
export type ReglagesA11y = {
  taille: number // 1 à 7, 4 = taille normale
  gras: boolean
  contraste: boolean
  calme: boolean
  avanceAuto: boolean
  voix: boolean
}

const CLE = "s237-a11y"
const DEFAUT: ReglagesA11y = { taille: 4, gras: false, contraste: false, calme: false, avanceAuto: false, voix: false }
export const ECHELLES = [0.85, 0.92, 0.96, 1, 1.1, 1.2, 1.35]

const abonnes = new Set<() => void>()

function lire(): ReglagesA11y {
  try {
    const brut = localStorage.getItem(CLE)
    if (brut) return { ...DEFAUT, ...(JSON.parse(brut) as Partial<ReglagesA11y>) }
  } catch {
    // stockage indisponible : réglages par défaut
  }
  return DEFAUT
}

let courant = lire()

function appliquer() {
  const root = document.documentElement
  const t = Math.min(7, Math.max(1, Math.round(courant.taille)))
  root.style.setProperty("--ts", String(ECHELLES[t - 1]))
  root.classList.toggle("a11y-gras", courant.gras)
  root.classList.toggle("a11y-contraste", courant.contraste)
  root.classList.toggle("a11y-calme", courant.calme)
}

/** À appeler une fois avant le premier rendu. */
export function initAccessibilite() {
  appliquer()
}

export function majAccessibilite(patch: Partial<ReglagesA11y>) {
  courant = { ...courant, ...patch }
  try {
    localStorage.setItem(CLE, JSON.stringify(courant))
  } catch {
    // tant pis : le réglage vaut pour cette session
  }
  appliquer()
  abonnes.forEach((f) => f())
}

export function useAccessibilite(): ReglagesA11y {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => courant
  )
}

/** Animations à éviter : réglage de l'app ou de l'appareil. */
export function animationsReduites() {
  return courant.calme || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

/* ---------------- Lecture à voix haute ---------------- */

export function voixDisponible() {
  return typeof window !== "undefined" && "speechSynthesis" in window
}

export function lireAVoixHaute(texte: string, onFin?: () => void) {
  if (!voixDisponible()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texte)
  u.lang = "fr-FR"
  const fr = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith("fr"))
  if (fr) u.voice = fr
  u.onend = () => onFin?.()
  u.onerror = () => onFin?.()
  window.speechSynthesis.speak(u)
}

export function arreterVoix() {
  if (voixDisponible()) window.speechSynthesis.cancel()
}
