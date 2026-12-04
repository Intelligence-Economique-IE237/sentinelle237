import { apiClient } from "./client"
import type { ReactionArticle, ArticleDetail, ArticleFavori, PaginatedResponse, ArticleAnnote, Pagination } from "./types"
import { classementFor, type Classement } from "@/lib/recoContext"

const DEFAULT_PAGINATION = (page?: number, limit?: number, count = 0): Pagination => ({
  total: count,
  page: page ?? 1,
  limit: limit ?? count,
  totalPages: 1,
})

export async function getFavoris(params?: {
  page?: number
  limit?: number
}): Promise<PaginatedResponse<ArticleFavori>> {
  const { data } = await apiClient.get<unknown>("/articles/favoris", { params })
  const obj = data as Record<string, unknown>
  const list = Array.isArray(obj?.articles) ? (obj.articles as ArticleFavori[]) : []
  const pagination = (obj?.pagination as Pagination) ?? DEFAULT_PAGINATION(params?.page, params?.limit, list.length)
  return { data: list, pagination }
}

export async function getArticleDetail(id_article: string): Promise<ArticleDetail> {
  const { data } = await apiClient.get<{ article: ArticleDetail }>(`/articles/${id_article}`)
  return data.article
}

export async function updateArticleAnnotation(id_article: string, note: string | null): Promise<void> {
  await apiClient.patch(`/articles/${id_article}/annotation`, { note })
}

export async function updateArticleFavori(id_article: string, favori: boolean): Promise<void> {
  await apiClient.patch(`/articles/${id_article}/favori`, { favori })
}

export async function getAnnotes(params?: {
  page?: number
  limit?: number
}): Promise<PaginatedResponse<ArticleAnnote>> {
  const { data } = await apiClient.get<unknown>("/articles/annotes", { params })
  const obj = data as Record<string, unknown>
  const list = Array.isArray(obj?.articles) ? (obj.articles as ArticleAnnote[]) : []
  const pagination = (obj?.pagination as Pagination) ?? DEFAULT_PAGINATION(params?.page, params?.limit, list.length)
  return { data: list, pagination }
}

export async function updateArticleLu(id_article: string, lu: boolean): Promise<void> {
  await apiClient.patch(`/articles/${id_article}/lu`, { lu })
}
export async function updateArticleReaction(
  id_article: string,
  reaction: ReactionArticle | null,
  source?: SignalSource
): Promise<void> {
  await apiClient.patch(`/articles/${id_article}/reaction`, { reaction, source, classement: classementFor(id_article) })
}

export type SignalSource = "fil" | "defilement" | "lecture"
export interface ArticleSignal {
  article_id: string
  type: "ouverture" | "lecture" | "passe" | "partage"
  duree_ms?: number
  source?: SignalSource
  classement?: Classement
}

export async function sendArticleSignals(signaux: ArticleSignal[]): Promise<void> {
  if (signaux.length === 0) return
  await apiClient.post("/articles/signaux", { signaux })
}
