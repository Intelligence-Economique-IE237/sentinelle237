import { ApiError } from "@/lib/api/client"

/** Message lisible d'une erreur d'API (retire le préfixe « champ : » des erreurs de validation). */
export function messageErreur(err: unknown, defaut = "Impossible de contacter le serveur. Vérifie ta connexion."): string {
  if (!(err instanceof ApiError)) return defaut
  const m = err.message.replace(/^[\w.]+ : /, "")
  return m.charAt(0).toUpperCase() + m.slice(1)
}

export const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const REGLES_MDP: { texte: string; test: (p: string) => boolean }[] = [
  { texte: "8 caractères minimum", test: (p) => p.length >= 8 },
  { texte: "Une majuscule et une minuscule", test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { texte: "Un chiffre", test: (p) => /[0-9]/.test(p) },
]
