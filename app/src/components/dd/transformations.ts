import { Building, Network, Newspaper, ShieldAlert, Users, type LucideIcon } from "lucide-react"
import type { DdDisponibilites, DdEntite } from "@/lib/api/dueDiligence"

export type TransfoKey = "veille" | "opensanctions" | "opensanctions/relations" | "opencorporates" | "opencorporates/dirigeants"

export type Transformation = {
  key: TransfoKey
  label: string
  description: string
  icon: LucideIcon
  source: keyof DdDisponibilites
  applicable: (e: DdEntite) => boolean
}

const NOMMEE = (e: DdEntite) => ["personne", "entreprise", "organisation"].includes(e.type)
const SOCIETE = (e: DdEntite) => ["entreprise", "organisation"].includes(e.type)

export const TRANSFORMATIONS: Transformation[] = [
  {
    key: "veille",
    label: "Rechercher dans la veille",
    description: "Articles de Sentinelle qui citent cette entité, et co-citations",
    icon: Newspaper,
    source: "veille",
    applicable: (e) => e.type !== "article" && e.label.replace(/\W/g, "").length >= 4,
  },
  {
    key: "opensanctions",
    label: "Sanctions et PPE",
    description: "Listes de sanctions, personnes politiquement exposées (OpenSanctions)",
    icon: ShieldAlert,
    source: "opensanctions",
    applicable: NOMMEE,
  },
  {
    key: "opensanctions/relations",
    label: "Relations connues",
    description: "Actionnaires, dirigeants, famille, associés (OpenSanctions)",
    icon: Network,
    source: "opensanctions",
    applicable: (e) => Boolean(e.attributs?._opensanctions_id) || e.source === "opensanctions",
  },
  {
    key: "opencorporates",
    label: "Registre des sociétés",
    description: "Sociétés ou mandats de dirigeant au même nom (OpenCorporates)",
    icon: Building,
    source: "opencorporates",
    applicable: NOMMEE,
  },
  {
    key: "opencorporates/dirigeants",
    label: "Dirigeants de la société",
    description: "Mandataires sociaux inscrits au registre (OpenCorporates)",
    icon: Users,
    source: "opencorporates",
    applicable: (e) =>
      SOCIETE(e) &&
      Boolean(e.attributs?._opencorporates_id ?? (e.source === "opencorporates" && !e.source_id?.startsWith("officer/") ? e.source_id : null)),
  },
]

export const VARIABLES_SOURCES: Record<"opensanctions" | "opencorporates", string> = {
  opensanctions: "OPENSANCTIONS_API_URL",
  opencorporates: "OPENCORPORATES_API_TOKEN",
}
