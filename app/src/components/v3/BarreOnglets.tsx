import { NavLink, useLocation } from "react-router-dom"
import { Clapperboard, Compass, Home, Sparkles, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"

/** Onglets de l'app mobile (maquette V3) : Accueil, Explorer, Défilement, Cauri IA, Profil. */
const ONGLETS = [
  { to: "/", label: "Accueil", icon: Home, tour: "tab-accueil" },
  { to: "/explorer", label: "Explorer", icon: Compass, tour: "tab-explorer" },
  { to: "/?mode=defilement", label: "Défilement", icon: Clapperboard, tour: "tab-defilement" },
  { to: "/cauri", label: "Cauri IA", icon: Sparkles, tour: "tab-cauri" },
  { to: "/profil", label: "Profil", icon: UserRound, tour: "tab-profil" },
]

export function BarreOnglets({ className }: { className?: string }) {
  const { pathname, search } = useLocation()
  const defilement = new URLSearchParams(search).get("mode") === "defilement"

  function actif(to: string) {
    if (to.includes("mode=defilement")) return defilement
    if (to === "/") return !defilement && (pathname === "/" || pathname === "/dashboard")
    return pathname.startsWith(to)
  }

  return (
    <nav
      aria-label="Navigation principale"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ligne bg-fond pt-2 pb-[max(8px,env(safe-area-inset-bottom))]",
        className
      )}
    >
      {ONGLETS.map(({ to, label, icon: Icon, tour }) => {
        const on = actif(to)
        return (
          <NavLink
            key={to}
            to={to}
            data-tour={tour}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center gap-1 text-[11px] leading-[13px]",
              on ? "font-semibold text-pri" : "font-medium text-encre3"
            )}
          >
            <Icon className="size-6" strokeWidth={1.9} aria-hidden />
            {label}
          </NavLink>
        )
      })}
    </nav>
  )
}
