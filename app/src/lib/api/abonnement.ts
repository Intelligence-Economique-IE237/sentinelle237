import { apiClient } from "./client"

export type Formule = "decouverte" | "essai" | "plus" | "organisation"
export type OffreCompte = "community" | "entreprise" | "essai" | "plus" | "organisation"

export interface EtatAbonnement {
  formule: Formule
  offre: OffreCompte
  /** Accès à Cauri, aux revues de presse et aux modèles */
  premium: boolean
  fin: string | null
  joursRestants: number | null
  expire: boolean
  organisation: { id: string; nom: string } | null
}

export const LIBELLES_FORMULE: Record<Formule, string> = {
  decouverte: "Découverte",
  essai: "Essai complet",
  plus: "Plus",
  organisation: "Organisation",
}

export const LIBELLES_OFFRE: Record<OffreCompte, string> = {
  community: "Découverte (gratuite)",
  essai: "Essai complet",
  plus: "Plus",
  organisation: "Organisation",
  entreprise: "Entreprise (ancienne offre)",
}

export async function getAbonnement(): Promise<EtatAbonnement> {
  const { data } = await apiClient.get<{ abonnement: EtatAbonnement }>("/abonnement")
  return data.abonnement
}

export async function demanderAbonnement(formule: "plus" | "organisation", utilisateurs?: number, message?: string) {
  await apiClient.post("/abonnement/demande", { formule, utilisateurs, message: message || undefined })
}

/* ---------- Administration ---------- */

export interface OrganisationAdmin {
  id: string
  nom: string
  abonnement_fin: string | null
  notes: string | null
  active: boolean
  membres: { id_user: string; pseudo: string; mail: string; activated: boolean }[]
  montantMensuel: number
  createdAt: string
}

export async function definirOffreCompte(userId: string, offre: OffreCompte, offre_fin: string | null) {
  const { data } = await apiClient.patch<{ abonnement: EtatAbonnement }>(`/abonnement/admin/comptes/${userId}`, { offre, offre_fin })
  return data.abonnement
}

export async function getOrganisations(): Promise<OrganisationAdmin[]> {
  const { data } = await apiClient.get<{ organisations: OrganisationAdmin[] }>("/abonnement/admin/organisations")
  return data.organisations
}

export async function creerOrganisation(nom: string, abonnement_fin: string | null, notes?: string) {
  const { data } = await apiClient.post<{ id: string }>("/abonnement/admin/organisations", { nom, abonnement_fin, notes: notes || null })
  return data.id
}

export async function modifierOrganisation(id: string, champs: { nom?: string; abonnement_fin?: string | null; notes?: string | null }) {
  await apiClient.patch(`/abonnement/admin/organisations/${id}`, champs)
}

export async function supprimerOrganisation(id: string) {
  await apiClient.delete(`/abonnement/admin/organisations/${id}`)
}

export async function ajouterMembre(id: string, mail: string) {
  await apiClient.post(`/abonnement/admin/organisations/${id}/membres`, { mail })
}

export async function retirerMembre(id: string, userId: string) {
  await apiClient.delete(`/abonnement/admin/organisations/${id}/membres/${userId}`)
}
