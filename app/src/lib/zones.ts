/**
 * Pays, régions et villes : choix de la zone à l'inscription et suggestions de sources
 * (« ancienne méthode » : correspondance ville → région → pays, avant le modèle IA).
 */
import worldCountries from "world-countries"

export type Pays = { code: string; nom: string }

/** Pays en français ; le Cameroun et ses voisins de la CEMAC en tête. */
const EN_TETE = ["CM", "GA", "TD", "CG", "CF", "GQ"]

export const PAYS: Pays[] = (() => {
  const tous = worldCountries.map((c) => ({
    code: c.cca2,
    nom: c.translations?.fra?.common ?? c.name.common,
  }))
  const tete = EN_TETE.map((code) => tous.find((p) => p.code === code)).filter((p): p is Pays => Boolean(p))
  const reste = tous.filter((p) => !EN_TETE.includes(p.code)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
  return [...tete, ...reste]
})()

export function normaliser(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/** Code ISO d'un pays écrit en français ou en anglais (les anciens comptes ont le nom anglais). */
const INDEX_PAYS = new Map<string, string>()
for (const c of worldCountries) {
  INDEX_PAYS.set(normaliser(c.name.common), c.cca2)
  INDEX_PAYS.set(normaliser(c.name.official), c.cca2)
  const fr = c.translations?.fra
  if (fr) {
    INDEX_PAYS.set(normaliser(fr.common), c.cca2)
    INDEX_PAYS.set(normaliser(fr.official), c.cca2)
  }
}
export function codePays(nom: string | null | undefined): string | null {
  return INDEX_PAYS.get(normaliser(nom)) ?? null
}

/** Régions et principales villes du Cameroun. */
export const REGIONS: Record<string, Record<string, string[]>> = {
  CM: {
    Adamaoua: ["Ngaoundéré", "Meiganga", "Tibati", "Banyo", "Tignère"],
    Centre: ["Yaoundé", "Mbalmayo", "Obala", "Bafia", "Eséka", "Nanga-Eboko", "Monatélé", "Akonolinga"],
    Est: ["Bertoua", "Batouri", "Abong-Mbang", "Yokadouma", "Bélabo"],
    "Extrême-Nord": ["Maroua", "Kousséri", "Mokolo", "Yagoua", "Mora", "Kaélé"],
    Littoral: ["Douala", "Edéa", "Nkongsamba", "Loum", "Manjo", "Yabassi"],
    Nord: ["Garoua", "Guider", "Poli", "Tcholliré", "Pitoa"],
    "Nord-Ouest": ["Bamenda", "Kumbo", "Wum", "Ndop", "Nkambé", "Mbengwi"],
    Ouest: ["Bafoussam", "Dschang", "Foumban", "Mbouda", "Bangangté", "Bafang"],
    Sud: ["Ebolowa", "Kribi", "Sangmélima", "Ambam", "Campo"],
    "Sud-Ouest": ["Buea", "Limbe", "Kumba", "Mamfe", "Tiko", "Mundemba"],
  },
}

/** Région d'une ville connue (pour les anciens comptes qui n'ont que la ville). */
export function regionDeVille(code: string | null, ville: string | null | undefined): string | null {
  if (!code || !REGIONS[code]) return null
  const v = normaliser(ville)
  for (const [region, villes] of Object.entries(REGIONS[code])) {
    if (villes.some((x) => normaliser(x) === v)) return region
  }
  return null
}

/** Pays déduit du domaine d'un site (.cm → Cameroun). Les domaines génériques ne disent rien. */
export function paysDuDomaine(url: string | null | undefined): string | null {
  if (!url) return null
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return null
  }
  const tld = host.split(".").pop()?.toUpperCase() ?? ""
  if (tld.length !== 2) return null
  const code = tld === "UK" ? "GB" : tld
  return worldCountries.some((c) => c.cca2 === code) ? code : null
}

export type Zone = { pays: string; codePays: string | null; region: string | null; ville: string }

type FluxGeo = { pays?: string | null; region?: string | null; ville?: string | null; url_site?: string | null; lien_rss?: string }

/**
 * Portée d'un flux par rapport à la zone de l'utilisateur :
 * « ville » (même ville), « region » (même région), « pays » (même pays), sinon null.
 */
export function porteeFlux(f: FluxGeo, zone: Zone): "ville" | "region" | "pays" | null {
  const memePays =
    (f.pays && codePays(f.pays) && codePays(f.pays) === zone.codePays) ||
    (!f.pays && zone.codePays && (paysDuDomaine(f.url_site) ?? paysDuDomaine(f.lien_rss)) === zone.codePays)
  if (f.ville && normaliser(f.ville) === normaliser(zone.ville) && (memePays || !f.pays)) return "ville"
  if (f.region && zone.region && normaliser(f.region) === normaliser(zone.region) && (memePays || !f.pays)) return "region"
  if (memePays) return "pays"
  return null
}
