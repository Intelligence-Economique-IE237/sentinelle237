import { apiClient } from "./client"
import type { CategorieArticle } from "./reco"

export type TypeCauri = "note_synthese" | "note_veille" | "note_alerte" | "note_profil"
export type StatutNote = "en_attente" | "en_cours" | "terminee" | "erreur"

export interface NoteCauri {
  id_note: string
  modele_id: string | null
  type_note: TypeCauri
  titre: string
  params: {
    jours: number
    categories?: CategorieArticle[] | null
    /** Anciennes demandes : une seule catégorie */
    categorie?: CategorieArticle | null
    region: string | null
    pays: string | null
    dossier_id: string | null
    sujet: string | null
  }
  statut: StatutNote
  etape: string | null
  progression: number
  nb_articles: number | null
  format: "pdf" | "docx" | null
  erreur: string | null
  duree_ms: number | null
  createdAt: string
  fin_at: string | null
  modele: { nom: string } | null
  /** Rang dans la file quand la note attend */
  position: number | null
}

export interface DemandeNote {
  type_note: TypeCauri
  titre?: string
  modele_id?: string | null
  jours: number
  categories?: CategorieArticle[] | null
  region?: string | null
  pays?: string | null
  dossier_id?: string | null
  sujet?: string | null
}

export interface EtatCauri {
  disponible: boolean
  enAttente: number
  dureeMoyenneS: number | null
}

export async function getEtatCauri(): Promise<EtatCauri> {
  const { data } = await apiClient.get<EtatCauri>("/cauri/etat")
  return data
}

export async function demanderNote(demande: DemandeNote): Promise<NoteCauri> {
  const { data } = await apiClient.post<{ note: NoteCauri }>("/cauri/notes", demande)
  return data.note
}

export async function getNotesCauri(): Promise<NoteCauri[]> {
  const { data } = await apiClient.get<{ notes: NoteCauri[] }>("/cauri/notes")
  return data.notes ?? []
}

export async function supprimerNote(id: string): Promise<void> {
  await apiClient.delete(`/cauri/notes/${id}`)
}

/** Télécharge la note au format voulu (Word ou PDF). */
export async function telechargerNote(note: Pick<NoteCauri, "id_note" | "titre" | "format">, format?: "pdf" | "docx"): Promise<void> {
  const response = await apiClient.get(`/cauri/notes/${note.id_note}/telecharger`, { responseType: "blob", params: format ? { format } : undefined })
  const blob = response.data as Blob
  const ext = /wordprocessingml/.test(blob.type) ? "docx" : /pdf/.test(blob.type) ? "pdf" : note.format === "docx" ? "docx" : "pdf"
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${note.titre.replace(/[\\/:*?"<>|]+/g, " ").trim() || "note"}.${ext}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export interface EtatCauriAdmin {
  disponible: boolean
  ollama: { joignable: boolean; modeleInstalle: boolean; modele: string; version?: string; charge?: boolean }
  enAttente: number
  enCours: number
  dureeMoyenneS: number | null
}

export async function getEtatCauriAdmin(): Promise<EtatCauriAdmin> {
  const { data } = await apiClient.get<EtatCauriAdmin>("/cauri/admin/etat")
  return data
}
