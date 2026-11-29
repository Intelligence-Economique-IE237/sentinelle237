import { apiClient } from "./client"

export type DdEntiteType =
  | "personne"
  | "entreprise"
  | "organisation"
  | "lieu"
  | "email"
  | "telephone"
  | "site_web"
  | "document"
  | "article"
  | "autre"
export type DdRisque = "aucun" | "faible" | "moyen" | "eleve"
export type DdConfiance = "confirme" | "probable" | "a_verifier"

export interface DdEntite {
  id_entite: string
  investigation_id: string
  type: DdEntiteType
  label: string
  description: string | null
  attributs: Record<string, string>
  risque: DdRisque
  tags: string[]
  source: string
  source_id: string | null
  pos_x: number | null
  pos_y: number | null
  createdAt: string
  updatedAt: string
}

export interface DdLien {
  id_lien: string
  investigation_id: string
  source_id: string
  cible_id: string
  type: string
  description: string | null
  confiance: DdConfiance
  origine: string
  createdAt: string
}

export interface DdGraphe {
  entites: DdEntite[]
  liens: DdLien[]
  /** Message de synthèse renvoyé par une transformation */
  resume?: string
}

export interface DdInvestigationResume {
  id_investigation: string
  nom: string
  description: string | null
  dossier_id: string | null
  dossier: { id_dossier: string; nom: string } | null
  createdAt: string
  updatedAt: string
  nb_entites: number
  nb_liens: number
  nb_risques_eleves: number
  nb_risques_moyens: number
}

export interface DdInvestigation extends DdGraphe {
  id_investigation: string
  nom: string
  description: string | null
  dossier_id: string | null
  dossier: { id_dossier: string; nom: string } | null
  updatedAt: string
}

export interface DdCandidat {
  id: string
  label: string
  type: DdEntiteType
  score?: number
  details: string[]
  risques: string[]
  url?: string
}

export interface DdDisponibilites {
  veille: boolean
  opensanctions: boolean
  opencorporates: boolean
}

export type EntitePayload = {
  type: DdEntiteType
  label: string
  description?: string | null
  attributs?: Record<string, string>
  risque?: DdRisque
  tags?: string[]
  pos_x?: number
  pos_y?: number
}

const BASE = "/due-diligence"

export async function getDisponibilites(): Promise<DdDisponibilites> {
  const { data } = await apiClient.get<DdDisponibilites>(`${BASE}/disponibilites`)
  return data
}

export async function listInvestigations(): Promise<DdInvestigationResume[]> {
  const { data } = await apiClient.get<{ investigations: DdInvestigationResume[] }>(`${BASE}/investigations`)
  return data.investigations
}

export async function createInvestigation(payload: { nom: string; description?: string; dossier_id?: string | null }) {
  const { data } = await apiClient.post<{ investigation: DdInvestigationResume }>(`${BASE}/investigations`, payload)
  return data.investigation
}

export async function getInvestigation(id: string): Promise<DdInvestigation> {
  const { data } = await apiClient.get<{ investigation: DdInvestigation }>(`${BASE}/investigations/${id}`)
  return data.investigation
}

export async function updateInvestigation(
  id: string,
  payload: { nom?: string; description?: string; dossier_id?: string | null }
) {
  const { data } = await apiClient.patch(`${BASE}/investigations/${id}`, payload)
  return data
}

export async function deleteInvestigation(id: string) {
  await apiClient.delete(`${BASE}/investigations/${id}`)
}

export async function createEntite(
  investigationId: string,
  payload: EntitePayload & { lier_a?: { entite_id: string; type: string; sens?: "sortant" | "entrant" } }
): Promise<DdGraphe> {
  const { data } = await apiClient.post<DdGraphe>(`${BASE}/investigations/${investigationId}/entites`, payload)
  return data
}

export async function updateEntite(id: string, payload: Partial<EntitePayload>): Promise<DdGraphe> {
  const { data } = await apiClient.patch<DdGraphe>(`${BASE}/entites/${id}`, payload)
  return data
}

export async function deleteEntite(id: string): Promise<DdGraphe> {
  const { data } = await apiClient.delete<DdGraphe>(`${BASE}/entites/${id}`)
  return data
}

export async function savePositions(investigationId: string, positions: { id: string; x: number; y: number }[]) {
  await apiClient.put(`${BASE}/investigations/${investigationId}/positions`, { positions })
}

export async function createLien(
  investigationId: string,
  payload: { source_id: string; cible_id: string; type: string; description?: string; confiance?: DdConfiance }
): Promise<DdGraphe> {
  const { data } = await apiClient.post<DdGraphe>(`${BASE}/investigations/${investigationId}/liens`, payload)
  return data
}

export async function updateLien(
  id: string,
  payload: { type?: string; description?: string | null; confiance?: DdConfiance }
): Promise<DdGraphe> {
  const { data } = await apiClient.patch<DdGraphe>(`${BASE}/liens/${id}`, payload)
  return data
}

export async function deleteLien(id: string): Promise<DdGraphe> {
  const { data } = await apiClient.delete<DdGraphe>(`${BASE}/liens/${id}`)
  return data
}

export type TransformationSimple = "veille" | "opensanctions/relations" | "opencorporates/dirigeants"
export type TransformationRecherche = "opensanctions" | "opencorporates"

export async function lancerTransformation(entiteId: string, nom: TransformationSimple): Promise<DdGraphe> {
  const { data } = await apiClient.post<DdGraphe>(`${BASE}/entites/${entiteId}/transformations/${nom}`)
  return data
}

export async function rechercherCandidats(entiteId: string, source: TransformationRecherche): Promise<DdCandidat[]> {
  const { data } = await apiClient.post<{ candidats: DdCandidat[] }>(
    `${BASE}/entites/${entiteId}/transformations/${source}/recherche`
  )
  return data.candidats
}

export async function importerCandidat(
  entiteId: string,
  source: TransformationRecherche,
  candidatId: string,
  mode: "enrichir" | "nouvelle"
): Promise<DdGraphe> {
  const { data } = await apiClient.post<DdGraphe>(`${BASE}/entites/${entiteId}/transformations/${source}/importer`, {
    candidat_id: candidatId,
    mode,
  })
  return data
}
