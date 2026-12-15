/**
 * Étapes de la visite guidée (maquettes V3 « Visite » et « VisiteBureau »).
 * `target` correspond à un attribut data-tour="…" posé dans l'interface.
 * « {prenom} » est remplacé par le prénom de l'utilisateur.
 */
export type TourStep = {
  id: string
  target?: string
  title: string
  body: string
  /** Rayon de la découpe autour de la cible */
  radius?: number
}

/** Téléphone et tablette : 7 étapes. */
export const TOUR_MOBILE: TourStep[] = [
  {
    id: "bienvenue",
    title: "Bienvenue, {prenom}",
    body: "Sentinelle237 surveille pour toi la presse de ta zone. Faisons le tour en 7 étapes, moins d’une minute.",
  },
  {
    id: "sources",
    target: "sources-suivies",
    radius: 22,
    title: "Tes sources",
    body: "Les sources que tu suis, en un coup d’œil. « Découvrir » te propose de nouvelles sources pour ta zone.",
  },
  {
    id: "onglets",
    target: "onglets-fil",
    radius: 14,
    title: "Quatre façons de lire",
    body: "« Pour toi » est classé selon tes goûts, « Ma zone » suit ta ville et ta région, « Suivis » est chronologique et « Tendances » montre ce qui fait réagir.",
  },
  {
    id: "carte",
    target: "carte-une",
    radius: 28,
    title: "Pourquoi cet article ?",
    body: "Dans la liste, le badge « Pour toi » explique pourquoi un article t’est proposé. Le marque-page le met de côté pour plus tard.",
  },
  {
    id: "defilement",
    target: "tab-defilement",
    radius: 16,
    title: "Le mode défilement",
    body: "Les articles en plein écran, un par un. J’aime, Pertinent ou Pas intéressé : ton fil apprend à chaque réaction.",
  },
  {
    id: "cauri",
    target: "tab-cauri",
    radius: 16,
    title: "Cauri IA",
    body: "Tes revues de presse et bientôt tes notes de synthèse, de veille, d’alerte et de profil, rédigées selon tes modèles.",
  },
  {
    id: "ajout",
    target: "add-flux",
    radius: 999,
    title: "Ajoute tes sources",
    body: "Le bouton + ouvre le catalogue et accepte n’importe quel flux RSS. Tu peux relancer cette visite depuis Profil › Aide.",
  },
]

/** Ordinateur : 6 étapes. */
export const TOUR_BUREAU: TourStep[] = [
  {
    id: "bienvenue",
    title: "Bienvenue, {prenom}",
    body: "Sentinelle237 surveille pour toi la presse de ta zone. Voici l’essentiel en 6 étapes.",
  },
  {
    id: "navigation",
    target: "nav-principale",
    radius: 16,
    title: "Ta navigation",
    body: "Accueil, mode défilement, articles mis de côté et annotés : tout part de cette colonne. Tes sources sont listées en dessous.",
  },
  {
    id: "onglets",
    target: "onglets-fil",
    radius: 12,
    title: "Quatre façons de lire",
    body: "« Pour toi » est classé selon tes goûts, « Ma zone » suit ta ville et ta région, « Suivis » est chronologique et « Tendances » montre ce qui fait réagir.",
  },
  {
    id: "une",
    target: "une-bureau",
    radius: 26,
    title: "Pourquoi cet article ?",
    body: "Dans la liste, chaque article du fil « Pour toi » porte un badge qui explique sa présence. Tes réactions affinent le classement.",
  },
  {
    id: "cauri",
    target: "nav-cauri",
    radius: 12,
    title: "Cauri IA",
    body: "Tes revues de presse et bientôt tes notes de synthèse, de veille, d’alerte et de profil, selon les modèles chargés dans tes préférences.",
  },
  {
    id: "selection",
    target: "colonne-droite",
    radius: 16,
    title: "Ta sélection",
    body: "Des articles choisis pour toi, les sujets de la semaine et des sources à suivre. Tu peux relancer cette visite depuis Aide.",
  },
]
