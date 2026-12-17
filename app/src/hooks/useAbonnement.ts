import { useCallback, useEffect, useState } from "react"
import { getAbonnement, type EtatAbonnement } from "@/lib/api/abonnement"

/** État d'abonnement du compte connecté. `premium` vaut true tant qu'on ne sait pas, pour ne pas bloquer à tort. */
export function useAbonnement() {
  const [etat, setEtat] = useState<EtatAbonnement | null>(null)
  const recharger = useCallback(async () => {
    try {
      setEtat(await getAbonnement())
    } catch {
      /* hors ligne ou API ancienne : on ne bloque rien */
    }
  }, [])
  useEffect(() => {
    let actif = true
    getAbonnement()
      .then((e) => actif && setEtat(e))
      .catch(() => undefined)
    return () => {
      actif = false
    }
  }, [])
  return { etat, premium: etat?.premium ?? true, recharger }
}
