import { apiClient } from "./client"
import type {
  AdminUser,
  AdminUserListParams,
  AdminUserListResponse,
  AdminUserUpdatePayload,
  AdminFluxListParams,
  AdminFluxListResponse,
  AdminFluxItem,
  FluxZone,
  ImportOpmlPayload,
  ImportOpmlResponse,
  CategorieFlux,
  CategorieFluxPayload,
  MlFeedbackPayload,
} from "./types"

// --- Utilisateurs ---

export async function getUsers(params: AdminUserListParams = {}): Promise<AdminUserListResponse> {
  const { data } = await apiClient.get<AdminUserListResponse>("/users", { params })
  return data
}

export async function getUser(id: string): Promise<AdminUser> {
  const { data } = await apiClient.get<AdminUser>(`/users/${id}`)
  return data
}

export async function updateUser(id: string, payload: AdminUserUpdatePayload): Promise<AdminUser> {
  const { data } = await apiClient.patch<{ user: AdminUser }>(`/users/${id}`, payload)
  return data.user
}

export async function deleteUser(id: string): Promise<void> {
  await apiClient.delete(`/users/${id}`)
}

// --- Flux (vue admin) ---

export async function getAllFluxAdmin(params: AdminFluxListParams = {}): Promise<AdminFluxListResponse> {
  const { data } = await apiClient.get<AdminFluxListResponse>("/flux/admin/all", { params })
  return data
}

export async function updateFluxAdmin(
  id: string,
  payload: {
    zone?: FluxZone
    categorie_id?: string | null
    logo?: string
    pays?: string | null
    region?: string | null
    ville?: string | null
    officiel?: boolean
    organisme?: string | null
    nom?: string
    url_site?: string | null
    lien_rss?: string
    is_suggestion?: boolean
    actif?: boolean
  }
): Promise<AdminFluxItem> {
  const { data } = await apiClient.patch<{ flux: AdminFluxItem }>(`/flux/admin/${id}`, payload)
  return data.flux
}

/** Envoie un fichier de logo pour un flux (PNG, JPG, WEBP, GIF, SVG ou ICO, 1 Mo max). */
export async function uploadFluxLogo(id: string, file: Blob, filename: string): Promise<AdminFluxItem> {
  const form = new FormData()
  form.append("logo", file, filename)
  const { data } = await apiClient.post<{ flux: AdminFluxItem }>(`/flux/admin/${id}/logo`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  })
  return data.flux
}

export async function importOpml(payload: ImportOpmlPayload): Promise<ImportOpmlResponse> {
  const { data } = await apiClient.post<ImportOpmlResponse>("/flux/admin/import-opml", payload)
  return data
}

// --- Catégories de flux (écriture admin-only ; lecture déjà dans lib/api/feeds.ts) ---

export async function createCategorieFlux(payload: CategorieFluxPayload): Promise<CategorieFlux> {
  const { data } = await apiClient.post<CategorieFlux>("/categories-flux", payload)
  return data
}

export async function updateCategorieFlux(
  id: string,
  payload: Partial<CategorieFluxPayload>
): Promise<CategorieFlux> {
  const { data } = await apiClient.patch<CategorieFlux>(`/categories-flux/${id}`, payload)
  return data
}

export async function deleteCategorieFlux(id: string): Promise<void> {
  await apiClient.delete(`/categories-flux/${id}`)
}

// --- Machine Learning ---

export async function submitMlFeedback(payload: MlFeedbackPayload): Promise<void> {
  await apiClient.post("/ml/feedback", payload)
}

export async function retrainMl(): Promise<void> {
  await apiClient.post("/ml/retrain")
}
export interface AdminStats {
  articlesParJour: { date: string; total: number }[]
  reactionsParJour: { date: string; total: number }[]
  articles24h: number
  articlesVeille: number
  users: { total: number; nouveaux30j: number; nouveauxPrec30j: number }
  flux: { total: number; aJour: number; enRetard: number; enPanne: number }
  reactions7j: { aime: number; pertinent: number; pas_interesse: number }
  signaux7j: number
  fluxEnErreur: { id_flux: string; nom: string; type: string; last_crawled_at: string | null; lien_rss: string }[]
  fluxParType: { type: string; total: number }[]
}

export async function getAdminStats(): Promise<AdminStats> {
  const { data } = await apiClient.get<AdminStats>("/admin/stats")
  return data
}

export type EtatMedias = { debut: string; articles: number; logos: number; termine: boolean } | null

/** Lance le rattrapage des images floues (articles récents) et des logos des sources. */
export async function ameliorerMedias(): Promise<EtatMedias> {
  const { data } = await apiClient.post<EtatMedias>("/admin/medias/ameliorer")
  return data
}

export async function etatMedias(): Promise<EtatMedias> {
  const { data } = await apiClient.get<EtatMedias>("/admin/medias/ameliorer")
  return data
}

/** Ajout d'une source par l'admin (RSS détecté, sinon page web lue directement). */
export async function creerFluxAdmin(payload: {
  identifiant: string
  nom?: string
  catalogue?: boolean
  officiel?: boolean
  organisme?: string
  suivre?: boolean
}): Promise<{ flux: AdminFluxItem; articles: number; existait?: boolean }> {
  const { data } = await apiClient.post("/flux/admin", payload)
  return data
}

export async function actualiserFluxAdmin(id: string): Promise<{ nouveaux: number; lus: number }> {
  const { data } = await apiClient.post(`/flux/admin/${id}/refresh`)
  return data
}

export async function supprimerFluxAdmin(id: string): Promise<{ nom: string; articles: number; abonnes: number }> {
  const { data } = await apiClient.delete(`/flux/admin/${id}`)
  return data
}

/* ------------------------------ Annonces ------------------------------ */

export interface Annonce {
  id_annonce: string
  titre: string
  message: string
  lien: string | null
  audience: string
  dans_app: boolean
  push: boolean
  email: boolean
  statut: "en_cours" | "terminee"
  destinataires: number
  push_envoyes: number
  emails_envoyes: number
  lues: number
  createdAt: string
  auteur: { pseudo: string } | null
  blocs?: BlocAnnonce[] | null
}

/** Bloc du contenu de l'e-mail d'une annonce. */
export type BlocAnnonce =
  | { type: "texte"; texte: string }
  | { type: "image"; url: string; alt: string; lien?: string | null }
  | { type: "bouton"; texte: string; lien: string }
  | { type: "separateur" }

export interface DemandeAnnonce {
  titre: string
  message: string
  lien?: string | null
  audience: string
  dans_app: boolean
  push: boolean
  email: boolean
  blocs?: BlocAnnonce[] | null
  test?: boolean
}

export async function getAnnoncesAdmin(): Promise<Annonce[]> {
  const { data } = await apiClient.get<{ annonces: Annonce[] }>("/annonces/admin")
  return data.annonces ?? []
}

export async function apercuAnnonce(audience: string): Promise<{ utilisateurs: number; avecPush: number }> {
  const { data } = await apiClient.get("/annonces/admin/apercu", { params: { audience } })
  return data
}

export async function envoyerAnnonce(d: DemandeAnnonce): Promise<{ test: boolean; push?: number; email?: number; annonce?: Annonce }> {
  const { data } = await apiClient.post("/annonces/admin", d)
  return data
}

/** Image d'annonce : réduite à 1200 px et hébergée par l'API ; l'adresse renvoyée est publique. */
export async function envoyerImageAnnonce(fichier: File): Promise<{ id_image: string; url: string; largeur: number; hauteur: number }> {
  const form = new FormData()
  form.append("image", fichier)
  const { data } = await apiClient.post("/annonces/admin/images", form, { headers: { "Content-Type": "multipart/form-data" } })
  return data
}

/** HTML exact de l'e-mail, rendu par l'API. */
export async function apercuEmailAnnonce(d: { titre: string; message: string; lien?: string | null; blocs?: BlocAnnonce[] | null }): Promise<string> {
  const { data } = await apiClient.post<string>("/annonces/admin/apercu-email", d, { responseType: "text" })
  return data
}

export async function supprimerAnnonce(id: string): Promise<void> {
  await apiClient.delete(`/annonces/admin/${id}`)
}
