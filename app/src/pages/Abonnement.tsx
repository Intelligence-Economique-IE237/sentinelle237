import { useState } from "react"
import { Link } from "react-router-dom"
import { Check, Minus, Plus as PlusIcone } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { Bouton } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { useAbonnement } from "@/hooks/useAbonnement"
import { demanderAbonnement, LIBELLES_FORMULE } from "@/lib/api/abonnement"
import { TARIFS, fcfa } from "@/lib/tarifs"
import { cn } from "@/lib/utils"

const POINTS_PREMIUM = [
  "Notes Cauri IA : synthèse, veille, revue de presse, alerte",
  "Revues de presse en Word et en PDF",
  "Votre papier à en-tête et votre typographie",
  "Tout le fil, les sources officielles et les alertes",
]

const dateLongue = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })

function EtatActuel() {
  const { etat } = useAbonnement()
  if (!etat) return <div className="h-[104px] animate-pulse rounded-[20px] bg-groupe" />

  let detail: string
  if (etat.expire) detail = "Ta formule est terminée. Le fil et tes sources restent gratuits, et tu peux relire tes anciennes notes."
  else if (etat.formule === "decouverte") detail = "Le fil et tes sources sont gratuits. Cauri IA et les revues de presse demandent un abonnement."
  else if (etat.fin && etat.joursRestants !== null)
    detail = `${etat.formule === "essai" ? "Essai jusqu’au" : "Jusqu’au"} ${dateLongue(etat.fin)} : ${etat.joursRestants} jour${etat.joursRestants > 1 ? "s" : ""} restant${etat.joursRestants > 1 ? "s" : ""}.`
  else detail = "Sans date de fin."

  return (
    <section className="rounded-[20px] bg-pri p-6 text-white">
      <p className="ty-sub text-white/75">Ta formule</p>
      <p className="mt-1 text-[26px] font-semibold">
        {LIBELLES_FORMULE[etat.formule]}
        {etat.organisation && <span className="font-normal text-white/80"> · {etat.organisation.nom}</span>}
      </p>
      <p className="mt-2 ty-sub text-white/85">{detail}</p>
    </section>
  )
}

export default function Abonnement() {
  const [choix, setChoix] = useState<"plus" | "organisation" | null>(null)
  const [utilisateurs, setUtilisateurs] = useState(5)
  const [message, setMessage] = useState("")
  const [envoi, setEnvoi] = useState(false)
  const [envoye, setEnvoye] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function envoyer() {
    if (!choix) return
    setEnvoi(true)
    setErreur(null)
    try {
      await demanderAbonnement(choix, choix === "organisation" ? utilisateurs : undefined, message)
      setEnvoye(true)
    } catch (e) {
      setErreur(messageErreur(e, "La demande n’a pas pu être envoyée."))
    } finally {
      setEnvoi(false)
    }
  }

  const offres = [
    {
      cle: "plus" as const,
      nom: "Plus",
      prix: fcfa(TARIFS.plusMensuel),
      unite: "par mois",
      pour: "Pour une personne.",
    },
    {
      cle: "organisation" as const,
      nom: "Organisation",
      prix: fcfa(TARIFS.organisationParUtilisateur),
      unite: "par utilisateur et par mois",
      pour: "Pour une équipe, sans limite d’utilisateurs.",
    },
  ]

  return (
    <MainLayout active={{ type: "dashboard" }} mobileEntete="aucun">
      <div className="mx-auto w-full max-w-[880px]">
        <h1 className="pt-1 ty-lt">Mon abonnement</h1>
        <div className="mt-5">
          <EtatActuel />
        </div>

        <h2 className="mt-10 ty-t2">Les formules</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {offres.map((o) => (
            <article
              key={o.cle}
              className={cn("flex flex-col rounded-[20px] p-6 ring-1", choix === o.cle ? "ring-2 ring-pri" : "ring-ligne")}
            >
              <h3 className="text-[20px] font-semibold">{o.nom}</h3>
              <p className="mt-1 ty-sub text-encre2">{o.pour}</p>
              <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
                <span className="text-[30px] leading-none font-medium tracking-[-0.02em]">{o.prix}</span>
                <span className="ty-sub text-encre2">{o.unite}</span>
              </p>
              <ul className="mt-5 flex-1 space-y-2.5 ty-sub">
                {POINTS_PREMIUM.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-pri" aria-hidden /> {p}
                  </li>
                ))}
                {o.cle === "organisation" && (
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-pri" aria-hidden /> Une seule facture, comptes gérés par l’équipe IE237
                  </li>
                )}
              </ul>
              <Bouton
                className="mt-6"
                variante={choix === o.cle ? "principal" : "contour"}
                onClick={() => {
                  setChoix(o.cle)
                  setEnvoye(false)
                }}
              >
                {choix === o.cle ? "Formule choisie" : `Choisir ${o.nom}`}
              </Bouton>
            </article>
          ))}
        </div>

        {choix && !envoye && (
          <section className="mt-6 rounded-[20px] bg-groupe p-6" aria-labelledby="titre-demande">
            <h2 id="titre-demande" className="ty-t3 font-semibold">
              Demander l’abonnement {choix === "plus" ? "Plus" : "Organisation"}
            </h2>
            {choix === "organisation" && (
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <span className="ty-sub">Nombre d’utilisateurs</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Un utilisateur de moins"
                    onClick={() => setUtilisateurs((n) => Math.max(1, n - 1))}
                    className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-white"
                  >
                    <Minus className="size-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={utilisateurs}
                    onChange={(e) => setUtilisateurs(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    aria-label="Nombre d’utilisateurs"
                    className="h-11 w-20 rounded-[12px] bg-white text-center text-[17px] font-semibold"
                  />
                  <button
                    type="button"
                    aria-label="Un utilisateur de plus"
                    onClick={() => setUtilisateurs((n) => n + 1)}
                    className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-white"
                  >
                    <PlusIcone className="size-4" />
                  </button>
                </div>
                <span className="ty-sub">
                  soit <strong>{fcfa(utilisateurs * TARIFS.organisationParUtilisateur)}</strong> par mois
                </span>
              </div>
            )}
            <label className="mt-4 block">
              <span className="ty-sub">Message pour l’équipe (facultatif)</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Nom de l’organisation, besoin d’un devis, moyen de paiement préféré…"
                className="mt-1.5 w-full rounded-[12px] bg-white p-3 ty-sub"
              />
            </label>
            {erreur && <p className="mt-3 ty-sub text-err">{erreur}</p>}
            <Bouton className="mt-4" onClick={() => void envoyer()} chargement={envoi}>
              Envoyer la demande
            </Bouton>
            <p className="mt-3 ty-foot text-encre2">
              L’équipe IE237 te répond avec le devis et les moyens de paiement, puis active ta formule.
            </p>
          </section>
        )}

        {envoye && (
          <section className="mt-6 rounded-[20px] bg-sarc25 p-6">
            <p className="font-semibold">Demande envoyée.</p>
            <p className="mt-1 ty-sub text-encre2">
              L’équipe te répond dans{" "}
              <Link to="/aide?support=1" className="font-semibold text-pri underline-offset-2 hover:underline">
                Aide et support
              </Link>{" "}
              avec le devis et les moyens de paiement.
            </p>
          </section>
        )}

        <p className="mt-8 ty-foot text-encre2">
          Sans abonnement, tu gardes gratuitement le fil, tes sources, les alertes et la relecture de tes anciennes notes.
        </p>
      </div>
    </MainLayout>
  )
}
