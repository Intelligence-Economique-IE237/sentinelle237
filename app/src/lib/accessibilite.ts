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
  /** Nom de la voix choisie (synthèse vocale du système), vide = voix française par défaut */
  voixNom: string
  /** Débit de lecture, 0,5 à 2 */
  debit: number
  /** Ton (hauteur) de la voix, 0,5 à 2 */
  ton: number
}

const CLE = "s237-a11y"
const DEFAUT: ReglagesA11y = { taille: 4, gras: false, contraste: false, calme: false, avanceAuto: false, voix: false, voixNom: "", debit: 1, ton: 1 }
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

/** Voix disponibles, les françaises d'abord. */
export function listeVoix(): SpeechSynthesisVoice[] {
  if (!voixDisponible()) return []
  return [...window.speechSynthesis.getVoices()].sort(
    (a, b) =>
      Number(b.lang.toLowerCase().startsWith("fr")) - Number(a.lang.toLowerCase().startsWith("fr")) ||
      a.name.localeCompare(b.name, "fr")
  )
}

/** Recharge la liste quand le navigateur l'a chargée (Chrome la charge après coup). */
export function useListeVoix(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(
    (f) => {
      if (!voixDisponible()) return () => {}
      window.speechSynthesis.addEventListener("voiceschanged", f)
      return () => window.speechSynthesis.removeEventListener("voiceschanged", f)
    },
    () => (voixDisponible() ? cacheVoix() : VIDE)
  )
}
const VIDE: SpeechSynthesisVoice[] = []
let dernierCache: { n: number; liste: SpeechSynthesisVoice[] } = { n: -1, liste: VIDE }
function cacheVoix() {
  const n = window.speechSynthesis.getVoices().length
  if (n !== dernierCache.n) dernierCache = { n, liste: listeVoix() }
  return dernierCache.liste
}

export function lireAVoixHaute(texte: string, onFin?: () => void) {
  if (!voixDisponible()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texte)
  const voix = listeVoix()
  const choisie = (courant.voixNom && voix.find((v) => v.name === courant.voixNom)) || voix.find((v) => v.lang.toLowerCase().startsWith("fr"))
  if (choisie) u.voice = choisie
  u.lang = choisie?.lang ?? "fr-FR"
  u.rate = Math.min(2, Math.max(0.5, courant.debit))
  u.pitch = Math.min(2, Math.max(0.5, courant.ton))
  u.onend = () => onFin?.()
  u.onerror = () => onFin?.()
  window.speechSynthesis.speak(u)
}

export function arreterVoix() {
  if (voixDisponible()) window.speechSynthesis.cancel()
}
