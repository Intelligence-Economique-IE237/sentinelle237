import { useEffect, useRef, useState } from "react"
import { Bouton } from "@/components/v3/ui"
import { ListeSources } from "@/components/v3/ListeSources"
import { useCache } from "@/context/CacheContext"
import { getMyFluxes } from "@/lib/api/feeds"
import type { User } from "@/lib/api/types"
import { codePays, regionDeVille } from "@/lib/zones"

export type OnboardingResult = { startTour: boolean }

/** Accueil d'un nouveau compte : la presse de sa zone (ville, région, pays). */
export function Onboarding({ user, onFinish }: { user: User; onFinish: (result: OnboardingResult) => Promise<void> }) {
  const cache = useCache()
  const [suivis, setSuivis] = useState(0)
  const [fin, setFin] = useState(false)
  const titreRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titreRef.current?.focus({ preventScroll: true })
  }, [])

  async function terminer() {
    setFin(true)
    getMyFluxes()
      .then((feeds) => cache.set("feeds", feeds))
      .catch(() => undefined)
    try {
      await onFinish({ startTour: true })
    } finally {
      setFin(false)
    }
  }

  const region = user.region || regionDeVille(codePays(user.pays), user.ville)
  const lieu = [user.ville, region, user.pays].filter(Boolean).join(" · ")

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="onb-titre" className="fixed inset-0 z-[70] overflow-y-auto bg-fond text-encre">
      <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))] md:pt-12">
        <div className="mt-2 flex h-11 items-center justify-center text-center">
          <div>
            <p className="ty-hl">Tes sources</p>
            {lieu && <p className="ty-cap font-normal text-encre2">{lieu}</p>}
          </div>
        </div>
        <h1 id="onb-titre" ref={titreRef} tabIndex={-1} className="mt-6 ty-t1 outline-none">
          La presse de ta zone
        </h1>
        <p className="mt-2 ty-sub text-encre2">Classée selon ta ville, ta région et ton pays. Suis celles qui t’intéressent.</p>

        <ListeSources user={user} onSuivisChange={setSuivis} className="mt-4 flex-1" />

        <div className="sticky bottom-0 -mx-5 bg-fond px-5 pt-4">
          <Bouton onClick={() => void terminer()} chargement={fin}>
            {suivis > 0 ? `Continuer · ${suivis} source${suivis > 1 ? "s" : ""} suivie${suivis > 1 ? "s" : ""}` : "Continuer"}
          </Bouton>
        </div>
      </div>
    </div>
  )
}
