import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowUpRight, Brain, LayoutDashboard, Rss, Tag, Users } from "lucide-react"
import { AdminOverviewTab } from "@/components/AdminOverviewTab"
import { AdminUsersTab } from "@/components/AdminUsersTab"
import { AdminFluxTab } from "@/components/AdminFluxTab"
import { AdminCategoriesTab } from "@/components/AdminCategoriesTab"
import { AdminMLTab } from "@/components/AdminMLTab"
import { MAvatar, MDock, MIconButton, MSegmented } from "@/components/mira/mira"
import { useAuth } from "@/context/AuthContext"

export type AdminView = "overview" | "users" | "flux" | "categories" | "ml"

const NAV_ITEMS: { view: AdminView; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { view: "overview", label: "Vue d'ensemble", short: "Aperçu", icon: LayoutDashboard },
  { view: "users", label: "Utilisateurs", short: "Comptes", icon: Users },
  { view: "flux", label: "Flux", short: "Flux", icon: Rss },
  { view: "categories", label: "Catégories", short: "Catégories", icon: Tag },
  { view: "ml", label: "Modèle ML", short: "ML", icon: Brain },
]

/** Panneau d'administration — V2, thème sombre (modèle « Resq.io »). */
export default function Admin() {
  const [selected, setSelected] = useState<AdminView>("overview")
  const { user } = useAuth()
  const navigate = useNavigate()

  // Le thème sombre s'applique à toute la page, y compris aux menus et boîtes de dialogue en portail
  useEffect(() => {
    const root = document.documentElement
    root.classList.add("v2-dark")
    return () => root.classList.remove("v2-dark")
  }, [])

  return (
    <div className="min-h-svh bg-m-bg font-sans text-m-ink antialiased">
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 md:pt-7 md:pb-10">
        {/* En-tête */}
        <header className="flex items-center justify-between gap-3">
          <span className="text-[20px] font-bold tracking-[-0.02em]">
            sentinelle237<span className="font-medium text-m-soft"> admin</span>
          </span>

          <MSegmented
            className="hidden lg:flex"
            value={selected}
            onChange={setSelected}
            items={NAV_ITEMS.map((i) => ({ value: i.view, label: i.label }))}
            itemClassName="h-9 px-[18px]"
          />
          <MSegmented
            className="hidden md:flex lg:hidden"
            value={selected}
            onChange={setSelected}
            items={NAV_ITEMS.map((i) => ({ value: i.view, label: i.short }))}
            itemClassName="h-9 px-3"
          />

          <div className="flex shrink-0 items-center gap-2.5">
            <MIconButton
              label="Retour à l’application"
              className="bg-m-surface text-m-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] hover:bg-m-surface-2"
              onClick={() => navigate("/")}
            >
              <ArrowUpRight />
            </MIconButton>
            <MAvatar name={user?.pseudo} className="size-11 text-[13px]" />
          </div>
        </header>

        <main className="flex flex-col gap-6">
          {selected === "overview" && <AdminOverviewTab pseudo={user?.pseudo} onNavigate={setSelected} />}
          {selected === "users" && <AdminUsersTab />}
          {selected === "flux" && <AdminFluxTab />}
          {selected === "categories" && <AdminCategoriesTab />}
          {selected === "ml" && <AdminMLTab />}
        </main>
      </div>

      {/* Dock flottant (mobile) */}
      <MDock
        className="md:hidden"
        items={NAV_ITEMS.map(({ view, label, icon }) => ({
          key: view,
          label,
          icon,
          active: view === selected,
          onClick: () => setSelected(view),
        }))}
      />
    </div>
  )
}
