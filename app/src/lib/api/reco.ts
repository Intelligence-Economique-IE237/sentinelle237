import { apiClient } from "./client"
import type { PourToiArticle } from "./types"

export interface PourToiPage {
  mode: "reco" | "chrono"
  modele: string | null
  data: PourToiArticle[]
  total: number
  totalPages: number
}

/** Fil « Pour toi » : classement personnalisé (ou chronologique si la recommandation est indisponible). */
export async function getPourToiPage(params: { page: number; limit: number }): Promise<PourToiPage> {
  const { data } = await apiClient.get<{
    mode: "reco" | "chrono"
    modele: string | null
    articles: PourToiArticle[]
    pagination: { total: number; totalPages: number }
  }>("/recommandations", { params })
  return {
    mode: data.mode,
    modele: data.modele,
    data: data.articles ?? [],
    total: data.pagination?.total ?? 0,
    totalPages: data.pagination?.totalPages ?? 1,
  }
}

export type CategorieArticle =
  | "politique" | "economie" | "societe" | "securite" | "sport" | "sante" | "technologie" | "environnement" | "culture" | "international"

export const CATEGORIES_ARTICLE: Record<CategorieArticle, string> = {
  politique: "Politique",
  economie: "Économie",
  societe: "Société",
  securite: "Sécurité",
  sport: "Sport",
  sante: "Santé",
  technologie: "Technologie",
  environnement: "Environnement",
  culture: "Culture",
  international: "International",
}

export type TendanceArticle = PourToiArticle & { lecteurs: number }

/** Tendances : articles qui font le plus réagir ces derniers jours (option : une catégorie). */
export async function getTendancesPage(params: { page: number; limit: number; categorie?: CategorieArticle }) {
  const { data } = await apiClient.get<{
    articles: TendanceArticle[]
    pagination: { total: number; totalPages: number }
  }>("/recommandations/tendances", { params })
  return { data: data.articles ?? [], total: data.pagination?.total ?? 0, totalPages: data.pagination?.totalPages ?? 1 }
}

/** Sujets les plus couverts sur 7 jours. */
export async function getSujets(): Promise<{ categorie: CategorieArticle; total: number }[]> {
  const { data } = await apiClient.get<{ sujets: { categorie: CategorieArticle; total: number }[] }>("/recommandations/sujets")
  return data.sujets ?? []
}

export async function resetRecoPreferences(): Promise<void> {
  await apiClient.post("/recommandations/reinitialiser")
}

// --- Admin ---

export interface RecoModeStats {
  mode: "reco" | "reco_decouverte" | "chrono"
  signaux: number
  positifs: number
  negatifs: number
  lecture_moy_ms: number | null
  veilleurs: number
  taux_positif: number | null
}

export interface RecoStats {
  modele: {
    version: string
    entraine: boolean
    poids: Record<string, number>
    intercept: number
    encodeur: string
  }
  couverture: { articles_30j: number; encodes_30j: number }
  veilleurs_actifs_30j: number
  historique: {
    version: string
    entraine_at: string
    n_exemples: number
    n_positifs: number
    metriques: { auc?: number; auc_par_defaut?: number; n_test?: number; duree_s?: number }
    actif: boolean
  }[]
  par_mode: RecoModeStats[]
  par_jour: { jour: string; mode: "reco" | "chrono"; positifs: number; juges: number; taux_positif: number | null }[]
  jours: number
  seuils: { lecture_ms: number; passe_ms: number; min_exemples: number; min_par_classe: number }
}

export interface RecoTrainResult {
  statut: "entraine" | "donnees_insuffisantes" | "en_cours"
  version?: string
  actif?: boolean
  n_exemples?: number
  n_positifs?: number
  n_negatifs?: number
  metriques?: { auc?: number; auc_par_defaut?: number }
  minimum?: { exemples: number; par_classe: number }
}

export async function getRecoStats(jours = 14): Promise<RecoStats> {
  const { data } = await apiClient.get<RecoStats>("/admin/recommandation/stats", { params: { jours } })
  return data
}

export async function trainReco(): Promise<RecoTrainResult> {
  const { data } = await apiClient.post<RecoTrainResult>("/admin/recommandation/entrainer", undefined, { timeout: 300_000 })
  return data
}
