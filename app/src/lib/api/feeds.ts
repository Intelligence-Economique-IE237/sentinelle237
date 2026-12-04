import { apiClient } from "./client"
import type {
  AddFluxPayload,
  AddFluxResponse,
  Flux,
  FluxSuggestion,
  FluxType,
  FluxArticle,
  CategorieFlux,
} from "./types"

export async function addFlux(payload: AddFluxPayload): Promise<AddFluxResponse> {
  const { data } = await apiClient.post<AddFluxResponse>("/flux", payload)
  return data
}

export async function getMyFluxes(params?: {
  page?: number
  limit?: number
  zone?: string
  type?: FluxType
  categorie?: string
}): Promise<Flux[]> {
  const { data } = await apiClient.get<unknown>("/flux", { params })
  if (Array.isArray(data)) return data as Flux[]
  const obj = data as Record<string, unknown>
  if (Array.isArray(obj?.data)) return obj.data as Flux[]
  if (Array.isArray(obj?.flux)) return obj.flux as Flux[]
  return []
}

export async function getFluxSuggestions(params?: {
  zone?: string
  categorie?: string
  page?: number
  limit?: number
}): Promise<FluxSuggestion[]> {
  return (await getFluxSuggestionsPage(params)).flux
}

/** Une page du catalogue, avec la pagination renvoyée par l'API. */
async function getFluxSuggestionsPage(params?: {
  zone?: string
  categorie?: string
  page?: number
  limit?: number
}): Promise<{ flux: FluxSuggestion[]; totalPages: number; total: number }> {
  const { data } = await apiClient.get<unknown>("/flux/suggestions", { params })
  if (Array.isArray(data)) return { flux: data as FluxSuggestion[], totalPages: 1, total: data.length }
  const obj = data as Record<string, unknown>
  const flux = (Array.isArray(obj?.flux) ? obj.flux : Array.isArray(obj?.suggestions) ? obj.suggestions : []) as FluxSuggestion[]
  const pagination = obj?.pagination as { totalPages?: number; total?: number } | undefined
  return { flux, totalPages: pagination?.totalPages ?? 1, total: pagination?.total ?? flux.length }
}

/**
 * Catalogue complet : l'API renvoie au plus 100 flux par page, on enchaîne donc toutes les pages
 * (les suivantes en parallèle une fois le nombre de pages connu).
 */
export async function getAllFluxSuggestions(params?: { zone?: string; categorie?: string }): Promise<FluxSuggestion[]> {
  const LIMIT = 100
  const first = await getFluxSuggestionsPage({ ...params, page: 1, limit: LIMIT })
  const pages = Math.min(first.totalPages, 50)
  if (pages <= 1) return first.flux
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => getFluxSuggestionsPage({ ...params, page: i + 2, limit: LIMIT }))
  )
  // Dédoublonne au cas où un flux serait ajouté pendant le chargement
  const seen = new Set<string>()
  return [first, ...rest]
    .flatMap((p) => p.flux)
    .filter((f) => (seen.has(f.id_flux) ? false : (seen.add(f.id_flux), true)))
}

export async function subscribeToFlux(id: string): Promise<Flux> {
  const { data } = await apiClient.post<{ flux: Flux }>(`/flux/${id}/subscribe`)
  return data.flux
}

export async function getFluxDetail(id: string): Promise<Flux> {
  const { data } = await apiClient.get<{ flux: Flux }>(`/flux/${id}`)
  return data.flux
}

export async function getFluxArticles(
  id: string,
  params?: { page?: number; limit?: number }
): Promise<FluxArticle[]> {
  const { data } = await apiClient.get<unknown>(`/flux/${id}/articles`, { params })
  if (Array.isArray(data)) return data as FluxArticle[]
  const obj = data as Record<string, unknown>
  if (Array.isArray(obj?.articles)) return obj.articles as FluxArticle[]
  if (Array.isArray(obj?.data)) return obj.data as FluxArticle[]
  return []
}

/** Une page d'articles d'un flux, avec la pagination renvoyée par l'API. */
export async function getFluxArticlesPage(
  id: string,
  params: { page: number; limit: number }
): Promise<{ data: FluxArticle[]; total: number; totalPages: number }> {
  const { data } = await apiClient.get<unknown>(`/flux/${id}/articles`, { params })
  const obj = (data ?? {}) as { articles?: FluxArticle[]; pagination?: { total: number; totalPages: number } }
  const list = Array.isArray(data) ? (data as FluxArticle[]) : Array.isArray(obj.articles) ? obj.articles : []
  return {
    data: list,
    total: obj.pagination?.total ?? list.length,
    totalPages: obj.pagination?.totalPages ?? 1,
  }
}

export async function refreshFlux(id: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>(`/flux/${id}/refresh`)
  return data
}

export async function unsubscribeFlux(id: string): Promise<void> {
  await apiClient.delete(`/flux/${id}`)
}

export async function getCategoriesFlux(): Promise<CategorieFlux[]> {
  const { data } = await apiClient.get<unknown>("/categories-flux")
  if (Array.isArray(data)) return data as CategorieFlux[]
  const obj = data as Record<string, unknown>
  return Array.isArray(obj?.categories) ? (obj.categories as CategorieFlux[]) : []
}

export async function toggleEpingle(fluxId: string, epingle: boolean): Promise<void> {
  await apiClient.patch(`/flux/${fluxId}/epingle`, { epingle })
}