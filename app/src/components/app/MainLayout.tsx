import { useEffect, useRef } from "react"
import type React from "react"
import { useNavigate } from "react-router-dom"
import { WifiOff } from "lucide-react"
import { useGuide } from "@/components/guide/guide-context"
import { useScrollReveal } from "@/hooks/useScrollReveal"
import { useOnline } from "@/lib/pwa"
import { BarreOnglets } from "@/components/v3/BarreOnglets"
import { BarreLaterale } from "@/components/v3/BarreLaterale"
import { BarreNav } from "@/components/v3/ui"
import { useMainNavigation, type ActiveNav, type NavCounts, type SelectedView } from "./navigation"

interface MainLayoutProps {
  active: ActiveNav
  /**
   * En-tête mobile (maquette V3) : « aucun » quand l'écran dessine le sien (Accueil, Explorer, Profil),
   * sinon une barre avec retour et titre (par défaut, titre de la vue).
   */
  mobileEntete?: "aucun" | { titre?: string; retour?: string }
  /** Fourni par Dashboard pour changer de vue sans changer de page. */
  onSelectView?: (view: SelectedView) => void
  counts?: NavCounts
  /** Largeur du contenu sur ordinateur : « large » pour les écrans à deux colonnes (accueil). */
  largeur?: "normale" | "large"
  children: React.ReactNode
}

/**
 * Coque de l'app V3 : onglets du bas sur mobile, barre latérale sur ordinateur (modèle Bace).
 */
export function MainLayout({ active, onSelectView, counts, mobileEntete, largeur = "normale", children }: MainLayoutProps) {
  const go = useMainNavigation(onSelectView)
  const navigate = useNavigate()
  const { registerDrawer } = useGuide()
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollReveal(rootRef)

  // Plus de tiroir dans la V3 : la visite guidée n'a rien à ouvrir
  useEffect(() => registerDrawer(() => {}), [registerDrawer])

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

  return (
    <div ref={rootRef} className="relative isolate min-h-svh bg-fond text-encre antialiased lg:flex">
      <BarreLaterale active={active} counts={counts} go={go} className="hidden lg:flex" />

      <div className="min-w-0 flex-1">
        <div
          className={
            "mx-auto flex w-full flex-col gap-6 px-5 pt-[max(env(safe-area-inset-top),12px)] pb-[calc(83px+24px+env(safe-area-inset-bottom))] sm:px-6 md:px-8 lg:px-10 lg:pt-8 lg:pb-12 " +
            (largeur === "large" ? "max-w-[1600px]" : "max-w-[1400px]")
          }
        >
          {/* En-tête mobile V3 : barre de retour et titre (les écrans V3 dessinent le leur) */}
          {mobileEntete !== "aucun" && (
            <div className="-mb-2 lg:hidden">
              <BarreNav
                titre={mobileEntete?.titre}
                onRetour={() => (window.history.length > 1 ? navigate(-1) : navigate(mobileEntete?.retour ?? "/profil"))}
                className="mt-2"
              />
            </div>
          )}

          <OfflineBanner />

          <main className="flex min-w-0 flex-col gap-6">{children}</main>
        </div>
      </div>

      {/* Onglets du bas (mobile / tablette) */}
      <BarreOnglets className="lg:hidden" />
    </div>
  )
}

function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="flex items-center gap-3 rounded-[12px] bg-groupe px-4 py-3 ty-sub text-encre">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      Tu es hors ligne. Les articles déjà chargés restent lisibles ; le reste se mettra à jour au retour de la connexion.
    </div>
  )
}
