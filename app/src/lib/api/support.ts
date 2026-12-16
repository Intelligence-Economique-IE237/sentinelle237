import { apiClient } from "./client"

export interface MessageSupport {
  id_message: string
  auteur: "client" | "support"
  texte: string
  createdAt: string
  /** Pseudo du membre de l'équipe qui a répondu */
  nom: string | null
}

export interface FilSupportAdmin {
  id_fil: string
  statut: "ouvert" | "resolu"
  non_lus_support: number
  derniere_activite: string
  user: { id_user: string; pseudo: string; mail: string; avatar?: string | null; organisation?: string | null; fonction?: string | null; region?: string | null; createdAt?: string }
  dernier?: { texte: string; auteur: string; createdAt: string } | null
  messages?: MessageSupport[]
}

export async function getMonSupport(): Promise<{ fil: { id_fil: string; statut: string } | null; messages: MessageSupport[] }> {
  const { data } = await apiClient.get("/support")
  return data
}

export async function getNonLusSupport(): Promise<number> {
  const { data } = await apiClient.get<{ nonLus: number }>("/support/non-lus")
  return data.nonLus ?? 0
}

export async function ecrireSupport(texte: string): Promise<MessageSupport> {
  const { data } = await apiClient.post<{ message: MessageSupport }>("/support/messages", { texte })
  return data.message
}

export async function getFilsSupport(params: { statut?: string; q?: string }): Promise<{ fils: FilSupportAdmin[]; ouverts: number; nonLus: number }> {
  const { data } = await apiClient.get("/support/admin/fils", { params })
  return data
}

export async function getFilSupport(id: string): Promise<FilSupportAdmin> {
  const { data } = await apiClient.get<{ fil: FilSupportAdmin }>(`/support/admin/fils/${id}`)
  return data.fil
}

export async function repondreSupport(id: string, texte: string): Promise<MessageSupport> {
  const { data } = await apiClient.post<{ message: MessageSupport }>(`/support/admin/fils/${id}/messages`, { texte })
  return data.message
}

export async function changerStatutSupport(id: string, statut: "ouvert" | "resolu"): Promise<void> {
  await apiClient.patch(`/support/admin/fils/${id}`, { statut })
}
