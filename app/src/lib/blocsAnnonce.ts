import type { BlocAnnonce } from "@/lib/api/admin"

export const lienValide = (l: string) => /^(\/|https:\/\/)/.test(l.trim())

/** Le bloc est-il prêt à partir ? */
export function blocValide(b: BlocAnnonce) {
  if (b.type === "texte") return b.texte.trim().length > 0
  if (b.type === "image") return !!b.url && (!b.lien || lienValide(b.lien))
  if (b.type === "bouton") return b.texte.trim().length > 0 && lienValide(b.lien)
  return true
}
