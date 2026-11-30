import { useSyncExternalStore } from "react"

/**
 * Mode jour / nuit de toute l'application (app et admin).
 * - « system » : suit le réglage de l'appareil (par défaut) ;
 * - « light » / « dark » : choix mémorisé de l'utilisateur.
 * Le mode nuit pose la classe `v2-dark` sur <html> : les tokens de couleur basculent (index.css).
 */
export type ThemePreference = "system" | "light" | "dark"
export type ResolvedTheme = "light" | "dark"

const STORAGE_KEY = "s237-theme"
const THEME_COLORS: Record<ResolvedTheme, string> = { light: "#f2f2f5", dark: "#0e0e10" }

const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null
const listeners = new Set<() => void>()

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === "light" || v === "dark" || v === "system") return v
  } catch {
    // stockage indisponible : on suit l'appareil
  }
  return "system"
}

let preference: ThemePreference = readPreference()

function resolve(pref: ThemePreference): ResolvedTheme {
  if (pref === "system") return media?.matches ? "dark" : "light"
  return pref
}

function apply(animate: boolean) {
  const root = document.documentElement
  const resolved = resolve(preference)
  if (animate) {
    root.classList.add("v2-theme-anim")
    window.setTimeout(() => root.classList.remove("v2-theme-anim"), 350)
  }
  root.classList.toggle("v2-dark", resolved === "dark")
  root.style.colorScheme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[resolved])
}

function emit() {
  listeners.forEach((l) => l())
}

/** À appeler une fois avant le premier rendu (évite un flash de la mauvaise couleur). */
export function initTheme() {
  apply(false)
  media?.addEventListener("change", () => {
    if (preference === "system") {
      apply(true)
      emit()
    }
  })
}

export function setThemePreference(next: ThemePreference) {
  preference = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // non bloquant
  }
  apply(true)
  emit()
}

/** Bascule rapide jour ↔ nuit (le choix devient explicite). */
export function toggleTheme() {
  setThemePreference(resolve(preference) === "dark" ? "light" : "dark")
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme() {
  const pref = useSyncExternalStore(subscribe, () => preference)
  const resolved = useSyncExternalStore(subscribe, () => resolve(preference))
  return { preference: pref, resolved, setPreference: setThemePreference, toggle: toggleTheme }
}
