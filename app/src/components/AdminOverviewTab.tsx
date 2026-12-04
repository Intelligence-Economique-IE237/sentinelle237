import { useEffect, useMemo, useState } from "react"
import { ArrowUpRight, ChevronDown, FileText, Rss, ShieldCheck, Sparkles, Stethoscope } from "lucide-react"
import { getAdminStats, getUsers, type AdminStats } from "@/lib/api/admin"
import type { AdminUser } from "@/lib/api/types"
import { MSegmented, MSkeleton } from "@/components/mira/mira"
import { cn } from "@/lib/utils"
import type { AdminView } from "@/pages/Admin"

interface AdminOverviewTabProps {
  pseudo?: string
  onNavigate?: (view: AdminView) => void
}

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0)
const trend = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : now > 0 ? 100 : 0)
const nf = (n: number) => n.toLocaleString("fr-FR")

/**
 * Vue d'ensemble de l'admin (V2, modèle sombre « Resq.io ») :
 * bienvenue + pastilles de taux, gros chiffres, état de la collecte et courbes,
 * carte bleue de recommandation, flux en panne, sources et assistant.
 */
export function AdminOverviewTab({ pseudo, onNavigate }: AdminOverviewTabProps) {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [range, setRange] = useState<"30" | "14" | "7">("30")
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    getAdminStats()
      .then((s) => !cancelled && setStats(s))
      .catch(() => {})
    getUsers({ page: 1, limit: 100 })
      .then((r) => !cancelled && setUsers(r.users))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const verified = users.filter((u) => u.verified).length
  const admins = users.filter((u) => u.role === "admin").length
  const f = stats?.flux
  const loading = !stats

  const series = useMemo(() => {
    if (!stats) return null
    const n = Number(range)
    return { articles: stats.articlesParJour.slice(-n), reactions: stats.reactionsParJour.slice(-n) }
  }, [stats, range])

  return (
    <>
      {/* Bienvenue + gros chiffres */}
      <section className="flex flex-col gap-7 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-[30px] leading-tight font-medium tracking-[-0.02em] sm:text-[34px]">
            Bienvenue{pseudo ? ", " : ""}
            {pseudo && <span className="text-m-name">{pseudo}</span>}
          </h1>
          <div className="mt-5 flex flex-wrap gap-2">
            <RatePill label="Flux en panne" value={pct(f?.enPanne ?? 0, f?.total ?? 0)} className="bg-m-pink text-white" loading={loading} />
            <RatePill label="Comptes vérifiés" value={pct(verified, users.length)} className="bg-m-ink text-m-bg" loading={!users.length} />
            <RatePill
              label="Flux à jour"
              value={pct(f?.aJour ?? 0, f?.total ?? 0)}
              className="bg-m-surface-4 text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)]"
              loading={loading}
            />
            <RatePill
              label="Administrateurs"
              value={pct(admins, users.length)}
              className="v2-stripe bg-m-surface-2 text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)]"
              loading={!users.length}
            />
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-5">
          <BigNumber
            label="Utilisateurs"
            value={stats?.users.total}
            delta={stats ? trend(stats.users.nouveaux30j, stats.users.nouveauxPrec30j) : undefined}
          />
          <BigNumber label="Flux à jour" value={f?.aJour} />
          <BigNumber
            label="Articles (24 h)"
            value={stats?.articles24h}
            delta={stats ? trend(stats.articles24h, stats.articlesVeille) : undefined}
          />
        </dl>
      </section>

      {/* Collecte + courbes / carte bleue */}
      <section className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-m-surface shadow-[var(--m-card-shadow)] md:flex-row">
          <div className="flex flex-col gap-2.5 border-m-line p-[18px] md:w-[230px] md:border-r">
            <p className="mb-1 text-[16px]">État de la collecte</p>
            <SummaryRow dot="bg-[#4d7cfe]" label="À jour (24 h)" value={f?.aJour} />
            <SummaryRow dot="bg-[#2bc48a]" label="En retard" value={f?.enRetard} />
            <SummaryRow dot="bg-m-pink" label="En panne" value={f?.enPanne} />
            <p className="mt-auto pt-3 text-[11px] leading-[1.5] text-m-soft">
              Un flux est <span className="text-m-ink">en panne</span> s’il n’a pas été collecté depuis 3 jours.
            </p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col p-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[16px]">Articles collectés</p>
              <MSegmented
                value={range}
                onChange={setRange}
                items={[
                  { value: "30", label: "30 jours" },
                  { value: "14", label: "14 jours" },
                  { value: "7", label: "7 jours" },
                ]}
                itemClassName="h-8 px-3.5 text-[12px]"
              />
            </div>
            <div className="mt-3 flex gap-4 text-[12px] text-m-soft">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#5b6cf0]" /> Articles
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-m-pink" /> Réactions des lecteurs
              </span>
            </div>
            {series ? <LineChart a={series.articles} b={series.reactions} /> : <MSkeleton className="mt-4 h-[200px] w-full" />}
          </div>
        </div>

        <div className="flex flex-col rounded-[20px] bg-[#3d7bfa] p-[18px] text-white">
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-semibold">Recommandation</p>
            <button
              type="button"
              onClick={() => onNavigate?.("reco")}
              aria-label="Ouvrir la recommandation"
              className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
            >
              <ArrowUpRight className="size-4" />
            </button>
          </div>
          <p className="mt-2.5 text-[13px] leading-[1.45] text-[#e4ecff]">
            Les réactions et le temps de lecture entraînent chaque nuit le modèle qui classe le fil « Pour toi ».
          </p>
          <div className="relative mt-6 h-[118px]">
            <div className="absolute top-[46px] right-0 left-1.5 flex -rotate-3 items-center justify-between rounded-[12px] bg-[#cfe0ff] px-3.5 py-3 text-[13px] text-[#1b2a55]">
              Signaux (7 j)
              <span className="rounded-full bg-[#1b1b1e] px-2.5 py-1 text-[11px] text-white tabular-nums">{stats ? nf(stats.signaux7j) : "…"}</span>
            </div>
            <div className="absolute top-0 right-2 left-0 flex -rotate-[4deg] items-center justify-between rounded-[12px] bg-white px-3.5 py-3 text-[13px] text-[#1b1b1e]">
              J’aime · Pertinent
              <span className="rounded-full bg-[#1b1b1e] px-2.5 py-1 text-[11px] text-white tabular-nums">
                {stats ? `${nf(stats.reactions7j.aime)} · ${nf(stats.reactions7j.pertinent)}` : "…"}
              </span>
            </div>
          </div>
          <p className="mt-auto pt-2 text-[12px] text-[#e4ecff]">
            Pas intéressé (7 j) : <span className="font-semibold text-white">{stats ? nf(stats.reactions7j.pas_interesse) : "…"}</span>
          </p>
        </div>
      </section>

      {/* Flux en panne / sources / assistant */}
      <section className="grid gap-3.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3.5 rounded-[20px] bg-m-surface p-[18px] shadow-[var(--m-card-shadow)]">
          <div className="flex items-center justify-between">
            <p className="text-[16px]">Flux en panne</p>
            <button
              type="button"
              onClick={() => onNavigate?.("flux")}
              className="flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] shadow-[inset_0_0_0_1px_var(--color-m-line)] hover:bg-m-surface-2"
            >
              Tous les flux <ChevronDown className="size-3.5 -rotate-90" />
            </button>
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            {loading &&
              Array.from({ length: 2 }, (_, i) => <MSkeleton key={i} className="h-[150px] rounded-[16px]" />)}
            {stats && stats.fluxEnErreur.length === 0 && (
              <p className="col-span-2 py-8 text-center text-[13px] text-m-soft">Aucun flux en panne. Tout est collecté.</p>
            )}
            {stats?.fluxEnErreur.slice(0, 2).map((flux, i) => (
              <FluxTicket key={flux.id_flux} flux={flux} offset={i === 1} now={now} />
            ))}
          </div>
        </div>

        <div className="relative min-h-[280px] overflow-hidden rounded-[20px] bg-m-surface p-[18px] shadow-[var(--m-card-shadow)]">
          <p className="text-[16px]">Sources</p>
          <Bubbles data={stats?.fluxParType ?? []} />
        </div>

        <div className="flex flex-col rounded-[20px] bg-m-surface p-[18px] shadow-[var(--m-card-shadow)]">
          <p className="text-[16px] text-m-body">Bonjour{pseudo ? `, ${pseudo}` : ""}</p>
          <p className="mt-1 text-[18px] font-semibold">Comment puis-je t’aider ?</p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
            <AssistTile icon={FileText} color="text-[#f5b82e]" label="Résumé du jour" />
            <AssistTile icon={Stethoscope} color="text-m-pink" label="Diagnostic des flux" />
            <AssistTile icon={Rss} color="text-[#4d7cfe]" label="Rapport hebdo" />
            <AssistTile icon={ShieldCheck} color="text-[#a06bf0]" label="Modération" />
          </div>
          <div className="mt-4 flex h-11 items-center gap-2 rounded-full bg-m-surface-2 px-4 shadow-[inset_0_0_0_1px_var(--color-m-line)]">
            <label htmlFor="admin-assistant" className="sr-only">
              Pose une question
            </label>
            <input
              id="admin-assistant"
              disabled
              placeholder="L’assistant arrive bientôt…"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-m-ink outline-none placeholder:text-m-soft disabled:cursor-not-allowed"
            />
            <Sparkles className="size-4 text-m-body" />
          </div>
        </div>
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ */

function RatePill({ label, value, className, loading }: { label: string; value: number; className: string; loading?: boolean }) {
  // La largeur suit le taux, comme les barres-pastilles du modèle
  const width = 76 + Math.round((Math.min(value, 100) / 100) * 90)
  return (
    <div>
      <p className="mb-2 text-[12px] text-m-body">{label}</p>
      <span
        className={cn("block rounded-full px-3 py-[7px] text-[12px] font-medium tabular-nums", className)}
        style={{ width }}
      >
        {loading ? "…" : `${value} %`}
      </span>
    </div>
  )
}

function BigNumber({ label, value, delta }: { label: string; value?: number; delta?: number }) {
  const up = (delta ?? 0) >= 0
  return (
    <div className="flex flex-col items-start sm:items-end">
      <div className="flex items-start gap-2">
        {delta !== undefined && (
          <span className={cn("mt-1.5 rounded-full bg-m-surface px-1.5 py-0.5 text-[10px] font-bold tabular-nums shadow-[var(--m-card-shadow)]", up ? "text-m-green-text" : "text-m-orange-text")}>
            {up ? "+" : "−"}
            {Math.abs(delta)} %
          </span>
        )}
        <dd className="text-[44px] leading-none font-medium tracking-[-0.03em] tabular-nums sm:text-[48px]">
          {value === undefined ? "…" : nf(value)}
        </dd>
      </div>
      <dt className="mt-1.5 text-[13px] text-m-body">{label}</dt>
    </div>
  )
}

function SummaryRow({ dot, label, value }: { dot: string; label: string; value?: number }) {
  return (
    <div className="flex items-center justify-between rounded-[12px] bg-m-surface-2 px-3 py-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--color-m-line)]">
      <span className="flex items-center gap-2">
        <span className={cn("size-2 rounded-full", dot)} /> {label}
      </span>
      <span className="rounded-full bg-m-surface-4 px-2.5 py-0.5 text-[11px] tabular-nums">{value ?? "…"}</span>
    </div>
  )
}

/** Courbes lissées (Catmull-Rom → Bézier), deux séries sur la même échelle relative. */
function LineChart({ a, b }: { a: { date: string; total: number }[]; b: { date: string; total: number }[] }) {
  const W = 600
  const H = 200
  const pad = 14
  const path = (data: { total: number }[]) => {
    const max = Math.max(1, ...data.map((d) => d.total))
    const pts = data.map((d, i) => [
      (i / Math.max(1, data.length - 1)) * W,
      H - pad - (d.total / max) * (H - pad * 2),
    ])
    if (pts.length < 2) return ""
    let dStr = `M${pts[0][0]},${pts[0][1]}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[i + 2] ?? p2
      const clampY = (y: number) => Math.min(H - pad, Math.max(pad, y))
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, clampY(p1[1] + (p2[1] - p0[1]) / 6)]
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, clampY(p2[1] - (p3[1] - p1[1]) / 6)]
      dStr += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`
    }
    return dStr
  }
  const ticks = a.filter((_, i) => i % Math.ceil(a.length / 5) === 0)
  const totalA = a.reduce((s, d) => s + d.total, 0)
  const totalB = b.reduce((s, d) => s + d.total, 0)
  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-[220px] w-full" role="img" aria-label={`${totalA} articles et ${totalB} réactions sur la période`}>
        {ticks.map((t) => {
          const x = (a.indexOf(t) / Math.max(1, a.length - 1)) * W
          return (
            <g key={t.date}>
              <line x1={x} y1={0} x2={x} y2={H} stroke="var(--color-m-line)" />
              <text x={Math.min(Math.max(x, 18), W - 18)} y={H + 18} textAnchor="middle" fontSize="11" fill="#8b8b93">
                {new Date(t.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
              </text>
            </g>
          )
        })}
        <path d={path(a)} fill="none" stroke="#5b6cf0" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
        <path d={path(b)} fill="none" stroke="#e8467c" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="sr-only">
        {totalA} articles collectés et {totalB} réactions sur la période.
      </figcaption>
    </figure>
  )
}

function FluxTicket({ flux, offset, now }: { flux: AdminStats["fluxEnErreur"][number]; offset: boolean; now: number }) {
  const since = flux.last_crawled_at
    ? `${Math.round((now - new Date(flux.last_crawled_at).getTime()) / 86400000)} j`
    : "jamais"
  let host = flux.lien_rss
  try {
    host = new URL(flux.lien_rss).hostname
  } catch {
    // URL invalide : on garde le lien brut
  }
  return (
    <div className={cn("flex min-w-0 flex-col rounded-[16px] bg-m-surface-2 p-3.5 shadow-[inset_0_0_0_1px_var(--color-m-line)]", offset && "sm:translate-y-3")}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn("rounded-full px-3 py-1 text-[12px]", flux.last_crawled_at ? "bg-m-ink text-m-bg" : "bg-[#5b5bf0] text-white")}>
          {flux.last_crawled_at ? "En panne" : "Jamais collecté"}
        </span>
        <span className="text-right text-[11px] text-m-body">
          {flux.type.toUpperCase()}
          <br />
          {since}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 text-[13px] leading-[1.45]">{flux.nom}</p>
      <p className="mt-auto truncate pt-3 text-[11px] text-m-soft">{host}</p>
    </div>
  )
}

const BUBBLE_STYLES = [
  "left-2 top-[70px] size-[136px] bg-m-pink text-white",
  "left-[124px] top-[44px] size-[80px] v2-stripe bg-m-surface-4 text-m-ink",
  "left-[128px] top-[136px] size-[104px] bg-[#4d4df0] text-white",
]

function Bubbles({ data }: { data: { type: string; total: number }[] }) {
  const total = data.reduce((s, d) => s + d.total, 0)
  const sorted = [...data].sort((x, y) => y.total - x.total).slice(0, 3)
  if (!total) return <MSkeleton className="mt-6 h-[200px] w-full rounded-[16px]" />
  return (
    <div className="relative mx-auto h-[240px] w-[240px]">
      {sorted.map((d, i) => (
        <div key={d.type} className={cn("absolute flex flex-col items-center justify-center rounded-full", BUBBLE_STYLES[i])}>
          <span className={cn(i === 0 ? "text-[28px]" : i === 1 ? "text-[17px]" : "text-[22px]", "tabular-nums")}>{pct(d.total, total)} %</span>
          <span className="text-[11px] opacity-80">{d.type.toUpperCase()}</span>
        </div>
      ))}
    </div>
  )
}

function AssistTile({ icon: Icon, color, label }: { icon: typeof Rss; color: string; label: string }) {
  return (
    <span className="flex items-center gap-2 rounded-[10px] bg-m-surface-2 px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--color-m-line)]">
      <Icon className={cn("size-4 shrink-0", color)} />
      {label}
    </span>
  )
}
