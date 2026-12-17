import { useRef, useState } from "react"
import { Link, Navigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, Bell, Brain, Building2, LayoutDashboard, LifeBuoy, Rss, Sparkles, Tag, Users } from "lucide-react"
import { AdminUsersTab } from "@/components/AdminUsersTab"
import { AdminFluxTab } from "@/components/AdminFluxTab"
import { AdminCategoriesTab } from "@/components/AdminCategoriesTab"
import { AdminMLTab } from "@/components/AdminMLTab"
import { AdminRecoTab } from "@/components/AdminRecoTab"
import { AdminAnnoncesTab } from "@/components/AdminAnnoncesTab"
import { AdminSupportTab } from "@/components/AdminSupportTab"
import { AdminOrganisationsTab } from "@/components/AdminOrganisationsTab"
import { AdminVueEnsemble } from "@/components/v3/AdminVueEnsemble"
import { Avatar } from "@/components/v3/Avatar"
import { useAuth } from "@/context/AuthContext"
import { useScrollReveal } from "@/hooks/useScrollReveal"
import { cn } from "@/lib/utils"

export type AdminView = "overview" | "users" | "organisations" | "flux" | "notifications" | "support" | "categories" | "reco" | "ml"

const NAV: { view: AdminView; label: string; icon: typeof LayoutDashboard }[] = [
  { view: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
  { view: "users", label: "Utilisateurs", icon: Users },
  { view: "organisations", label: "Organisations", icon: Building2 },
  { view: "flux", label: "Flux", icon: Rss },
  { view: "notifications", label: "Notifications", icon: Bell },
  { view: "support", label: "Support", icon: LifeBuoy },
  { view: "categories", label: "Catégories", icon: Tag },
  { view: "reco", label: "Recommandation", icon: Sparkles },
  { view: "ml", label: "Modèle ML", icon: Brain },
]

/** Administration V3 (maquette « Admin », modèle Bace) : barre latérale, contenu, jour et nuit. */
export default function Admin() {
  // Lien direct vers un onglet (ex. /admin?vue=support depuis une notification)
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<AdminView>(() => {
    const v = params.get("vue")
    return NAV.some((n) => n.view === v) ? (v as AdminView) : "overview"
  })
  const { user } = useAuth()
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollReveal(rootRef)

  if (user && user.role !== "admin") return <Navigate to="/" replace />

  return (
    <div ref={rootRef} className="min-h-svh bg-fond text-encre antialiased lg:flex">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-svh w-[260px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-ligne px-5 py-7 lg:flex">
        <div className="flex items-center gap-2.5 px-1">
          <span className="flex size-8 items-center justify-center rounded-[9px] bg-white ring-1 ring-ligne">
            <img src="/icons/logo-mark.png" alt="" className="h-5" />
          </span>
          <span className="ty-hl text-[19px]">
            Sentinelle<span className="font-light">237</span>
          </span>
          <span className="ml-auto rounded-full bg-pri12 px-2 ty-cap text-pri">Admin</span>
        </div>
        <nav aria-label="Administration" className="flex flex-col gap-0.5">
          {NAV.map(({ view, label, icon: Icon }) => (
            <button
              key={view}
              type="button"
              aria-current={selected === view ? "page" : undefined}
              onClick={() => setSelected(view)}
              className={cn(
                "flex min-h-10 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-left ty-sub hover:bg-groupe",
                selected === view && "bg-groupe font-medium"
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden />
              {label}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <Link to="/" className="flex min-h-10 items-center gap-3 rounded-[10px] px-3 ty-sub hover:bg-groupe">
          <ArrowLeft className="size-[18px]" strokeWidth={1.8} aria-hidden />
          Retour à l’application
        </Link>
        {user && (
          <div className="flex items-center gap-3 rounded-[12px] border border-ligne p-2.5">
            <Avatar user={user} taille={32} />
            <span className="min-w-0">
              <span className="block truncate ty-foot font-semibold">{user.pseudo}</span>
              <span className="block truncate ty-cap font-normal text-encre2">{user.mail}</span>
            </span>
          </div>
        )}
      </aside>

      <div className="min-w-0 flex-1">
        {/* En-tête et onglets (mobile, tablette) */}
        <div className="sticky top-0 z-20 border-b border-ligne bg-fond pt-[max(env(safe-area-inset-top),8px)] lg:hidden">
          <div className="flex h-11 items-center gap-3 px-5">
            <Link to="/profil" aria-label="Retour à l’application" className="flex size-11 items-center justify-center rounded-full bg-champ">
              <ArrowLeft className="size-[18px]" />
            </Link>
            <p className="flex-1 text-center ty-hl">Administration</p>
            <span className="size-11" />
          </div>
          <div role="tablist" aria-label="Administration" className="flex gap-6 overflow-x-auto px-5 [scrollbar-width:none]">
            {NAV.map(({ view, label }) => (
              <button
                key={view}
                type="button"
                role="tab"
                aria-selected={selected === view}
                onClick={() => setSelected(view)}
                className={cn(
                  "min-h-11 shrink-0 cursor-pointer pb-2 ty-call whitespace-nowrap",
                  selected === view ? "font-semibold text-pri shadow-[inset_0_-2px_0_var(--color-pri)]" : "text-encre2"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 pt-6 pb-16 sm:px-6 md:px-8 lg:px-10 lg:pt-8">
          {selected === "overview" && <AdminVueEnsemble onVoirFlux={() => setSelected("flux")} />}
          {selected === "users" && <AdminUsersTab />}
          {selected === "organisations" && <AdminOrganisationsTab />}
          {selected === "flux" && <AdminFluxTab />}
          {selected === "notifications" && <AdminAnnoncesTab />}
          {selected === "support" && <AdminSupportTab />}
          {selected === "categories" && <AdminCategoriesTab />}
          {selected === "reco" && <AdminRecoTab />}
          {selected === "ml" && <AdminMLTab />}
        </main>
      </div>
    </div>
  )
}
