import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { AlertTriangle, FolderSearch, MoreHorizontal, Network, Plus, Trash2 } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { MButton, MCard, MDialog, MEmpty, MField, MHero, MInput, MPill, MSelect, MSkeleton, MTextarea } from "@/components/mira/mira"
import { MMenu, MMenuContent, MMenuItem, MMenuTrigger } from "@/components/mira/menu"
import { toast } from "@/components/mira/toast-manager"
import { ApiError } from "@/lib/api/client"
import { getDossiers } from "@/lib/api/dossiers"
import {
  createInvestigation,
  deleteInvestigation,
  getDisponibilites,
  listInvestigations,
  type DdDisponibilites,
  type DdInvestigationResume,
} from "@/lib/api/dueDiligence"
import type { Dossier } from "@/lib/api/types"
import { VARIABLES_SOURCES } from "@/components/dd/transformations"

const AUCUN = "__aucun__"

export default function DueDiligence() {
  const navigate = useNavigate()
  const [items, setItems] = useState<DdInvestigationResume[] | null>(null)
  const [dispo, setDispo] = useState<DdDisponibilites | null>(null)
  const [creerOuvert, setCreerOuvert] = useState(false)
  const [aSupprimer, setASupprimer] = useState<DdInvestigationResume | null>(null)

  const charger = () =>
    listInvestigations()
      .then(setItems)
      .catch(() => {
        setItems([])
        toast.add({ title: "Impossible de charger les investigations", type: "error" })
      })

  useEffect(() => {
    charger()
    getDisponibilites().then(setDispo).catch(() => undefined)
  }, [])

  const manquantes = dispo ? (["opensanctions", "opencorporates"] as const).filter((s) => !dispo[s]) : []
  const totalRisques = (items ?? []).reduce((n, i) => n + i.nb_risques_eleves, 0)

  return (
    <MainLayout active={{ type: "duediligence" }}>
      <MHero
        title="Due diligence."
        subtitle="Qui est lié à qui."
        stats={
          items
            ? [
                { value: items.length, label: "Investigations", dot: "bg-m-ink" },
                { value: items.reduce((n, i) => n + i.nb_entites, 0), label: "Entités", dot: "bg-m-green" },
                { value: totalRisques, label: "Risques élevés", dot: "bg-[#e0452a]" },
              ]
            : undefined
        }
      />

      {manquantes.length > 0 && (
        <p className="rounded-[22px] bg-m-sand px-5 py-3 text-sm">
          Sources externes non configurées sur le serveur : {manquantes.map((s) => (s === "opensanctions" ? "OpenSanctions" : "OpenCorporates")).join(" et ")}.
          La recherche dans la veille fonctionne ; pour les sanctions et les registres, ajoute{" "}
          {manquantes.map((s) => (
            <code key={s} className="mx-0.5 rounded bg-white/60 px-1.5 font-mono text-[12px]">
              {VARIABLES_SOURCES[s]}
            </code>
          ))}{" "}
          dans les variables de l’API.
        </p>
      )}

      <MCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-medium tracking-[-0.03em]">Investigations</h2>
            <p className="mt-1 text-sm text-m-soft">Une cartographie par sujet : une contrepartie, un appel d’offres, un dossier sensible.</p>
          </div>
          <MButton onClick={() => setCreerOuvert(true)}>
            <Plus className="size-4" /> Nouvelle investigation
          </MButton>
        </div>

        <div className="mt-6">
          {items === null ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <MSkeleton key={i} className="h-40 rounded-[22px]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <MEmpty>
              <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-m-lime">
                <Network className="size-5" />
              </span>
              Aucune investigation pour l’instant. Crée-en une, ajoute la personne ou la société à examiner, puis lance les
              transformations : articles de la veille, sanctions et PPE, registre des sociétés.
            </MEmpty>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((inv) => (
                <li key={inv.id_investigation} className="group relative">
                  <Link
                    to={`/due-diligence/${inv.id_investigation}`}
                    className="flex h-full flex-col rounded-[22px] bg-m-surface-2 p-5 transition-colors outline-none hover:bg-m-surface-3 focus-visible:ring-2 focus-visible:ring-m-lime"
                  >
                    <p className="pr-8 text-[17px] leading-tight font-medium tracking-[-0.02em]">{inv.nom}</p>
                    {inv.description && <p className="mt-1.5 line-clamp-2 text-[13px] text-m-soft">{inv.description}</p>}
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                      <MPill tone="white">
                        {inv.nb_entites} entité{inv.nb_entites > 1 ? "s" : ""} · {inv.nb_liens} lien{inv.nb_liens > 1 ? "s" : ""}
                      </MPill>
                      {inv.nb_risques_eleves > 0 && (
                        <MPill tone="peach">
                          <AlertTriangle className="size-3" /> {inv.nb_risques_eleves} risque{inv.nb_risques_eleves > 1 ? "s" : ""} élevé{inv.nb_risques_eleves > 1 ? "s" : ""}
                        </MPill>
                      )}
                      {inv.nb_risques_moyens > 0 && <MPill tone="sand">{inv.nb_risques_moyens} à surveiller</MPill>}
                      {inv.dossier && (
                        <MPill tone="neutral">
                          <FolderSearch className="size-3" /> {inv.dossier.nom}
                        </MPill>
                      )}
                    </div>
                    <p className="mt-3 font-mono text-[11px] text-m-muted">
                      Modifiée le {new Date(inv.updatedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                    </p>
                  </Link>
                  <div className="absolute top-3 right-3">
                    <MMenu>
                      <MMenuTrigger
                        render={
                          <button type="button" aria-label={`Actions pour ${inv.nom}`} className="flex size-8 cursor-pointer items-center justify-center rounded-full text-m-soft hover:bg-m-surface hover:text-m-ink">
                            <MoreHorizontal className="size-4" />
                          </button>
                        }
                      />
                      <MMenuContent align="end" className="w-48">
                        <MMenuItem tone="danger" onClick={() => setASupprimer(inv)}>
                          <Trash2 /> Supprimer
                        </MMenuItem>
                      </MMenuContent>
                    </MMenu>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </MCard>

      <CreerDialog
        open={creerOuvert}
        onOpenChange={setCreerOuvert}
        onCreated={(id) => {
          setCreerOuvert(false)
          navigate(`/due-diligence/${id}`)
        }}
      />

      <MDialog
        open={Boolean(aSupprimer)}
        onOpenChange={(o) => !o && setASupprimer(null)}
        title="Supprimer l’investigation ?"
        description={aSupprimer ? `« ${aSupprimer.nom} » et toute sa cartographie (${aSupprimer.nb_entites} entités) seront définitivement supprimées.` : undefined}
      >
        <div className="flex justify-end gap-2">
          <MButton variant="light" onClick={() => setASupprimer(null)}>
            Annuler
          </MButton>
          <MButton
            variant="danger"
            onClick={async () => {
              if (!aSupprimer) return
              try {
                await deleteInvestigation(aSupprimer.id_investigation)
                toast.add({ title: "Investigation supprimée", type: "success" })
                setASupprimer(null)
                charger()
              } catch {
                toast.add({ title: "Suppression impossible", type: "error" })
              }
            }}
          >
            Supprimer définitivement
          </MButton>
        </div>
      </MDialog>
    </MainLayout>
  )
}

function CreerDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onCreated: (id: string) => void
}) {
  return (
    <MDialog open={open} onOpenChange={onOpenChange} title="Nouvelle investigation" description="Tu pourras la relier à un dossier d’enquête existant.">
      {open && <CreerFormulaire onCreated={onCreated} />}
    </MDialog>
  )
}

function CreerFormulaire({ onCreated }: { onCreated: (id: string) => void }) {
  const [nom, setNom] = useState("")
  const [description, setDescription] = useState("")
  const [dossierId, setDossierId] = useState(AUCUN)
  const [dossiers, setDossiers] = useState<Dossier[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getDossiers().then(setDossiers).catch(() => undefined)
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const inv = await createInvestigation({
        nom: nom.trim(),
        description: description.trim() || undefined,
        dossier_id: dossierId === AUCUN ? null : dossierId,
      })
      onCreated(inv.id_investigation)
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Création impossible", type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <MField label="Nom" htmlFor="inv-nom">
        <MInput id="inv-nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex. Due diligence — fournisseur Cam Port" autoFocus maxLength={120} />
      </MField>
      <MField label="Contexte" htmlFor="inv-desc" hint="(optionnel)">
        <MTextarea id="inv-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20" placeholder="Objectif, périmètre, demandeur…" />
      </MField>
      {dossiers.length > 0 && (
        <MField label="Dossier d’enquête lié" hint="(optionnel)">
          <MSelect
            ariaLabel="Dossier d’enquête lié"
            value={dossierId}
            onChange={setDossierId}
            options={[{ value: AUCUN, label: "Aucun" }, ...dossiers.map((d) => ({ value: d.id_dossier, label: d.nom }))]}
            className="w-full rounded-2xl"
          />
        </MField>
      )}
      <MButton type="submit" disabled={saving || nom.trim().length < 2}>
        {saving ? "Création…" : "Créer et ouvrir la cartographie"}
      </MButton>
    </form>
  )
}
