// --- Auth ---
export interface User {
  id_user: string
  pseudo: string
  mail: string
  verified: boolean
  role: string
  offre: string
  pays?: string
  region?: string | null
  ville?: string
  /** Photo de profil : WebP 384 px en data URL (null sans photo) */
  avatar?: string | null
  fonction?: string | null
  organisation?: string | null
  /** Typographie des revues et notes */
  police_titres?: string | null
  police_texte?: string | null
  totp_enabled: boolean
  /** Parcours d'accueil terminé (null = à faire) */
  onboarding_termine_at?: string | null
  /** Visite guidée terminée ou ignorée (null = à proposer) */
  tutoriel_termine_at?: string | null
}

export interface RegisterPayload {
  pseudo: string
  mail: string
  password: string
  pays: string
  ville: string
}

export interface RegisterResponse {
  message: string
  user: User
}

export interface MessageResponse {
  message: string
}

export interface Pagination {
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: Pagination
}

// --- Flux ---
export type FluxType = "rss" | "web" | "x" | "youtube" | "telegram"

export interface Categorie {
  code: string
  nom: string
}

export interface Flux {
  id_flux: string
  nom: string
  /** Source officielle (Journal officiel, régulateur, ministère…) */
  officiel?: boolean
  organisme?: string | null
  lien_rss: string
  url_site: string
  type: FluxType
  categorie_id: string | null
  zone: string | null
  /** Couverture géographique (suggestions selon la zone de l'utilisateur) */
  pays?: string | null
  region?: string | null
  ville?: string | null
  logo: string | null
  is_suggestion: boolean
  last_crawled_at: string | null
  createdAt: string
  updatedAt: string
  created_by: string
  isEpingle: boolean
}

export interface AddFluxPayload {
  identifiant: string
  type?: FluxType
  nom?: string
  categorie?: string // code de catégorie, optionnel
}

export interface AddFluxResponse {
  flux: Flux
  articles: unknown[]
  total: number
  alreadyExisted: boolean
}

export interface FluxSuggestion extends Flux {
  isSubscribed: boolean
}

// --- Alertes ---
export type Frequence = "immediat" | "quotidien" | "hebdomadaire"
export type Langue =
  | "toutes"
  | "fr"
  | "en"
  | "es"
  | "zh"
  | "hi"
  | "ar"
  | "pt"
  | "ru"
  | "ja"
  | "de"
export type NombreResultats = "meilleurs" | "tous"

export interface Alerte {
  id_alerte: string
  mot_cle: string
  frequence: Frequence
  langue: Langue
  pays: string | null
  nombre_resultats: NombreResultats
  envoye_a: string
}

export interface CreateAlertePayload {
  mot_cle: string
  frequence?: Frequence
  langue?: Langue
  pays?: string
  nombre_resultats?: NombreResultats
}

export type UpdateAlertePayload = Partial<CreateAlertePayload>

export interface AlerteResultat {
  id_resultat: string
  titre: string
  description: string
  lien: string
  source: "flux" | "web"
  lu: boolean
  date_publication: string
}

// --- Dossiers (OSINT) ---
export interface DossierAlerteLink {
  id_dossier_alerte: string
  dossier_id: string
  alerte_id: string
  createdAt: string
}

export interface DossierFluxLink {
  id_dossier_flux: string
  dossier_id: string
  flux_id: string
  createdAt: string
}

export interface Dossier {
  id_dossier: string
  nom: string
  description: string | null
  alertes?: DossierAlerteLink[]
  flux?: DossierFluxLink[]
}

export interface CreateDossierPayload {
  nom: string
  description?: string
}

export type UpdateDossierPayload = Partial<CreateDossierPayload>

export interface TimelineEntry {
  type: "alerte" | "flux"
  id: string
  titre: string
  lien: string
  description: string
  image: string | null
  date: string
  sourceLabel: string
  signalFort: boolean
}

export interface TimelineResponse {
  timeline: TimelineEntry[]
  pagination: { total: number; page: number; limit: number; totalPages: number }
}

export type ReactionArticle = "aime" | "pertinent" | "pas_interesse"

export interface FluxArticle {
  id_article: string
  titre: string
  lien: string
  description: string
  image: string | null
  date_publication: string
  lu: boolean
  favori: boolean
  reaction?: ReactionArticle | null
  note?: string | null
  /** Le lien est un document (PDF) : le texte officiel original */
  document?: boolean
  /** PDF scanné : pas de résumé, seulement le lien */
  scanne?: boolean
}


/** Recommandation attachée à un article du fil « Pour toi ». */
export interface RecoInfo {
  decouverte: boolean
  raison: { code: string; texte: string }
  score: number
}

export interface PourToiArticle extends FluxArticle {
  flux_id: string
  flux: { id_flux: string; nom: string; logo: string | null; categorie_id: string | null; officiel?: boolean; organisme?: string | null }
  reco: RecoInfo | null
}

export interface CategorieFlux {
  id_categorie: string
  code: string
  libelle: string
  couleur: string
  description: string | null
}

export interface ArticleFavori {
  id_article: string
  titre: string
  lien: string
  note: string | null
  favori: boolean
  reaction?: ReactionArticle | null
  flux_id?: string
  flux?: { nom: string; id_flux: string } | null
  description?: string | null
  image?: string | null
  date_publication?: string | null
  lu?: boolean
}

export interface ArticleDetail {
  id_article: string
  titre: string
  lien: string
  description: string
  categorie: string
  resume: string
  note: string | null
  favori: boolean
  reaction?: ReactionArticle | null
}

export interface ArticleAnnote {
  id_article: string
  titre: string
  lien?: string
  note: string | null
  favori: boolean
  reaction?: ReactionArticle | null
  flux_id?: string
  flux?: { nom: string; id_flux: string } | null
  description?: string | null
  image?: string | null
  date_publication?: string | null
  lu?: boolean
}

export interface CorpusInterneResult {
  id_article: string
  titre: string
  lien: string
  flux_id: string
}

export interface WebSearchResult {
  titre: string
  lien: string
  description: string
  date_publication: string
}

export interface RechercheAvanceePayload {
  requete: string
  langue_source: Langue
  langue_cible: Langue
  pays?: string
}

export interface RechercheAvanceeResponse {
  requete_originale: string
  requete_traduite: string
  corpus_interne: CorpusInterneResult[]
  web: Record<string, WebSearchResult[]>
  webIndisponible: boolean
  webRaison?: "quota" | "erreur" | null
  traductionIndisponible?: boolean
}

export type TypeNote = "revue_de_presse" | "note_synthese" | "note_veille" | "note_alerte" | "note_profil"

export interface ModeleRevue {
  id_modele: string
  nom: string
  /** Format du modèle : PDF ou Word */
  type: "pdf" | "docx"
  taille: number | null
  type_note: TypeNote
  createdAt: string
  /** false : ancien modèle dont le fichier a été perdu (à recharger) */
  disponible: boolean
}

export interface Revue {
  id_revue: string
  titre: string
  format: "pdf" | "docx"
  nb_articles: number | null
  createdAt: string
  modele?: { nom: string }
}

export interface GenererRevuePayload {
  modele_id: string
  titre: string
  dossier_id?: string
  flux_ids?: string[]
  /** Période couverte, en jours (1 à 31) */
  jours?: number
  /** Catégories d'articles ; absent = toutes */
  categories?: string[]
}

export interface UpdateMePayload {
  pseudo?: string
  pays?: string
  region?: string | null
  ville?: string
  fonction?: string | null
  organisation?: string | null
  police_titres?: string
  police_texte?: string
  currentPassword?: string
  newPassword?: string
}

export interface AdminUpdateUserPayload {
  pseudo?: string
  pays?: string
  ville?: string
  role?: "admin" | "veilleur"
  activated?: boolean
  offre?: "community" | "entreprise"
}

export interface TotpEnableStartResponse {
  qrCode: string
  otpauthUrl: string
}

export interface TotpEnableConfirmResponse {
  message: string
  recoveryCodes: string[]
}

export interface TotpRegenerateResponse {
  recoveryCodes: string[]
}

export interface TotpRemainingResponse {
  remaining: number
}

export type MatierePremiere =
  | "or"
  | "argent"
  | "platine"
  | "palladium"
  | "cuivre"
  | "petrole_wti"
  | "petrole_brent"

export interface CoursDevise {
  paire: string
  taux: number
  variation_24h: number | null
  recorded_at: string
}

export interface CoursMatiere {
  matiere: MatierePremiere
  prix: number
  devise: string
  variation_24h: number | null
  recorded_at: string
}

export type SourceIndice = "finnhub" | "serpapi" | "brvm" | "bvmac"

export interface CoursIndice {
  code: string
  nom: string
  source: SourceIndice
  prix: number
  devise: string
  variation_24h: number | null
  recorded_at: string
}

// DashboardKpis existant — ajouter le champ indices
export interface DashboardKpis {
  devises: CoursDevise[]
  matieres: CoursMatiere[]
  indices: CoursIndice[]
}

export interface HistoriqueIndiceItem {
  id_cours: string
  code: string
  nom: string
  source: SourceIndice
  prix: number
  devise: string
  variation_24h: number | null
  recorded_at: string
}

export interface HistoriqueIndiceResponse {
  historique: HistoriqueIndiceItem[]
  pagination: { total: number; page: number; limit: number; totalPages: number }
}

export interface HistoriqueDeviseItem {
  id_cours: string
  paire: string
  taux: number
  variation_24h: number | null
  recorded_at: string
}
 
export interface HistoriqueDeviseResponse {
  historique: HistoriqueDeviseItem[]
  pagination: { total: number; page: number; limit: number; totalPages: number }
}


export interface HistoriqueCoursItem {
  id_cours: string
  matiere: MatierePremiere
  prix: number
  devise: string
  variation_24h: number | null
  recorded_at: string
}

export interface HistoriqueMatiereResponse {
  historique: HistoriqueCoursItem[]
  pagination: { total: number; page: number; limit: number; totalPages: number }
}


export type UserRole = "veilleur" | "admin"

/** Valeurs de l'enum Prisma `Zone` côté API. */
export const FLUX_ZONES = ["afrique", "europe", "amerique", "asie", "oceanie", "international"] as const
export type FluxZone = (typeof FLUX_ZONES)[number]

/** Valeurs de l'enum Prisma `Offre` côté API. */
export const USER_OFFRES = ["community", "essai", "plus", "organisation", "entreprise"] as const
export type UserOffre = (typeof USER_OFFRES)[number]

export interface AdminUser {
  /** Vignette de la photo de profil (96 px), null sans photo */
  avatar?: string | null
  id_user: string
  pseudo: string
  mail: string
  role: UserRole
  pays: string | null
  ville: string | null
  verified: boolean
  activated: boolean
  totp_enabled: boolean
  offre: string
  /** Fin de l'essai ou de la période payée */
  offre_fin?: string | null
  organisation_id?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminUserListParams {
  page?: number
  limit?: number
  role?: UserRole
  offre?: string
  activated?: boolean
  verified?: boolean
  search?: string
}

export interface AdminUserListResponse {
  users: AdminUser[]
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface AdminUserUpdatePayload {
  role?: UserRole
  activated?: boolean
  verified?: boolean
  offre?: string
  pseudo?: string
  pays?: string
  ville?: string
}

// --- Flux (vue admin) ---
export interface AdminFluxItem {
  id_flux: string
  nom: string
  url_site: string
  lien_rss: string
  logo: string | null
  type: string
  zone: string
  pays?: string | null
  region?: string | null
  ville?: string | null
  officiel?: boolean
  organisme?: string | null
  actif?: boolean
  derniere_erreur?: string | null
  derniere_erreur_at?: string | null
  nb_articles?: number
  nb_abonnes?: number
  categorie_id: string | null
  is_suggestion: boolean
  last_crawled_at: string | null
  created_by: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminFluxListParams {
  page?: number
  limit?: number
  type?: string
  categorie?: string
  q?: string
  officiel?: "oui" | "non"
  actif?: "oui" | "non"
  catalogue?: "oui" | "non"
  erreur?: "oui" | "non"
  tri?: "recent" | "nom" | "articles" | "abonnes" | "collecte"
}

export interface AdminFluxListResponse {
  flux: AdminFluxItem[]
  resume?: { total: number; suspendus: number; enErreur: number; officiels: number }
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ImportOpmlPayload {
  opmlUrl?: string
  opmlContent?: string
  zone?: string
}

export interface ImportOpmlResponse {
  importedCount: number
  skippedCount: number
  errors?: string[]
}

export interface CategorieFluxPayload {
  code: string
  libelle: string
  couleur: string
  description?: string
}

export interface MlFeedbackPayload {
  texte: string
  label: string
  [key: string]: unknown
}