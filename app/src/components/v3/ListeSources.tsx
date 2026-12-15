import { useEffect, useMemo, useState } from "react"
import { Check } from "lucide-react"
import { Message, Spinner } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { getAllFluxSuggestions, subscribeToFlux, unsubscribeFlux } from "@/lib/api/feeds"
import type { FluxSuggestion, User } from "@/lib/api/types"
import { codePays, porteeFlux, regionDeVille, type Zone } from "@/lib/zones"
import { cn } from "@/lib/utils"
import { initiales } from "./teintes"

type Onglet = "ville" | "region" | "pays" | "tout"
const ONGLETS: { id: Onglet; label: string }[] = [
  { id: "ville", label: "Ma ville" },
  { id: "region", label: "Ma région" },
  { id: "pays", label: "Mon pays" },
  { id: "tout", label: "Tout" },
]
const PASTILLES = ["bg-peche text-[#15151c]", "bg-sarc text-[#15151c]", "bg-pri25 text-encre"]

function domaine(url?: string | null) {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return null
  }
}

/** Logo du média, ou ses initiales si le logo manque ou ne se charge pas. */
function Pastille({ nom, logo, couleur }: { nom: string; logo: string | null; couleur: string }) {
  const [casse, setCasse] = useState(false)
  if (logo && !casse) {
    return <img src={logo} alt="" onError={() => setCasse(true)} className="size-11 shrink-0 rounded-full bg-champ object-cover" />
  }
  return (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-full ty-sub font-semibold", couleur)}>
      {initiales(nom)}
    </span>
  )
}

/**
 * Sources du catalogue classées selon la zone de l'utilisateur (ville, région, pays), avec « Suivre ».
 * Méthode par correspondance géographique (couverture saisie dans l'admin, sinon domaine du site),
 * en attendant que le modèle de recommandation prenne le relais.
 */
export function ListeSources({
  user,
  onSuivisChange,
  className,
}: {
  user: User
  onSuivisChange?: (n: number) => void
  className?: string
}) {
  const [catalogue, setCatalogue] = useState<FluxSuggestion[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState<Set<string>>(new Set())
  const [onglet, setOnglet] = useState<Onglet | null>(null)

  const zone: Zone = useMemo(() => {
    const cp = codePays(user.pays)
    return { pays: user.pays ?? "", codePays: cp, region: user.region || regionDeVille(cp, user.ville), ville: user.ville ?? "" }
  }, [user.pays, user.region, user.ville])

  useEffect(() => {
    getAllFluxSuggestions()
      .then(setCatalogue)
      .catch((err) => {
        setCatalogue([])
        setErreur(messageErreur(err))
      })
  }, [])

  const suivis = (catalogue ?? []).filter((f) => f.isSubscribed).length
  useEffect(() => {
    if (catalogue) onSuivisChange?.(suivis)
  }, [catalogue, suivis, onSuivisChange])

  const parOnglet = useMemo(() => {
    const r: Record<Onglet, FluxSuggestion[]> = { ville: [], region: [], pays: [], tout: [] }
    for (const f of catalogue ?? []) {
      const p = porteeFlux(f, zone)
      // Une source de la ville apparaît aussi dans la région et le pays
      if (p === "ville") r.ville.push(f)
      if (p === "ville" || p === "region") r.region.push(f)
      if (p) r.pays.push(f)
      r.tout.push(f)
    }
    const tri = (a: FluxSuggestion, b: FluxSuggestion) => a.nom.localeCompare(b.nom, "fr")
    for (const k of Object.keys(r) as Onglet[]) r[k].sort(tri)
    return r
  }, [catalogue, zone])

  // Premier onglet non vide
  const actif: Onglet =
    onglet ?? (["ville", "region", "pays", "tout"] as Onglet[]).find((o) => parOnglet[o].length > 0) ?? "tout"
  const liste = parOnglet[actif]

  async function basculer(f: FluxSuggestion) {
    setEnCours((s) => new Set(s).add(f.id_flux))
    setErreur(null)
    try {
      if (f.isSubscribed) await unsubscribeFlux(f.id_flux)
      else await subscribeToFlux(f.id_flux)
      setCatalogue((l) => l?.map((x) => (x.id_flux === f.id_flux ? { ...x, isSubscribed: !f.isSubscribed } : x)) ?? null)
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnCours((s) => {
        const n = new Set(s)
        n.delete(f.id_flux)
        return n
      })
    }
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label="Portée des sources" className="-mx-5 flex gap-6 overflow-x-auto border-b border-ligne px-5 [scrollbar-width:none]">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={actif === o.id}
            onClick={() => setOnglet(o.id)}
            className={cn(
              "min-h-11 shrink-0 cursor-pointer pb-2.5 ty-call whitespace-nowrap",
              actif === o.id ? "font-semibold text-pri shadow-[inset_0_-2px_0_var(--color-pri)]" : "text-encre2"
            )}
          >
            {o.label}
            {catalogue && <span className="ml-1.5 ty-foot text-encre3">{parOnglet[o.id].length}</span>}
          </button>
        ))}
      </div>

      {erreur && (
        <div className="mt-3">
          <Message>{erreur}</Message>
        </div>
      )}

      <div role="tabpanel">
        {!catalogue ? (
          <div className="flex justify-center py-16 text-encre3">
            <Spinner className="size-6" />
          </div>
        ) : liste.length === 0 ? (
          <p className="py-10 ty-sub text-encre2">
            {actif === "tout"
              ? "Le catalogue est vide pour l’instant. Tu pourras ajouter tes propres sources depuis l’app."
              : "Aucune source du catalogue ne couvre encore cette zone. Regarde dans « Tout »."}
          </p>
        ) : (
          <ul>
            {liste.map((f, i) => {
              const occupe = enCours.has(f.id_flux)
              return (
                <li key={f.id_flux} className="flex min-h-[68px] items-center gap-3 border-b border-ligne py-2">
                  <Pastille nom={f.nom} logo={f.logo} couleur={PASTILLES[i % 3]} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate ty-hl">{f.nom}</p>
                    <p className="truncate ty-foot text-encre2">
                      {[f.ville || f.region || f.pays, domaine(f.url_site) ?? domaine(f.lien_rss)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void basculer(f)}
                    disabled={occupe}
                    aria-pressed={f.isSubscribed}
                    aria-label={`${f.isSubscribed ? "Ne plus suivre" : "Suivre"} ${f.nom}`}
                    className={cn(
                      "relative flex h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full px-4 ty-sub font-semibold transition-colors before:absolute before:-inset-y-1.5 before:inset-x-0",
                      f.isSubscribed ? "bg-pri12 text-pri" : "bg-pri text-surpri"
                    )}
                  >
                    {occupe ? <Spinner className="size-3.5" /> : f.isSubscribed && <Check className="size-3.5" strokeWidth={2.6} />}
                    {f.isSubscribed ? "Suivi" : "Suivre"}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
