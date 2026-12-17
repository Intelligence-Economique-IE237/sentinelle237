import { Link } from "react-router-dom"
import { ArrowRight, Clock, Lock } from "lucide-react"
import type { EtatAbonnement } from "@/lib/api/abonnement"
import { TARIFS, fcfa } from "@/lib/tarifs"

/**
 * Bandeau de Cauri : formule terminée (fonctions bloquées) ou essai qui se termine bientôt.
 * Rien ne s'affiche pour un abonné en cours ou tant que l'état n'est pas connu.
 */
export function BandeauAbonnement({ etat }: { etat: EtatAbonnement | null }) {
  if (!etat) return null
  if (!etat.premium) {
    return (
      <Link to="/abonnement" className="mt-5 flex items-start gap-3 rounded-[16px] bg-pri p-4 text-white">
        <Lock className="mt-0.5 size-5 shrink-0" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">{etat.expire ? "Ton essai est terminé" : "Cauri IA demande un abonnement"}</span>
          <span className="mt-0.5 block ty-sub text-white/85">
            Passe à Plus ({fcfa(TARIFS.plusMensuel)} par mois) pour rédiger de nouvelles notes et revues. Tes anciennes notes restent
            consultables.
          </span>
        </span>
        <ArrowRight className="mt-0.5 size-5 shrink-0" aria-hidden />
      </Link>
    )
  }
  if (etat.formule === "essai" && etat.joursRestants !== null && etat.joursRestants <= 5) {
    return (
      <Link to="/abonnement" className="mt-5 flex items-center gap-3 rounded-[16px] bg-pri12 p-4 text-encre">
        <Clock className="size-5 shrink-0 text-pri" aria-hidden />
        <span className="flex-1 ty-sub">
          <strong>
            Essai : {etat.joursRestants} jour{etat.joursRestants > 1 ? "s" : ""} restant{etat.joursRestants > 1 ? "s" : ""}.
          </strong>{" "}
          Choisis ta formule pour continuer avec Cauri.
        </span>
        <ArrowRight className="size-5 shrink-0 text-pri" aria-hidden />
      </Link>
    )
  }
  return null
}
