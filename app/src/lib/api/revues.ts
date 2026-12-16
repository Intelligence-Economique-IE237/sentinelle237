import { apiClient } from "./client"
import type { GenererRevuePayload, ModeleRevue, Revue, TypeNote } from "./types"

/** Envoie un modèle (PDF ou Word .docx) ; le serveur le contrôle avant de l'enregistrer. */
export async function uploadTemplate(file: File, typeNote: TypeNote = "revue_de_presse", onProgress?: (percent: number) => void): Promise<ModeleRevue> {
  const formData = new FormData()
  formData.append("fichier", file)
  formData.append("type_note", typeNote)
  const { data } = await apiClient.post<{ modele: ModeleRevue }>("/revues/templates", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (event.total) onProgress?.(Math.round((event.loaded * 100) / event.total))
    },
  })
  return data.modele
}

export async function getTemplates(): Promise<ModeleRevue[]> {
  const { data } = await apiClient.get<{ templates: ModeleRevue[] }>("/revues/templates")
  return data.templates ?? []
}

export async function supprimerTemplate(id: string): Promise<void> {
  await apiClient.delete(`/revues/templates/${id}`)
}

export async function genererRevue(payload: GenererRevuePayload): Promise<Revue> {
  const { data } = await apiClient.post<{ revue: Revue }>("/revues/generer", payload)
  return data.revue
}

export async function getRevues(): Promise<Revue[]> {
  const { data } = await apiClient.get<{ revues: Revue[] }>("/revues")
  return data.revues ?? []
}

/** Télécharge la revue au format voulu (Word ou PDF) ; une ancienne revue n'existe que dans son format d'origine. */
export async function telechargerRevue(revue: Pick<Revue, "id_revue" | "titre" | "format">, format?: "pdf" | "docx"): Promise<void> {
  const response = await apiClient.get(`/revues/${revue.id_revue}/telecharger`, { responseType: "blob", params: format ? { format } : undefined })
  const blob = response.data as Blob
  const ext = /wordprocessingml/.test(blob.type) ? "docx" : /pdf/.test(blob.type) ? "pdf" : revue.format === "docx" ? "docx" : "pdf"
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${revue.titre.replace(/[\\/:*?"<>|]+/g, " ").trim() || "revue"}.${ext}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}
