import { useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import { useNavigate } from "react-router-dom"
import {
  Bell,
  Bookmark,
  ChevronRight,
  Clock,
  EyeOff,
  FolderSearch,
  Gauge,
  Inbox,
  Languages,
  LineChart,
  LogOut,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  Download,
  Share,
  WifiOff,
  Search,
  ShieldCheck,
  User as UserIcon,
  X,
  Compass,
  Home,
  Clapperboard,
} from "lucide-react"
import { MMenu, MMenuContent, MMenuItem, MMenuSeparator, MMenuTrigger } from "@/components/mira/menu"
import { toast } from "@/components/mira/toast-manager"
import { useAuth } from "@/context/AuthContext"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { logoutUser } from "@/lib/api/auth"
import { disablePushOnLogout } from "@/lib/push"
import { useGuide } from "@/components/guide/guide-context"
import { getCategoriesFlux, getMyFluxes, toggleEpingle, unsubscribeFlux } from "@/lib/api/feeds"
import type { CategorieFlux, Flux } from "@/lib/api/types"
import { LayoutGrid } from "lucide-react"
import { MAvatar, MButton, MDialog, MDock, MIconButton } from "@/components/mira/mira"
import { cn } from "@/lib/utils"
import { useScrollReveal } from "@/hooks/useScrollReveal"
import { ThemeToggle } from "./ThemeToggle"
import { AddFluxDialog } from "./AddFluxDialog"
import { BrandMark } from "./BrandMark"
import { promptInstall, useInstallAvailability, useOnline } from "@/lib/pwa"
import {
  isSameView,
  useMainNavigation,
  type ActiveNav,
  type NavCounts,
  type SelectedView,
} from "./navigation"

interface MainLayoutProps {
  active: ActiveNav
  /** Fourni par Dashboard pour changer de vue sans changer de page. */
  onSelectView?: (view: SelectedView) => void
  counts?: NavCounts
  children: React.ReactNode
}

/** Onglets principaux (pilule de l'en-tête, comme dans l'admin). */
const APP_NAV: { view: ActiveNav; label: string; icon: typeof Inbox; countKey?: keyof NavCounts }[] = [
  { view: { type: "today" }, label: "Aujourd’hui", icon: Inbox, countKey: "today" },
  { view: { type: "alertes" }, label: "Alertes", icon: Bell, countKey: "alertes" },
  { view: { type: "dossiers" }, label: "Enquêtes", icon: FolderSearch, countKey: "dossiers" },
  { view: { type: "marches" }, label: "Marchés", icon: LineChart },
  { view: { type: "dashboard" }, label: "Tableau de bord", icon: Gauge },
]

/** Ma bibliothèque : listes personnelles et outils (panneau « Mes sources »). */
const LIBRARY_NAV: { view: ActiveNav; label: string; icon: typeof Inbox; countKey?: keyof NavCounts }[] = [
  { view: { type: "later" }, label: "À lire plus tard", icon: Clock, countKey: "later" },
  { view: { type: "annotated" }, label: "Annotées", icon: Bookmark, countKey: "annotated" },
  { view: { type: "recherche" }, label: "Recherche multilingue", icon: Languages },
]

/** Vues où le panneau « Mes sources » accompagne le fil sur ordinateur. */
const SOURCES_VIEWS: ActiveNav["type"][] = ["today", "feed", "later", "annotated"]

/**
 * Coque commune de l'app, au même langage que l'admin :
 * en-tête avec onglets en pilule, panneau « Mes sources », dock flottant sur mobile.
 */
export function MainLayout({ active, onSelectView, counts, children }: MainLayoutProps) {
  const go = useMainNavigation(onSelectView)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const navigate = useNavigate()
  const { registerDrawer } = useGuide()
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollReveal(rootRef)

  // La visite guidée ouvre le tiroir mobile pour montrer le menu
  useEffect(() => registerDrawer(setDrawerOpen), [registerDrawer])

  // Raccourci clavier : Ctrl/⌘ + K ouvre la recherche multilingue
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        navigate("/recherche")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [navigate])

  // Le tiroir mobile se ferme dès qu'on choisit une destination
  const goFromDrawer = (view: ActiveNav) => {
    setDrawerOpen(false)
    go(view)
  }

  const showSources = SOURCES_VIEWS.includes(active.type)
  const openScroller = () => navigate("/?mode=defilement")

  return (
    <div ref={rootRef} className="relative isolate min-h-svh bg-m-bg font-sans text-m-ink antialiased">
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 md:pt-7 lg:pb-12">
        {/* En-tête */}
        <header className="flex items-center justify-between gap-3">
          <BrandMark className="min-w-0" />
          <nav aria-label="Navigation principale" className="hidden items-center gap-0.5 rounded-full bg-m-surface p-[5px] shadow-[var(--m-card-shadow)] lg:flex">
            {APP_NAV.map((item) => {
              const isActive = isSameView(active, item.view)
              const count = item.countKey ? counts?.[item.countKey] : undefined
              return (
                <button
                  key={item.view.type}
                  type="button"
                  data-tour={`nav-${item.view.type}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => go(item.view)}
                  className={cn(
                    "flex h-9 cursor-pointer items-center gap-2 rounded-full px-[18px] text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/30",
                    isActive ? "bg-m-surface-4 text-m-ink" : "text-m-soft hover:text-m-ink"
                  )}
                >
                  {item.label}
                  {!!count && count > 0 && (
                    <span className="rounded-full bg-m-shiraz px-1.5 text-[10px] leading-[18px] font-semibold text-white tabular-nums">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <MIconButton label="Recherche multilingue (Ctrl K)" data-tour="header-search" onClick={() => navigate("/recherche")}>
              <Search />
            </MIconButton>
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <OfflineBanner />

        <div className="flex items-start gap-5">
          {showSources && (
            <aside className="sticky top-6 hidden max-h-[calc(100svh-48px)] w-[300px] shrink-0 lg:flex">
              <SourcesPanel active={active} counts={counts} onNavigate={go} />
            </aside>
          )}
          <main className="flex min-w-0 flex-1 flex-col gap-6">{children}</main>
        </div>
      </div>

      {/* Dock flottant (mobile / tablette) */}
      <MDock
        className="lg:hidden"
        items={[
          { key: "today", label: "Aujourd’hui", icon: Home, active: isSameView(active, { type: "today" }), badge: counts?.today, onClick: () => go({ type: "today" }) },
          { key: "defilement", label: "Mode défilement", icon: Clapperboard, onClick: openScroller },
          { key: "alertes", label: "Alertes", icon: Bell, active: isSameView(active, { type: "alertes" }), badge: counts?.alertes, onClick: () => go({ type: "alertes" }) },
          { key: "dossiers", label: "Enquêtes", icon: FolderSearch, active: isSameView(active, { type: "dossiers" }), onClick: () => go({ type: "dossiers" }) },
          {
            key: "plus",
            label: "Menu et sources",
            icon: LayoutGrid,
            active: drawerOpen || !["today", "alertes", "dossiers"].includes(active.type),
            onClick: () => setDrawerOpen(true),
          },
        ]}
      />

      {/* Tiroir (mobile / tablette) : navigation complète + sources */}
      <div className={cn("fixed inset-0 z-40 lg:hidden", drawerOpen ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!drawerOpen}>
        <div
          className={cn("absolute inset-0 bg-black/40 transition-opacity", drawerOpen ? "opacity-100" : "opacity-0")}
          onClick={() => setDrawerOpen(false)}
        />
        <div
          className={cn(
            "absolute top-3 bottom-3 left-3 flex w-[min(320px,calc(100vw-24px))] transition-transform duration-300 ease-out",
            drawerOpen ? "translate-x-0" : "-translate-x-[110%]"
          )}
        >
          <SourcesPanel
            active={active}
            counts={counts}
            onNavigate={goFromDrawer}
            onClose={() => setDrawerOpen(false)}
            withNav
            className="shadow-[var(--m-float-shadow)]"
          />
        </div>
      </div>
    </div>
  )
}

function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="flex items-center gap-3 rounded-[20px] bg-m-surface px-5 py-3 text-sm text-m-ink shadow-[var(--m-card-shadow)]">
      <WifiOff className="size-4 shrink-0" />
      Tu es hors ligne. Les articles déjà chargés restent consultables ; le reste se mettra à jour au retour de la connexion.
    </div>
  )
}

function UserMenu() {
  const { user } = useAuth()
  const { startTour } = useGuide()
  const navigate = useNavigate()
  const install = useInstallAvailability()
  const [iosHelpOpen, setIosHelpOpen] = useState(false)

  async function handleInstall() {
    if (install === "ios") return setIosHelpOpen(true)
    if (await promptInstall()) toast.add({ title: "Sentinelle est installée", type: "success" })
  }

  async function handleLogout() {
    try {
      await disablePushOnLogout()
      await logoutUser()
    } finally {
      navigate("/login")
    }
  }

  return (
    <>
    <MMenu>
      <MMenuTrigger
        render={
          <button
            type="button"
            aria-label="Menu du compte"
            data-tour="user-menu"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-m-ink/40"
          >
            <MAvatar name={user?.pseudo} className="size-11 text-[13px]" />
          </button>
        }
      />
      <MMenuContent align="end" sideOffset={8} className="w-56">
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-medium">{user?.pseudo}</p>
          <p className="truncate text-[12px] text-m-soft">{user?.mail}</p>
        </div>
        <MMenuSeparator />
        <MMenuItem onClick={() => navigate("/account")}>
          <UserIcon /> Mon compte
        </MMenuItem>
        <MMenuItem onClick={startTour}>
          <Compass /> Visite guidée
        </MMenuItem>
        {user?.role === "admin" && (
          <MMenuItem onClick={() => navigate("/admin")}>
            <ShieldCheck /> Administration
          </MMenuItem>
        )}
        {install && (
          <MMenuItem onClick={handleInstall}>
            <Download /> Installer l’application
          </MMenuItem>
        )}
        <MMenuSeparator />
        <MMenuItem onClick={handleLogout}>
          <LogOut /> Se déconnecter
        </MMenuItem>
      </MMenuContent>
    </MMenu>
    <MDialog
      open={iosHelpOpen}
      onOpenChange={setIosHelpOpen}
      title="Installer sur iPhone ou iPad"
      description="Safari ne propose pas de bouton d’installation automatique."
      footer={<MButton onClick={() => setIosHelpOpen(false)}>Compris</MButton>}
    >
      <ol className="flex flex-col gap-2 text-sm">
        <li className="flex items-center gap-3 rounded-2xl bg-m-surface-2 px-4 py-3">
          <span className="text-[12px] font-semibold text-m-muted">1</span>
          Touche le bouton Partager <Share className="size-4 text-m-soft" /> en bas de Safari.
        </li>
        <li className="flex items-center gap-3 rounded-2xl bg-m-surface-2 px-4 py-3">
          <span className="text-[12px] font-semibold text-m-muted">2</span>
          Choisis « Sur l’écran d’accueil », puis « Ajouter ».
        </li>
      </ol>
    </MDialog>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Panneau « Mes sources »                                             */
/* ------------------------------------------------------------------ */

function PanelRow({
  active,
  icon: Icon,
  label,
  count,
  onClick,
  tourId,
}: {
  active: boolean
  icon: typeof Inbox
  label: string
  count?: number
  onClick: () => void
  tourId?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour={tourId}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-3 text-left text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/30",
        active ? "bg-m-ink text-m-bg" : "bg-m-surface-2 text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)] hover:bg-m-surface-3"
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-m-bg" : "text-m-soft")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && count > 0 && (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
            active ? "bg-m-bg/20 text-m-bg" : "bg-m-surface-4 text-m-ink"
          )}
        >
          {count > 999 ? "999+" : count}
        </span>
      )}
    </button>
  )
}

function SourcesPanel({
  active,
  counts,
  onNavigate,
  onClose,
  withNav = false,
  className,
}: {
  active: ActiveNav
  counts?: NavCounts
  onNavigate: (view: ActiveNav) => void
  onClose?: () => void
  /** Ajoute les onglets principaux (tiroir mobile). */
  withNav?: boolean
  className?: string
}) {
  const [feedSearch, setFeedSearch] = useState("")
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [addOpen, setAddOpen] = useState(false)

  const { data: feedsData, refresh: refreshFeeds } = useCachedFetch<Flux[]>("feeds", getMyFluxes, 2 * 60 * 1000)
  const feeds = useMemo(() => feedsData ?? [], [feedsData])
  const { data: categoriesData } = useCachedFetch<CategorieFlux[]>("categories-flux", getCategoriesFlux, 30 * 60 * 1000)
  const categories = useMemo(() => categoriesData ?? [], [categoriesData])
  const categoriesById = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id_categorie, c])),
    [categories]
  )

  const groups = useMemo(() => {
    const q = feedSearch.trim().toLowerCase()
    const list = q ? feeds.filter((f) => f.nom.toLowerCase().includes(q)) : feeds
    const pinned = list.filter((f) => f.isEpingle)
    const byCategory = list
      .filter((f) => !f.isEpingle)
      .reduce<Record<string, Flux[]>>((acc, f) => {
        const label = (f.categorie_id && categoriesById[f.categorie_id]?.libelle) || "Non classé"
        ;(acc[label] ??= []).push(f)
        return acc
      }, {})
    return [
      ...(pinned.length ? [{ label: "Épinglés", pinned: true, feeds: pinned }] : []),
      ...Object.entries(byCategory).map(([label, items]) => ({ label, pinned: false, feeds: items })),
    ]
  }, [feeds, feedSearch, categoriesById])

  async function handleUnfollow(feed: Flux) {
    try {
      await unsubscribeFlux(feed.id_flux)
      await refreshFeeds()
      toast.add({ title: "Flux non suivi", description: feed.nom, type: "success" })
    } catch {
      toast.add({ title: "Erreur", description: "Impossible de te désabonner", type: "error" })
    }
  }

  async function handleTogglePin(feed: Flux) {
    try {
      await toggleEpingle(feed.id_flux, !feed.isEpingle)
      await refreshFeeds()
      toast.add({ title: feed.isEpingle ? "Flux désépinglé" : "Flux épinglé", description: feed.nom, type: "success" })
    } catch {
      toast.add({ title: "Erreur", description: "Impossible de mettre à jour l’épinglage", type: "error" })
    }
  }

  return (
    <nav
      aria-label={withNav ? "Menu" : "Mes sources"}
      className={cn("flex w-full flex-col overflow-hidden rounded-[20px] bg-m-surface p-[18px] shadow-[var(--m-card-shadow)]", className)}
    >
      {withNav && (
        <div className="mb-4 flex items-center gap-2.5">
          <BrandMark className="flex-1" />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le menu"
              className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-m-surface-2 text-m-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {withNav && (
        <div className="mb-4 flex flex-col gap-2">
          {APP_NAV.map((item) => (
            <PanelRow
              key={item.view.type}
              active={isSameView(active, item.view)}
              icon={item.icon}
              label={item.label}
              count={item.countKey ? counts?.[item.countKey] : undefined}
              onClick={() => onNavigate(item.view)}
              tourId={`nav-${item.view.type}`}
            />
          ))}
        </div>
      )}

      <p className="mb-2 text-[16px]">Ma bibliothèque</p>
      <div className="flex flex-col gap-2">
        {LIBRARY_NAV.map((item) => (
          <PanelRow
            key={item.view.type}
            active={isSameView(active, item.view)}
            icon={item.icon}
            label={item.label}
            count={item.countKey ? counts?.[item.countKey] : undefined}
            onClick={() => onNavigate(item.view)}
            tourId={`nav-${item.view.type}`}
          />
        ))}
      </div>

      {/* Flux suivis */}
      <div data-tour="flux-list" className="mt-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate({ type: "gestion" })}
          title="Gérer mes sources"
          className={cn("flex cursor-pointer items-center gap-2 text-[16px] hover:opacity-80", active.type === "gestion" && "underline underline-offset-4")}
        >
          Mes sources
          <span className="rounded-full bg-m-surface-4 px-2 py-0.5 text-[11px] tabular-nums">{feeds.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          aria-label="Ajouter un flux"
          data-tour="flux-add"
          className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-m-shiraz text-white transition hover:opacity-90"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <div className="relative mt-2.5">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-m-muted" />
        <input
          aria-label="Filtrer les flux"
          value={feedSearch}
          onChange={(e) => setFeedSearch(e.target.value)}
          placeholder="Filtrer les flux…"
          className="h-10 w-full rounded-full bg-m-surface-2 pr-3 pl-9 text-[13px] text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)] outline-none placeholder:text-m-muted focus-visible:ring-2 focus-visible:ring-m-ink/30"
        />
      </div>
      </div>

      <div className="pt-3">
        {feeds.length === 0 && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="w-full cursor-pointer rounded-[12px] bg-m-surface-2 p-4 text-left text-[13px] text-m-soft hover:bg-m-surface-3"
          >
            Aucun flux suivi pour l’instant. <span className="font-medium text-m-ink">Ajoute ta première source →</span>
          </button>
        )}
        {groups.map((group) => {
          const isOpen = feedSearch.trim() ? true : (openGroups[group.label] ?? true)
          return (
            <div key={group.label} className="mb-1.5">
              <button
                type="button"
                onClick={() => setOpenGroups((g) => ({ ...g, [group.label]: !isOpen }))}
                className="flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 text-left text-[12px] font-medium text-m-soft hover:text-m-ink"
              >
                <ChevronRight className={cn("size-3.5 transition-transform", isOpen && "rotate-90")} />
                {group.pinned && <Pin className="size-3 rotate-45" />}
                <span className="truncate">{group.label}</span>
                <span className="ml-auto text-[11px] text-m-muted tabular-nums">{group.feeds.length}</span>
              </button>
              {isOpen &&
                group.feeds.map((feed) => {
                  const view: SelectedView = { type: "feed", feedId: feed.id_flux, feedName: feed.nom }
                  const isActive = isSameView(active, view)
                  const color = feed.categorie_id ? categoriesById[feed.categorie_id]?.couleur : undefined
                  return (
                    <div key={feed.id_flux} className="group/feed relative">
                      <button
                        type="button"
                        onClick={() => onNavigate(view)}
                        aria-current={isActive ? "page" : undefined}
                        title={feed.nom}
                        className={cn(
                          "flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-full pr-9 pl-3 text-left text-[13px] transition-colors",
                          isActive ? "bg-m-surface-4 font-medium text-m-ink" : "text-m-body hover:bg-m-surface-2"
                        )}
                      >
                        {feed.logo ? (
                          <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">
                            <img src={feed.logo} alt="" className="size-4 object-contain" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                          </span>
                        ) : (
                          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color ?? "#b4b9c4" }} />
                        )}
                        <span className="min-w-0 flex-1 truncate">{feed.nom}</span>
                      </button>
                      <MMenu>
                        <MMenuTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Actions pour ${feed.nom}`}
                              className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-m-soft opacity-100 transition-opacity hover:bg-m-surface-4 hover:text-m-ink data-popup-open:opacity-100 lg:opacity-0 lg:group-hover/feed:opacity-100"
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          }
                        />
                        <MMenuContent align="end" sideOffset={4} className="w-48">
                          <MMenuItem onClick={() => handleTogglePin(feed)}>
                            {feed.isEpingle ? (
                              <>
                                <PinOff /> Désépingler
                              </>
                            ) : (
                              <>
                                <Pin className="rotate-45" /> Épingler
                              </>
                            )}
                          </MMenuItem>
                          <MMenuItem tone="danger" onClick={() => handleUnfollow(feed)}>
                            <EyeOff /> Ne plus suivre
                          </MMenuItem>
                        </MMenuContent>
                      </MMenu>
                    </div>
                  )
                })}
            </div>
          )
        })}
      </div>
      </div>

      <AddFluxDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        categories={categories}
        categoriesById={categoriesById}
        onAdded={refreshFeeds}
      />
    </nav>
  )
}
