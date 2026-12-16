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
