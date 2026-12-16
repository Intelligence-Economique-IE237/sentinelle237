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

/** Téléphone et tablette : 8 étapes. */
export const TOUR_MOBILE: TourStep[] = [
  {
    id: "bienvenue",
    title: "Bienvenue, {prenom}",
    body: "Sentinelle237 surveille pour toi la presse et les textes officiels de ta zone. Faisons le tour en 8 étapes, à peine une minute.",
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
    title: "Ce que disent les badges",
    body: "« Pour toi » explique pourquoi l’article t’est proposé. « Officiel » signale un texte de la BEAC, de la COBAC ou d’un ministère, et « PDF » ouvre le document original.",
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
    body: "Revues de presse et notes de synthèse, de veille et d’alerte, par catégories, dans ton modèle. Chaque document se télécharge en Word et en PDF, dans la typographie de ton choix.",
  },
  {
    id: "ajout",
    target: "add-flux",
    radius: 999,
    title: "Ajoute tes sources",
    body: "Le bouton + ouvre le catalogue. Il accepte aussi un flux RSS ou la page de communiqués d’un site qui n’en a pas.",
  },
  {
    id: "aide",
    target: "tab-profil",
    radius: 16,
    title: "Aide et support",
    body: "Dans Profil › Aide et support : les questions fréquentes, une conversation avec l’équipe et cette visite à relancer quand tu veux.",
  },
]

/** Ordinateur : 7 étapes. */
export const TOUR_BUREAU: TourStep[] = [
  {
    id: "bienvenue",
    title: "Bienvenue, {prenom}",
    body: "Sentinelle237 surveille pour toi la presse et les textes officiels de ta zone. Voici l’essentiel en 7 étapes.",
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
    title: "Ce que disent les badges",
    body: "« Pour toi » explique pourquoi un article t’est proposé. « Officiel » signale un texte d’une autorité, et « PDF » ouvre le document original.",
  },
  {
    id: "cauri",
    target: "nav-cauri",
    radius: 12,
    title: "Cauri IA",
    body: "Revues de presse et notes de synthèse, de veille et d’alerte, par catégories, dans ton modèle. Chaque document se télécharge en Word et en PDF, dans la typographie de ton choix.",
  },
  {
    id: "aide",
    target: "nav-aide",
    radius: 12,
    title: "Aide et support",
    body: "Les questions fréquentes et une conversation avec l’équipe : tu reçois une notification à chaque réponse.",
  },
  {
    id: "selection",
    target: "colonne-droite",
    radius: 16,
    title: "Ta sélection",
    body: "Des articles choisis pour toi, les sujets de la semaine et des sources à suivre. Tu peux relancer cette visite depuis Aide et support.",
  },
]
