import { useCallback, useEffect, useState } from "react"
import { Pencil, Plus, Trash2, UserMinus, UserPlus } from "lucide-react"
import { toast } from "@/components/mira/toast-manager"
import { MButton, MCard, MCardHeader, MDialog, MField, MHero, MInput, MPill, MSkeleton } from "@/components/mira/mira"
import { messageErreur } from "@/components/v3/erreurs"
import {
  ajouterMembre,
  creerOrganisation,
  getOrganisations,
  modifierOrganisation,
  retirerMembre,
  supprimerOrganisation,
  type OrganisationAdmin,
} from "@/lib/api/abonnement"
import { TARIFS, fcfa } from "@/lib/tarifs"

const versDate = (iso: string | null) => (iso ? iso.slice(0, 10) : "")
const versIso = (jour: string) => (jour ? new Date(`${jour}T23:59:59`).toISOString() : null)

/** Organisations abonnées : facturées par utilisateur, sans limite de membres. */
export function AdminOrganisationsTab() {
  const [orgs, setOrgs] = useState<OrganisationAdmin[] | null>(null)
  const [edition, setEdition] = useState<OrganisationAdmin | "nouvelle" | null>(null)
  const [nom, setNom] = useState("")
  const [fin, setFin] = useState("")
  const [notes, setNotes] = useState("")
  const [enregistrement, setEnregistrement] = useState(false)
  const [suppression, setSuppression] = useState<OrganisationAdmin | null>(null)
  const [mails, setMails] = useState<Record<string, string>>({})
  const [ajout, setAjout] = useState<string | null>(null)

  const charger = useCallback(() => {
    getOrganisations()
      .then(setOrgs)
      .catch((e) => {
        setOrgs([])
        toast.add({ title: "Chargement impossible", description: messageErreur(e), type: "error" })
      })
  }, [])
  useEffect(() => {
    let actif = true
    getOrganisations()
      .then((o) => actif && setOrgs(o))
      .catch(() => actif && setOrgs([]))
    return () => {
      actif = false
    }
  }, [])

  function ouvrir(o: OrganisationAdmin | "nouvelle") {
    setEdition(o)
    setNom(o === "nouvelle" ? "" : o.nom)
    setFin(o === "nouvelle" ? "" : versDate(o.abonnement_fin))
    setNotes(o === "nouvelle" ? "" : (o.notes ?? ""))
  }

  async function enregistrer() {
    if (!edition) return
    setEnregistrement(true)
    try {
      if (edition === "nouvelle") await creerOrganisation(nom, versIso(fin), notes)
      else await modifierOrganisation(edition.id, { nom, abonnement_fin: versIso(fin), notes: notes || null })
      toast.add({ title: edition === "nouvelle" ? "Organisation créée" : "Organisation mise à jour", description: nom, type: "success" })
      setEdition(null)
      charger()
    } catch (e) {
      toast.add({ title: "Enregistrement impossible", description: messageErreur(e), type: "error" })
    } finally {
      setEnregistrement(false)
    }
  }

  async function supprimer() {
    if (!suppression) return
    try {
      await supprimerOrganisation(suppression.id)
      toast.add({ title: "Organisation supprimée", description: "Ses membres repassent en Découverte.", type: "success" })
      setSuppression(null)
      charger()
    } catch (e) {
      toast.add({ title: "Suppression impossible", description: messageErreur(e), type: "error" })
    }
  }

  async function ajouter(o: OrganisationAdmin) {
    const mail = (mails[o.id] ?? "").trim()
    if (!mail) return
    setAjout(o.id)
    try {
      await ajouterMembre(o.id, mail)
      setMails((m) => ({ ...m, [o.id]: "" }))
      toast.add({ title: "Membre ajouté", description: mail, type: "success" })
      charger()
    } catch (e) {
      toast.add({ title: "Ajout impossible", description: messageErreur(e), type: "error" })
    } finally {
      setAjout(null)
    }
  }

  async function retirer(o: OrganisationAdmin, userId: string, pseudo: string) {
    try {
      await retirerMembre(o.id, userId)
      toast.add({ title: "Membre retiré", description: `${pseudo} repasse en Découverte.`, type: "success" })
      charger()
    } catch (e) {
      toast.add({ title: "Retrait impossible", description: messageErreur(e), type: "error" })
    }
  }

  const totalMembres = (orgs ?? []).reduce((n, o) => n + o.membres.length, 0)
  const totalMensuel = (orgs ?? []).filter((o) => o.active).reduce((n, o) => n + o.montantMensuel, 0)

  return (
    <>
      <MHero
        title="Organisations"
        subtitle={`Offre Organisation : ${fcfa(TARIFS.organisationParUtilisateur)} par utilisateur et par mois, sans limite d’utilisateurs.`}
        stats={[
          { value: orgs?.length ?? "…", label: "organisations", dot: "bg-pri" },
          { value: totalMembres, label: "membres", dot: "bg-sarc" },
          { value: fcfa(totalMensuel), label: "par mois (actives)", dot: "bg-peche" },
        ]}
        aside={
          <MButton onClick={() => ouvrir("nouvelle")}>
            <Plus /> Nouvelle organisation
          </MButton>
        }
      />

      {!orgs ? (
        <MSkeleton className="h-40 w-full rounded-3xl" />
      ) : orgs.length === 0 ? (
        <MCard>
          <p className="text-sm text-m-soft">
            Aucune organisation. Crée-en une après réception du paiement, puis ajoute ses membres par leur adresse e-mail.
          </p>
        </MCard>
      ) : (
        orgs.map((o) => (
          <MCard key={o.id}>
            <MCardHeader
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {o.nom}
                  <MPill tone={o.active ? "lime" : "peach"}>{o.active ? "Active" : "Terminée"}</MPill>
                </span>
              }
              subtitle={`${o.membres.length} membre${o.membres.length > 1 ? "s" : ""} · ${fcfa(o.montantMensuel)} par mois · ${
                o.abonnement_fin ? `jusqu’au ${new Date(o.abonnement_fin).toLocaleDateString("fr-FR")}` : "sans date de fin"
              }`}
              action={
                <div className="flex gap-2">
                  <MButton variant="white" size="icon-sm" aria-label={`Modifier ${o.nom}`} onClick={() => ouvrir(o)}>
                    <Pencil />
                  </MButton>
                  <MButton variant="white" size="icon-sm" aria-label={`Supprimer ${o.nom}`} onClick={() => setSuppression(o)}>
                    <Trash2 />
                  </MButton>
                </div>
              }
            />
            {o.notes && <p className="mt-2 text-[13px] text-m-soft">{o.notes}</p>}
            <ul className="mt-4 divide-y divide-m-line">
              {o.membres.map((m) => (
                <li key={m.id_user} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{m.pseudo}</span>
                    <span className="block truncate text-[12px] text-m-soft">{m.mail}</span>
                  </span>
                  <MButton variant="ghost" size="sm" onClick={() => void retirer(o, m.id_user, m.pseudo)}>
                    <UserMinus /> Retirer
                  </MButton>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void ajouter(o)
              }}
            >
              <MInput
                type="email"
                aria-label={`Adresse e-mail du membre à ajouter à ${o.nom}`}
                placeholder="Adresse e-mail d’un compte existant"
                value={mails[o.id] ?? ""}
                onChange={(e) => setMails((m) => ({ ...m, [o.id]: e.target.value }))}
                className="flex-1 rounded-full"
              />
              <MButton type="submit" disabled={ajout === o.id || !(mails[o.id] ?? "").trim()}>
                <UserPlus /> Ajouter
              </MButton>
            </form>
          </MCard>
        ))
      )}

      <MDialog
        open={!!edition}
        onOpenChange={(v) => !v && setEdition(null)}
        title={edition === "nouvelle" ? "Nouvelle organisation" : `Modifier ${edition?.nom ?? ""}`}
        description="La date de fin s’applique à tous les membres. Vide = sans date de fin."
        footer={
          <>
            <MButton variant="light" onClick={() => setEdition(null)} disabled={enregistrement}>
              Annuler
            </MButton>
            <MButton onClick={() => void enregistrer()} disabled={enregistrement || nom.trim().length < 2}>
              {enregistrement ? "Enregistrement…" : "Enregistrer"}
            </MButton>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <MField label="Nom" htmlFor="org-nom">
            <MInput id="org-nom" value={nom} onChange={(e) => setNom(e.target.value)} className="rounded-2xl" />
          </MField>
          <MField label="Fin de l’abonnement" hint="(vide = sans fin)" htmlFor="org-fin">
            <MInput id="org-fin" type="date" value={fin} onChange={(e) => setFin(e.target.value)} className="rounded-2xl" />
          </MField>
          <MField label="Notes internes" hint="(facultatif)" htmlFor="org-notes">
            <MInput id="org-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contact, devis, mode de paiement…" className="rounded-2xl" />
          </MField>
        </div>
      </MDialog>

      <MDialog
        open={!!suppression}
        onOpenChange={(v) => !v && setSuppression(null)}
        title={`Supprimer ${suppression?.nom ?? ""} ?`}
        description="Ses membres repassent en Découverte. Leurs notes et revues restent consultables."
        footer={
          <>
            <MButton variant="light" onClick={() => setSuppression(null)}>
              Annuler
            </MButton>
            <MButton variant="danger" onClick={() => void supprimer()}>
              Supprimer
            </MButton>
          </>
        }
      />
    </>
  )
}
