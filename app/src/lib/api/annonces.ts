import { apiClient } from "./client"

export interface AnnonceVisible {
  id_annonce: string
  titre: string
  message: string
  lien: string | null
  createdAt: string
}

/** Annonces de l'équipe à afficher (récentes, pas encore fermées). */
export async function getAnnonces(): Promise<AnnonceVisible[]> {
  const { data } = await apiClient.get<{ annonces: AnnonceVisible[] }>("/annonces")
  return data.annonces ?? []
}

export async function fermerAnnonce(id: string): Promise<void> {
  await apiClient.post(`/annonces/${id}/lue`)
}
