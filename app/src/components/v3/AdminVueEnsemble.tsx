/**
 * Admin · vue d'ensemble (maquette V3, modèle Bace) : période, 4 chiffres clés, articles collectés
 * par jour, flux à surveiller, derniers inscrits ; à droite, la recommandation.
 */
import { useEffect, useMemo, useState } from "react"
import { getEtatCauriAdmin, type EtatCauriAdmin } from "@/lib/api/cauri"
import { ameliorerMedias, etatMedias, getAdminStats, getUsers, type AdminStats, type EtatMedias } from "@/lib/api/admin"
import { getRecoStats, type RecoStats } from "@/lib/api/reco"
import type { AdminUser } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { Avatar } from "./Avatar"

type Periode = 7 | 14 | 30
const nf = (n: number) => n.toLocaleString("fr-FR")
const somme = (l: { total: number }[]) => l.reduce((s, x) => s + x.total, 0)

function evolution(maintenant: number, avant: number) {
  if (avant <= 0) return maintenant > 0 ? "nouveau" : "stable"
  const p = Math.round(((maintenant - avant) / avant) * 100)
  return `${p > 0 ? "+" : ""}${p} % vs période précédente`
}

export function AdminVueEnsemble({ onVoirFlux }: { onVoirFlux: () => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [reco, setReco] = useState<RecoStats | null>(null)
  const [inscrits, setInscrits] = useState<AdminUser[] | null>(null)
  const [periode, setPeriode] = useState<Periode>(30)
  const [maintenant] = useState(() => Date.now())
  const [medias, setMedias] = useState<EtatMedias>(null)
  const [cauri, setCauri] = useState<EtatCauriAdmin | null>(null)

  // Suivi du rattrapage des images tant qu'il tourne
  useEffect(() => {
    if (!medias || medias.termine) return
    const t = window.setInterval(() => etatMedias().then(setMedias).catch(() => undefined), 4000)
    return () => window.clearInterval(t)
  }, [medias])

  useEffect(() => {
    let annule = false
    getAdminStats().then((s) => !annule && setStats(s)).catch(() => undefined)
    getRecoStats(30).then((r) => !annule && setReco(r)).catch(() => undefined)
    getEtatCauriAdmin().then((c) => !annule && setCauri(c)).catch(() => undefined)
    getUsers({ page: 1, limit: 100 })
      .then((r) => !annule && setInscrits([...r.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)))
      .catch(() => !annule && setInscrits([]))
    return () => {
      annule = true
    }
  }, [])

  const serie = useMemo(() => stats?.articlesParJour.slice(-periode) ?? [], [stats, periode])
  const precedente = useMemo(() => stats?.articlesParJour.slice(-2 * periode, -periode) ?? [], [stats, periode])
  const max = Math.max(1, ...serie.map((d) => d.total))

  const kpis = stats
    ? [
        { label: "Veilleurs inscrits", valeur: nf(stats.users.total), note: `${nf(stats.users.nouveaux30j)} nouveaux sur 30 jours` },
        { label: `Articles collectés · ${periode} j`, valeur: nf(somme(serie)), note: precedente.length ? evolution(somme(serie), somme(precedente)) : "" },
        {
          label: "Flux à jour",
          valeur: `${nf(stats.flux.aJour)} / ${nf(stats.flux.total)}`,
          note: stats.flux.enPanne ? `${nf(stats.flux.enPanne)} en erreur` : "Aucun flux en erreur",
          alerte: stats.flux.enPanne > 0,
        },
        { label: "Signaux de lecture · 7 j", valeur: nf(stats.signaux7j), note: `${nf(stats.reactions7j.aime + stats.reactions7j.pertinent)} réactions positives` },
      ]
    : null

  const surveiller = useMemo(() => {
    if (!stats) return []
    return stats.fluxEnErreur.slice(0, 5).map((f) => {
      const jours = f.last_crawled_at ? Math.round((maintenant - new Date(f.last_crawled_at).getTime()) / 86_400_000) : null
      return { id: f.id_flux, nom: f.nom, etat: jours === null ? "Jamais collecté" : `Aucune collecte depuis ${jours} jour${jours > 1 ? "s" : ""}`, grave: jours === null || jours >= 2 }
    })
  }, [stats, maintenant])

  const modes = reco?.par_mode ?? []
  const libelles: Record<string, string> = { reco: "Pour toi", reco_decouverte: "Découvertes", chrono: "Chronologique" }

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-10">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="flex-1 ty-lt">Vue d’ensemble</h1>
          <div role="radiogroup" aria-label="Période" className="grid grid-cols-3 rounded-[10px] bg-groupe p-0.5">
            {([7, 14, 30] as Periode[]).map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={periode === p}
                onClick={() => setPeriode(p)}
                className={cn("h-8 cursor-pointer rounded-[8px] px-4 ty-sub", periode === p && "bg-fond font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]")}
              >
                {p} jours
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-ligne py-6 lg:grid-cols-4">
          {(kpis ?? Array.from({ length: 4 }, () => null)).map((k, i) => (
            <div key={i} className={cn(i > 0 && "lg:border-l lg:border-ligne lg:pl-6")}>
              {k ? (
                <>
                  <p className="ty-foot text-encre2">{k.label}</p>
                  <p className="mt-1 ty-t1 tabular-nums">{k.valeur}</p>
                  <p className={cn("mt-0.5 ty-cap font-normal", k.alerte ? "text-err" : "text-encre2")}>{k.note}</p>
                </>
              ) : (
                <div aria-hidden className="h-[70px] animate-pulse rounded-[8px] bg-groupe" />
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-labelledby="titre-collecte">
            <h2 id="titre-collecte" className="ty-t3">
              Articles collectés par jour
            </h2>
            {serie.length === 0 ? (
              <div aria-hidden className="mt-4 h-[180px] animate-pulse rounded-[12px] bg-groupe" />
            ) : (
              <>
                <div className="mt-4 flex h-[180px] items-end gap-[3px]" role="img" aria-label={`${nf(somme(serie))} articles en ${periode} jours, ${nf(serie[serie.length - 1].total)} le dernier jour`}>
                  {serie.map((d, i) => (
                    <div
                      key={d.date}
                      title={`${new Date(d.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : ${nf(d.total)}`}
                      className={cn("min-w-0 flex-1 rounded-t-[4px]", i === serie.length - 1 ? "bg-pri" : "bg-pri25")}
                      style={{ height: `${Math.max(2, (d.total / max) * 100)}%` }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex justify-between ty-cap font-normal text-encre2">
                  {[0, Math.floor(serie.length / 2), serie.length - 1].map((i) => (
                    <span key={i}>{new Date(serie[i].date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                  ))}
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="titre-surveiller">
            <h2 id="titre-surveiller" className="ty-t3">
              Flux à surveiller
            </h2>
            {!stats ? (
              <div aria-hidden className="mt-4 h-[180px] animate-pulse rounded-[12px] bg-groupe" />
            ) : surveiller.length === 0 ? (
              <p className="mt-3 ty-sub text-encre2">Tous les flux ont été collectés récemment.</p>
            ) : (
              <ul className="mt-2">
                {surveiller.map((f) => (
                  <li key={f.id} className="flex min-h-14 items-center gap-3 border-b border-ligne py-2">
                    <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", f.grave ? "bg-err" : "bg-peche")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate ty-sub font-medium">{f.nom}</span>
                      <span className="block ty-cap font-normal text-encre2">{f.etat}</span>
                    </span>
                    <button type="button" onClick={onVoirFlux} className="min-h-11 cursor-pointer ty-foot font-medium text-pri">
                      Voir
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="titre-inscrits" className="mt-8">
          <h2 id="titre-inscrits" className="ty-t3">
            Derniers inscrits
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="ty-foot text-encre2">
                  <th className="border-b border-ligne py-2 pr-4 font-medium">Nom</th>
                  <th className="border-b border-ligne py-2 pr-4 font-medium">Zone</th>
                  <th className="border-b border-ligne py-2 pr-4 font-medium">Inscrit le</th>
                  <th className="border-b border-ligne py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {(inscrits ?? []).map((u) => (
                  <tr key={u.id_user} className="ty-sub">
                    <td className="border-b border-ligne py-3 pr-4">
                      <span className="flex items-center gap-3">
                        <Avatar user={u} taille={36} />
                        <span className="min-w-0">
                          <span className="block font-medium">{u.pseudo}</span>
                          <span className="block ty-cap font-normal text-encre2">{u.mail}</span>
                        </span>
                      </span>
                    </td>
                    <td className="border-b border-ligne py-3 pr-4 text-encre2">{[u.ville, u.pays].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="border-b border-ligne py-3 pr-4 text-encre2 tabular-nums">
                      {new Date(u.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="border-b border-ligne py-3">
                      <span
                        className={cn(
                          "inline-flex h-6 items-center rounded-full px-2.5 ty-cap",
                          !u.activated ? "bg-err12 text-err" : u.verified ? "bg-sarc25 text-encre" : "bg-peche25 text-encre"
                        )}
                      >
                        {!u.activated ? "Désactivé" : u.verified ? "Actif" : "E-mail à vérifier"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {inscrits?.length === 0 && <p className="py-4 ty-sub text-encre2">Aucun compte pour l’instant.</p>}
          </div>
        </section>
      </div>

      <aside className="mt-10 border-ligne xl:mt-0 xl:border-l xl:pl-8" aria-label="Indicateurs">
        <h2 className="ty-t3">Recommandation</h2>
        <p className="mt-1 ty-foot text-encre2">Part de réactions positives, 30 jours</p>
        {!reco ? (
          <div aria-hidden className="mt-4 h-28 animate-pulse rounded-[12px] bg-groupe" />
        ) : modes.length === 0 ? (
          <p className="mt-3 ty-sub text-encre2">Pas encore assez de signaux.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {modes.map((m) => {
              const t = m.taux_positif === null ? null : Math.round(m.taux_positif * 100)
              return (
                <li key={m.mode}>
                  <div className="flex ty-sub">
                    <span className="flex-1">{libelles[m.mode] ?? m.mode}</span>
                    <span className="font-semibold tabular-nums">{t === null ? "—" : `${t} %`}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-groupe">
                    <div className={cn("h-full rounded-full", m.mode === "chrono" ? "bg-sarc" : m.mode === "reco" ? "bg-pri" : "bg-peche")} style={{ width: `${t ?? 0}%` }} />
                  </div>
                  <p className="mt-1 ty-cap font-normal text-encre2">
                    {nf(m.signaux)} signaux · {nf(m.veilleurs)} veilleur{m.veilleurs > 1 ? "s" : ""}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
        {reco && (
          <dl className="mt-6 flex flex-col gap-2 border-t border-ligne pt-4 ty-sub">
            <div className="flex">
              <dt className="flex-1 text-encre2">Modèle actif</dt>
              <dd className="font-medium">{reco.modele.entraine ? "Entraîné" : "Réglages par défaut"}</dd>
            </div>
            <div className="flex">
              <dt className="flex-1 text-encre2">Articles encodés (30 j)</dt>
              <dd className="font-medium tabular-nums">
                {nf(reco.couverture.encodes_30j)} / {nf(reco.couverture.articles_30j)}
              </dd>
            </div>
          </dl>
        )}

        <h2 className="mt-8 ty-t3">Images et logos</h2>
        <p className="mt-1 ty-sub text-encre2">
          Remplace les miniatures floues des articles des 14 derniers jours et cherche de meilleurs logos pour les sources.
        </p>
        <button
          type="button"
          disabled={Boolean(medias && !medias.termine)}
          onClick={() => void ameliorerMedias().then(setMedias).catch(() => undefined)}
          className="mt-3 flex h-11 cursor-pointer items-center rounded-full bg-pri12 px-4 ty-sub font-semibold text-pri disabled:opacity-60"
        >
          {medias && !medias.termine ? "Amélioration en cours…" : "Améliorer les images"}
        </button>
        {medias && (
          <p className="mt-2 ty-foot text-encre2" aria-live="polite">
            {medias.articles} image{medias.articles > 1 ? "s" : ""} et {medias.logos} logo{medias.logos > 1 ? "s" : ""} remplacés
            {medias.termine ? "." : " pour l’instant…"}
          </p>
        )}

        <h2 className="mt-8 ty-t3">Cauri IA</h2>
        {!cauri ? (
          <p className="mt-1 ty-sub text-encre2">État indisponible.</p>
        ) : (
          <dl className="mt-2 space-y-2 ty-sub">
            <div className="flex justify-between gap-3">
              <dt className="text-encre2">Service Ollama</dt>
              <dd className={cn("font-medium", cauri.ollama.joignable ? "text-encre" : "text-err")}>
                {cauri.ollama.joignable ? `En ligne${cauri.ollama.version ? ` · ${cauri.ollama.version}` : ""}` : "Injoignable"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-encre2">{cauri.ollama.modele}</dt>
              <dd className={cn("font-medium", cauri.ollama.modeleInstalle ? "text-encre" : "text-err")}>
                {cauri.ollama.modeleInstalle ? (cauri.ollama.charge ? "En mémoire" : "Installé") : "Non installé"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-encre2">File</dt>
              <dd className="font-medium tabular-nums">
                {cauri.enCours} en cours · {cauri.enAttente} en attente
              </dd>
            </div>
            {cauri.dureeMoyenneS != null && (
              <div className="flex justify-between gap-3">
                <dt className="text-encre2">Durée moyenne</dt>
                <dd className="font-medium tabular-nums">{Math.round(cauri.dureeMoyenneS / 6) / 10} min</dd>
              </div>
            )}
          </dl>
        )}
      </aside>
    </div>
  )
}
