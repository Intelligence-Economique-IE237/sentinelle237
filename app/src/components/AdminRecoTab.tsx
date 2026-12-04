import { useCallback, useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { toast } from "@/components/mira/toast-manager"
import { MButton, MCard, MCardHeader, MHero, MPill, MSegmented, MSkeleton, MTile } from "@/components/mira/mira"
import { ApiError } from "@/lib/api/client"
import { getRecoStats, trainReco, type RecoModeStats, type RecoStats } from "@/lib/api/reco"
import { cn } from "@/lib/utils"

const FEATURE_LABELS: Record<string, string> = {
  sim_pos: "Proximité avec les articles aimés",
  sim_neg: "Proximité avec les articles écartés",
  src_aff: "Affinité avec la source",
  cat_aff: "Affinité avec le thème",
  suivi: "Source suivie",
  epingle: "Source épinglée",
  fraicheur: "Fraîcheur",
  popularite: "Popularité chez les veilleurs",
  image: "Présence d’une image",
}

const MODE_LABELS: Record<RecoModeStats["mode"], { label: string; dot: string }> = {
  reco: { label: "Pour toi", dot: "bg-m-name" },
  reco_decouverte: { label: "Découvertes", dot: "bg-m-orange" },
  chrono: { label: "Chronologique", dot: "bg-m-soft" },
}

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)} %`)
const nf = (v: number) => v.toLocaleString("fr-FR")

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
}

/** Admin : pilotage du modèle de recommandation maison. */
export function AdminRecoTab() {
  const [jours, setJours] = useState<"7" | "14" | "30">("14")
  const [stats, setStats] = useState<RecoStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [training, setTraining] = useState(false)
  const [trainNote, setTrainNote] = useState<string | null>(null)

  const [reloadKey, setReloadKey] = useState(0)
  const load = useCallback(() => {
    setLoading(true)
    setReloadKey((k) => k + 1)
  }, [])

  useEffect(() => {
    let alive = true
    getRecoStats(Number(jours))
      .then((s) => {
        if (!alive) return
        setStats(s)
        setError(null)
      })
      .catch((err) => alive && setError(err instanceof ApiError ? err.message : "Statistiques indisponibles"))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [jours, reloadKey])

  async function handleTrain() {
    setTraining(true)
    setTrainNote(null)
    try {
      const res = await trainReco()
      if (res.statut === "entraine") {
        const auc = res.metriques?.auc
        setTrainNote(
          res.actif
            ? `Modèle ${res.version} activé${auc ? ` · AUC ${auc.toFixed(2)}` : ""}.`
            : `Modèle ${res.version} entraîné mais pas activé : il ne fait pas mieux que le précédent.`
        )
        toast.add({ title: "Entraînement terminé", description: res.version, type: "success" })
        load()
      } else if (res.statut === "donnees_insuffisantes") {
        setTrainNote(
          `Pas encore assez de signaux : ${nf(res.n_exemples ?? 0)} / ${nf(res.minimum?.exemples ?? 0)} exemples ` +
            `(${nf(res.n_positifs ?? 0)} positifs, ${nf(res.n_negatifs ?? 0)} négatifs, ${res.minimum?.par_classe ?? 0} minimum chacun). ` +
            `Les poids par défaut restent actifs.`
        )
      } else {
        setTrainNote("Un entraînement est déjà en cours.")
      }
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Entraînement impossible", type: "error" })
    } finally {
      setTraining(false)
    }
  }

  const reco = stats?.par_mode.find((m) => m.mode === "reco")
  const chrono = stats?.par_mode.find((m) => m.mode === "chrono")
  const couverture = stats ? stats.couverture.encodes_30j / Math.max(1, stats.couverture.articles_30j) : 0
  const lastTraining = stats?.historique.find((h) => h.actif)

  return (
    <>
      <MHero
        title="Recommandation."
        subtitle="Le modèle maison qui classe le fil « Pour toi » : il tourne sur nos serveurs et apprend des réactions des veilleurs."
        stats={
          stats
            ? [
                { value: pct(reco?.taux_positif), label: "Engagement Pour toi", dot: "bg-m-name" },
                { value: pct(chrono?.taux_positif), label: "Engagement chrono", dot: "bg-m-soft" },
                { value: nf(stats.veilleurs_actifs_30j), label: "Veilleurs actifs (30 j)", dot: "bg-m-green" },
              ]
            : undefined
        }
      />

      {error && (
        <MCard className="items-start gap-4">
          <MCardHeader title="Service de recommandation injoignable" subtitle={error} />
          <p className="text-[13px] text-m-soft">
            Le fil « Pour toi » reste disponible en ordre chronologique. Vérifie que le service <code>reco</code> tourne dans
            Coolify et que <code>RECO_URL</code> et <code>RECO_TOKEN</code> sont renseignés dans l’API.
          </p>
          <MButton variant="white" onClick={load}>
            <RefreshCw /> Réessayer
          </MButton>
        </MCard>
      )}

      {!error && (
        <div className="grid gap-[18px] lg:grid-cols-12">
          {/* Engagement */}
          <MCard className="lg:col-span-7">
            <MCardHeader
              title="Engagement : Pour toi ou chronologique"
              subtitle="Part de réactions positives (J’aime, Pertinent, partage, lecture longue) parmi les articles jugés."
              action={
                <MSegmented
                  value={jours}
                  onChange={setJours}
                  items={[
                    { value: "7", label: "7 j" },
                    { value: "14", label: "14 j" },
                    { value: "30", label: "30 j" },
                  ]}
                  itemClassName="h-8 px-3 text-[12px]"
                />
              }
            />
            {loading && !stats ? (
              <MSkeleton className="mt-6 h-56 rounded-[16px]" />
            ) : stats && stats.par_mode.length > 0 ? (
              <>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {(["reco", "reco_decouverte", "chrono"] as const).map((mode) => {
                    const m = stats.par_mode.find((x) => x.mode === mode)
                    return (
                      <MTile key={mode}>
                        <span className="flex items-center gap-2 text-[13px] text-m-body">
                          <span className={cn("size-2 rounded-full", MODE_LABELS[mode].dot)} /> {MODE_LABELS[mode].label}
                        </span>
                        <span className="mt-2 text-[32px] leading-none font-medium tracking-[-0.03em] tabular-nums">
                          {pct(m?.taux_positif)}
                        </span>
                        <span className="mt-2 text-[12px] text-m-soft">
                          {m ? `${nf(m.signaux)} signaux · ${m.lecture_moy_ms ? `${Math.round(m.lecture_moy_ms / 1000)} s de lecture` : "—"}` : "Aucun signal"}
                        </span>
                      </MTile>
                    )
                  })}
                </div>
                <DailyChart data={stats.par_jour} />
              </>
            ) : (
              <p className="mt-6 text-[14px] text-m-soft">Pas encore de signaux sur la période.</p>
            )}
          </MCard>

          {/* Modèle actif */}
          <MCard tone="dark" className="lg:col-span-5">
            <MCardHeader
              dark
              title="Modèle actif"
              subtitle="Ré-entraîné chaque nuit à 3 h 30 sur les signaux des veilleurs. Un nouveau modèle n’est activé que s’il fait au moins aussi bien."
              action={
                <MPill tone="glass" className="h-7 px-3 text-[12px] font-medium">
                  {stats?.modele.entraine ? "Entraîné" : "Poids par défaut"}
                </MPill>
              }
            />
            <div className="mt-6 flex flex-col gap-4">
              <p className="text-[40px] leading-none font-semibold tracking-[-0.02em] tabular-nums sm:text-[48px]">
                {stats ? stats.modele.version : "…"}
              </p>
              {lastTraining ? (
                <dl className="grid grid-cols-3 gap-3 text-white/80">
                  <div>
                    <dt className="text-[12px] text-white/60">AUC</dt>
                    <dd className="text-[18px] font-semibold text-white tabular-nums">
                      {lastTraining.metriques.auc?.toFixed(2) ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-white/60">Par défaut</dt>
                    <dd className="text-[18px] font-semibold text-white tabular-nums">
                      {lastTraining.metriques.auc_par_defaut?.toFixed(2) ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-white/60">Exemples</dt>
                    <dd className="text-[18px] font-semibold text-white tabular-nums">{nf(lastTraining.n_exemples)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-[13px] text-white/70">
                  Tant qu’il n’y a pas assez de signaux ({stats?.seuils.min_exemples ?? 150} exemples minimum), le fil utilise des
                  poids réglés à la main.
                </p>
              )}
              {trainNote && <p className="rounded-[12px] bg-white/10 px-3 py-2.5 text-[13px] text-white">{trainNote}</p>}
              <MButton
                variant="white"
                onClick={handleTrain}
                disabled={training || !!error}
                className="w-full bg-white text-[#111] hover:bg-white/90"
              >
                <RefreshCw className={cn(training && "animate-spin")} />
                {training ? "Entraînement en cours…" : "Réentraîner maintenant"}
              </MButton>
            </div>
          </MCard>

          {/* Poids */}
          <MCard className="lg:col-span-7">
            <MCardHeader
              title="Ce qui compte pour le modèle"
              subtitle="Poids appris : à droite, ce qui fait remonter un article ; à gauche, ce qui le fait descendre."
            />
            {stats ? <WeightBars weights={stats.modele.poids} /> : <MSkeleton className="mt-6 h-64 rounded-[16px]" />}
          </MCard>

          {/* Historique + couverture */}
          <MCard className="lg:col-span-5">
            <MCardHeader title="Entraînements et données" subtitle={stats ? `Encodeur : ${stats.modele.encodeur}` : undefined} />
            {stats && (
              <div className="mt-5 flex flex-col gap-5">
                <div>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="text-m-body">Articles encodés (30 j)</span>
                    <span className="tabular-nums">
                      {nf(stats.couverture.encodes_30j)} / {nf(stats.couverture.articles_30j)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-m-surface-3">
                    <div className="h-full rounded-full bg-m-green" style={{ width: `${Math.round(couverture * 100)}%` }} />
                  </div>
                </div>
                <ul className="flex flex-col gap-2">
                  {stats.historique.length === 0 && <li className="text-[13px] text-m-soft">Aucun entraînement pour l’instant.</li>}
                  {stats.historique.map((h) => (
                    <li
                      key={h.version + h.entraine_at}
                      className="flex items-center justify-between gap-3 rounded-[12px] bg-m-surface-2 px-3 py-2.5 text-[13px]"
                    >
                      <span className="min-w-0">
                        <span className="font-semibold">{h.version}</span>
                        <span className="ml-2 text-m-soft">{formatDate(h.entraine_at)}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="text-m-soft">AUC {h.metriques.auc?.toFixed(2) ?? "—"}</span>
                        {h.actif && <MPill tone="lime">Actif</MPill>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </MCard>
        </div>
      )}
    </>
  )
}

function WeightBars({ weights }: { weights: Record<string, number> }) {
  const entries = Object.entries(weights).sort((a, b) => b[1] - a[1])
  const max = Math.max(0.01, ...entries.map(([, v]) => Math.abs(v)))
  return (
    <ul className="mt-6 flex flex-col gap-2.5">
      {entries.map(([key, v]) => (
        <li key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_3.2rem] items-center gap-3 text-[13px]">
          <span className="truncate text-m-body">{FEATURE_LABELS[key] ?? key}</span>
          <span className="relative h-2 rounded-full bg-m-surface-3">
            <span className="absolute top-[-3px] bottom-[-3px] left-1/2 w-px bg-m-line" />
            <span
              className={cn("absolute top-0 h-full rounded-full", v >= 0 ? "left-1/2 bg-m-green" : "right-1/2 bg-m-orange")}
              style={{ width: `${(Math.abs(v) / max) * 50}%` }}
            />
          </span>
          <span className={cn("text-right tabular-nums", v >= 0 ? "text-m-green-text" : "text-m-orange-text")}>
            {v >= 0 ? "+" : "−"}
            {Math.abs(v).toFixed(2)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function DailyChart({ data }: { data: RecoStats["par_jour"] }) {
  const days = [...new Set(data.map((d) => d.jour))].sort()
  if (days.length < 2) return null
  const W = 600
  const H = 150
  const pad = 10
  const serie = (mode: "reco" | "chrono") =>
    days.map((j) => data.find((d) => d.jour === j && d.mode === mode)?.taux_positif ?? null)
  const toPath = (vals: (number | null)[]) =>
    vals
      .map((v, i) => (v === null ? null : [(i / (days.length - 1)) * W, H - pad - v * (H - pad * 2)]))
      .reduce<string>((acc, p, i, arr) => {
        if (!p) return acc
        const move = i === 0 || !arr[i - 1]
        return `${acc}${move ? " M" : " L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`
      }, "")
  const ticks = days.filter((_, i) => i % Math.ceil(days.length / 5) === 0)
  return (
    <figure className="mt-6">
      <figcaption className="mb-2 flex items-center gap-4 text-[12px] text-m-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-m-name" /> Pour toi
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-m-soft" /> Chronologique
        </span>
        <span className="ml-auto">Engagement par jour</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 20}`} className="h-[170px] w-full" role="img" aria-label="Engagement quotidien, Pour toi et chronologique">
        {[0, 0.5, 1].map((y) => (
          <g key={y}>
            <line x1={0} x2={W} y1={H - pad - y * (H - pad * 2)} y2={H - pad - y * (H - pad * 2)} stroke="var(--color-m-line)" />
            <text x={W} y={H - pad - y * (H - pad * 2) + (y === 1 ? 12 : -4)} textAnchor="end" fontSize="10" fill="var(--color-m-soft)">
              {Math.round(y * 100)} %
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text
            key={t}
            x={Math.min(Math.max((days.indexOf(t) / (days.length - 1)) * W, 16), W - 16)}
            y={H + 16}
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-m-soft)"
          >
            {new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
          </text>
        ))}
        <path d={toPath(serie("chrono"))} fill="none" stroke="var(--color-m-soft)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={toPath(serie("reco"))} fill="none" stroke="var(--color-m-name)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  )
}
