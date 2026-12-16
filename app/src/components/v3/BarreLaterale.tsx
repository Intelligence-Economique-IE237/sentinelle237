/**
 * Barre latérale de l'app sur ordinateur (maquette « Bureau », modèle Bace) :
 * marque, carte du compte, trois groupes de navigation, puis les sources suivies.
 */
import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  Bell,
  BookmarkCheck,
  ChevronDown,
  Clapperboard,
  Clock,
  Compass,
  Download,
  FolderSearch,
  Gauge,
  HelpCircle,
  Home,
  Languages,
  LineChart,
  LogOut,
  MessageSquare,
  Rss,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react"
import { MMenu, MMenuContent, MMenuItem, MMenuSeparator, MMenuTrigger } from "@/components/mira/menu"
import { toast } from "@/components/mira/toast-manager"
import { getNonLusSupport } from "@/lib/api/support"
import { isSameView, type ActiveNav, type NavCounts } from "@/components/app/navigation"
import { useAuth } from "@/context/AuthContext"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { logoutUser } from "@/lib/api/auth"
import { getMyFluxes } from "@/lib/api/feeds"
import type { Flux } from "@/lib/api/types"
import { disablePushOnLogout } from "@/lib/push"
import { promptInstall, useInstallAvailability } from "@/lib/pwa"
import { cn } from "@/lib/utils"
import { PastilleSource } from "./articles"
import { Avatar } from "./Avatar"

type Entree = {
  label: string
  icon: typeof Home
  tour?: string
  count?: number
  actif: boolean
  onClick: () => void
}

function Groupe({ label, entrees, tour }: { label: string; entrees: Entree[]; tour?: string }) {
  return (
    <nav aria-label={label} data-tour={tour} className="flex flex-col gap-0.5">
      {entrees.map((e) => (
        <button
          key={e.label}
          type="button"
          onClick={e.onClick}
          data-tour={e.tour}
          aria-current={e.actif ? "page" : undefined}
          className={cn(
            "flex min-h-10 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-left ty-sub text-encre transition-colors hover:bg-groupe",
            e.actif && "bg-groupe font-medium"
          )}
        >
          <e.icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{e.label}</span>
          {!!e.count && e.count > 0 && (
            <span className="rounded-full bg-pri12 px-1.5 text-[11px] leading-[18px] font-semibold text-pri tabular-nums">
              {e.count > 99 ? "99+" : e.count}
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}

export function BarreLaterale({
  active,
  counts,
  go,
  className,
}: {
  active: ActiveNav
  counts?: NavCounts
  go: (view: ActiveNav) => void
  className?: string
}) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { user } = useAuth()
  // Réponses du support pas encore lues : pastille sur « Aide et support »
  const [nonLusSupport, setNonLusSupport] = useState(0)
  useEffect(() => {
    let annule = false
    const lire = () => getNonLusSupport().then((n) => !annule && setNonLusSupport(n)).catch(() => undefined)
    void lire()
    const t = window.setInterval(lire, 120_000)
    return () => {
      annule = true
      window.clearInterval(t)
    }
  }, [pathname])
  const install = useInstallAvailability()
  const [toutes, setToutes] = useState(false)
  const { data: feedsData } = useCachedFetch<Flux[]>("feeds", getMyFluxes, 2 * 60 * 1000)
  const feeds = useMemo(
    () => [...(feedsData ?? [])].sort((a, b) => Number(b.isEpingle) - Number(a.isEpingle) || a.nom.localeCompare(b.nom, "fr")),
    [feedsData]
  )

  const surAccueil = pathname === "/" || pathname === "/dashboard"
  const defilement = new URLSearchParams(search).get("mode") === "defilement"
  const vue = (v: ActiveNav) => surAccueil && !defilement && isSameView(active, v)

  async function deconnecter() {
    try {
      await disablePushOnLogout()
      await logoutUser()
    } finally {
      navigate("/bienvenue")
    }
  }

  const principal: Entree[] = [
    { label: "Accueil", icon: Home, tour: "nav-today", actif: vue({ type: "today" }), onClick: () => go({ type: "today" }) },
    { label: "Mode défilement", icon: Clapperboard, tour: "scroller-open", actif: defilement, onClick: () => navigate("/?mode=defilement") },
    { label: "À lire plus tard", icon: Clock, count: counts?.later, actif: vue({ type: "later" }), onClick: () => go({ type: "later" }) },
    { label: "Annotées", icon: BookmarkCheck, count: counts?.annotated, actif: vue({ type: "annotated" }), onClick: () => go({ type: "annotated" }) },
  ]
  const decouvrir: Entree[] = [
    { label: "Explorer", icon: Compass, tour: "nav-explorer", actif: pathname.startsWith("/explorer"), onClick: () => navigate("/explorer") },
    { label: "Alertes", icon: Bell, tour: "nav-alertes", count: counts?.alertes, actif: vue({ type: "alertes" }), onClick: () => go({ type: "alertes" }) },
    { label: "Enquêtes", icon: FolderSearch, tour: "nav-dossiers", actif: vue({ type: "dossiers" }), onClick: () => go({ type: "dossiers" }) },
    { label: "Marchés", icon: LineChart, actif: vue({ type: "marches" }), onClick: () => go({ type: "marches" }) },
    { label: "Cauri IA", icon: Sparkles, tour: "nav-cauri", actif: pathname.startsWith("/cauri"), onClick: () => navigate("/cauri") },
  ]
  const compte: Entree[] = [
    { label: "Tableau de bord", icon: Gauge, actif: pathname.startsWith("/tableau-de-bord"), onClick: () => navigate("/tableau-de-bord") },
    { label: "Recherche multilingue", icon: Languages, tour: "header-search", actif: pathname.startsWith("/recherche"), onClick: () => navigate("/recherche") },
    { label: "Réglages", icon: Settings, tour: "nav-profil", actif: pathname.startsWith("/profil") || pathname.startsWith("/account"), onClick: () => navigate("/profil") },
    {
      label: "Aide et support",
      icon: HelpCircle,
      tour: "nav-aide",
      count: nonLusSupport || undefined,
      actif: pathname.startsWith("/aide"),
      onClick: () => navigate("/aide"),
    },
  ]

  const visibles = toutes ? feeds : feeds.slice(0, 8)

  return (
    <aside
      className={cn(
        "sticky top-0 h-svh w-[280px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-ligne px-5 py-7 [scrollbar-width:thin]",
        className
      )}
    >
      <Link to="/" className="flex items-center gap-2.5 px-1">
        <span className="flex size-8 items-center justify-center rounded-[9px] bg-white ring-1 ring-ligne">
          <img src="/icons/logo-mark.png" alt="" className="h-5" />
        </span>
        <span className="ty-hl text-[19px]">
          Sentinelle<span className="font-light">237</span>
        </span>
      </Link>

      {user && (
        <MMenu>
          <MMenuTrigger
            render={
              <button
                type="button"
                data-tour="user-menu"
                className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] border border-ligne p-2.5 text-left hover:bg-groupe"
              >
                <Avatar user={user} taille={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate ty-sub font-semibold">{user.pseudo}</span>
                  <span className="block truncate ty-cap font-normal text-encre2">{user.mail}</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-encre3" aria-hidden />
              </button>
            }
          />
          <MMenuContent align="start" sideOffset={6} className="w-60">
            <MMenuItem onClick={() => navigate("/profil")}>
              <UserRound /> Mon profil
            </MMenuItem>
            <MMenuItem onClick={() => navigate("/account")}>
              <ShieldCheck /> Sécurité du compte
            </MMenuItem>
            {user.role === "admin" && (
              <MMenuItem onClick={() => navigate("/admin")}>
                <ShieldCheck /> Administration
              </MMenuItem>
            )}
            {install && install !== "ios" && (
              <MMenuItem
                onClick={async () => {
                  if (await promptInstall()) toast.add({ title: "Sentinelle237 est installée", type: "success" })
                }}
              >
                <Download /> Installer l’application
              </MMenuItem>
            )}
            <MMenuItem onClick={() => (window.location.href = "mailto:contact@iecameroun.cm?subject=Avis%20sur%20Sentinelle237")}>
              <MessageSquare /> Envoyer un avis
            </MMenuItem>
            <MMenuSeparator />
            <MMenuItem onClick={() => void deconnecter()}>
              <LogOut /> Se déconnecter
            </MMenuItem>
          </MMenuContent>
        </MMenu>
      )}

      <Groupe label="Navigation" entrees={principal} tour="nav-principale" />
      <div className="h-px bg-ligne" />
      <Groupe label="Découvrir" entrees={decouvrir} />
      <div className="h-px bg-ligne" />
      <Groupe label="Compte" entrees={compte} />

      <section aria-labelledby="titre-sources" data-tour="flux-list">
        <div className="flex items-center px-1">
          <h2 id="titre-sources" className="flex-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">
            Mes sources
          </h2>
          <Link to="/dashboard/feeds" data-tour="flux-add" className="flex min-h-9 items-center ty-foot font-medium text-pri" aria-label="Gérer mes sources">
            <Rss className="mr-1 size-3.5" aria-hidden /> Gérer
          </Link>
        </div>
        {feeds.length === 0 ? (
          <p className="mt-2 px-1 ty-foot text-encre2">Aucune source suivie pour l’instant.</p>
        ) : (
          <ul className="mt-1 flex flex-col gap-0.5">
            {visibles.map((f) => {
              const on = surAccueil && active.type === "feed" && active.feedId === f.id_flux
              return (
                <li key={f.id_flux}>
                  <button
                    type="button"
                    onClick={() => go({ type: "feed", feedId: f.id_flux, feedName: f.nom })}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2 text-left ty-foot text-encre hover:bg-groupe",
                      on && "bg-groupe font-medium"
                    )}
                  >
                    <PastilleSource nom={f.nom} logo={f.logo} className="size-6" />
                    <span className="min-w-0 flex-1 truncate">{f.nom}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {feeds.length > 8 && (
          <button type="button" onClick={() => setToutes((v) => !v)} className="mt-1 min-h-9 cursor-pointer px-2 ty-foot font-medium text-pri">
            {toutes ? "Voir moins" : `Voir les ${feeds.length} sources`}
          </button>
        )}
      </section>
    </aside>
  )
}
