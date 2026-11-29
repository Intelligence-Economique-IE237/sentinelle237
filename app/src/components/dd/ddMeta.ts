import {
  Building2,
  CircleHelp,
  FileText,
  Globe,
  Landmark,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  User,
  type LucideIcon,
} from "lucide-react"
import type { DdConfiance, DdEntiteType, DdRisque } from "@/lib/api/dueDiligence"

export const TYPE_META: Record<DdEntiteType, { label: string; icon: LucideIcon; couleur: string }> = {
  personne: { label: "Personne", icon: User, couleur: "#ffd9c7" },
  entreprise: { label: "Entreprise", icon: Building2, couleur: "#d7f43a" },
  organisation: { label: "Organisation", icon: Landmark, couleur: "#f6e7a8" },
  lieu: { label: "Lieu / adresse", icon: MapPin, couleur: "#cfe8b5" },
  email: { label: "E-mail", icon: Mail, couleur: "#dde6f3" },
  telephone: { label: "Téléphone", icon: Phone, couleur: "#dde6f3" },
  site_web: { label: "Site web", icon: Globe, couleur: "#dde6f3" },
  document: { label: "Document", icon: FileText, couleur: "#ececea" },
  article: { label: "Article de veille", icon: Newspaper, couleur: "#ffffff" },
  autre: { label: "Autre", icon: CircleHelp, couleur: "#e8e8e5" },
}

/** Types proposés à la création manuelle (les articles viennent de la veille) */
export const TYPES_SAISIE: DdEntiteType[] = [
  "personne",
  "entreprise",
  "organisation",
  "lieu",
  "email",
  "telephone",
  "site_web",
  "document",
  "autre",
]

export const RISQUE_META: Record<DdRisque, { label: string; couleur: string | null }> = {
  aucun: { label: "Aucun", couleur: null },
  faible: { label: "Faible", couleur: "#8fd94e" },
  moyen: { label: "Moyen", couleur: "#f0a02a" },
  eleve: { label: "Élevé", couleur: "#e0452a" },
}

export const CONFIANCE_META: Record<DdConfiance, { label: string }> = {
  confirme: { label: "Confirmé" },
  probable: { label: "Probable" },
  a_verifier: { label: "À vérifier" },
}

export const SOURCE_LABELS: Record<string, string> = {
  manuel: "Saisie",
  veille: "Veille Sentinelle",
  opensanctions: "OpenSanctions",
  opencorporates: "OpenCorporates",
}

export const TYPES_LIEN = [
  "dirigeant de",
  "actionnaire de",
  "bénéficiaire effectif de",
  "filiale de",
  "employé de",
  "membre de",
  "associé à",
  "conjoint de",
  "famille",
  "propriétaire de",
  "domicilié à",
  "contact de",
  "client de",
  "fournisseur de",
  "transaction avec",
  "cité dans",
  "lien avec",
]

/** Attributs proposés selon le type, pour guider la saisie */
export const ATTRIBUTS_SUGGERES: Partial<Record<DdEntiteType, string[]>> = {
  personne: ["Date de naissance", "Nationalité", "Fonction", "Pièce d'identité", "Adresse"],
  entreprise: ["Numéro RCCM", "NIU", "Pays", "Forme", "Date de création", "Adresse", "Capital"],
  organisation: ["Pays", "Tutelle", "Adresse", "Site web"],
  lieu: ["Ville", "Pays", "Coordonnées"],
  site_web: ["URL", "Hébergeur", "Date d'enregistrement"],
}

export function attributsVisibles(attributs: Record<string, string> | null | undefined) {
  return Object.entries(attributs ?? {}).filter(([k]) => !k.startsWith("_"))
}
