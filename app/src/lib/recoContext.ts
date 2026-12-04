/**
 * Provenance des articles affichés (« Pour toi » recommandé ou fil chronologique).
 * Jointe à chaque signal pour comparer, dans l'admin, l'engagement des deux classements.
 */
export type Classement = "reco" | "reco_decouverte" | "chrono"

let active = false
const byArticle = new Map<string, Classement>()

/** Appelé par le fil : `isActive` vaut vrai quand l'onglet « Pour toi » (ou son défilement) est affiché. */
export function setRecoContext(isActive: boolean, articles: { id_article: string; reco?: { decouverte: boolean } | null }[] = []) {
  active = isActive
  byArticle.clear()
  if (!isActive) return
  for (const a of articles) {
    if (a.reco) byArticle.set(a.id_article, a.reco.decouverte ? "reco_decouverte" : "reco")
  }
}

export function classementFor(articleId: string): Classement {
  return (active && byArticle.get(articleId)) || "chrono"
}
