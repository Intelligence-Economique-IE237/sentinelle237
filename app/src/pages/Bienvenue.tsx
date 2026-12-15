import { Navigate } from "react-router-dom"
import { BoutonLien, Marque } from "@/components/v3/ui"
import { useAuth } from "@/context/AuthContext"

/**
 * Écran d'accueil des visiteurs : fond encre, formes aux trois couleurs de la plateforme
 * (en attendant la photo d'ambiance), puis « Se connecter » / « Créer un compte ».
 */
export default function Bienvenue() {
  const { isAuthenticated, isLoading } = useAuth()
  if (!isLoading && isAuthenticated) return <Navigate to="/" replace />
  // Écran réservé au téléphone : sur ordinateur, on arrive directement sur la connexion
  if (window.matchMedia("(min-width: 1024px)").matches) return <Navigate to="/login" replace />

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#15151c] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <span className="absolute -top-16 -right-20 size-[260px] rounded-full bg-peche md:size-[420px]" />
        <span className="absolute top-[44%] -left-16 size-[180px] rounded-full bg-sarc md:size-[300px]" />
        <span className="absolute top-[58%] left-[30%] size-[140px] rounded-full bg-[#4b4ba4] md:left-[40%] md:size-[220px]" />
      </div>
      <div className="relative mx-auto flex min-h-svh w-full max-w-[440px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))]">
        <Marque inverse className="mt-4" />
        <div className="mt-16">
          <p className="ty-t2 font-light">Bienvenue sur</p>
          <h1 className="mt-1 ty-lt">Sentinelle237</h1>
          <p className="mt-3 max-w-[290px] ty-call text-white/85">
            Tes sources, ta zone et tes notes de veille, au même endroit.
          </p>
        </div>
        <div className="flex-1" />
        <div className="flex flex-col gap-3">
          <BoutonLien to="/login" className="bg-[#4b4ba4] text-white hover:bg-[#5a5ab2]">
            Se connecter
          </BoutonLien>
          <BoutonLien to="/signup" variante="inverse-contour">
            Créer un compte
          </BoutonLien>
        </div>
      </div>
    </main>
  )
}
