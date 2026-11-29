import { useState } from "react"
import { Plus, X } from "lucide-react"
import { MButton, MDialog, MField, MInput, MSegmented, MTextarea } from "@/components/mira/mira"
import type { DdEntite, DdEntiteType, DdRisque, EntitePayload } from "@/lib/api/dueDiligence"
import { cn } from "@/lib/utils"
import { ATTRIBUTS_SUGGERES, RISQUE_META, TYPE_META, TYPES_SAISIE, TYPES_LIEN, attributsVisibles } from "./ddMeta"

type Ligne = { cle: string; valeur: string }

/** Création / modification d'une entité. Avec `lierA`, l'entité créée est aussi reliée à l'entité sélectionnée. */
export function EntiteDialog({
  open,
  onOpenChange,
  entite,
  lierA,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entite: DdEntite | null
  lierA?: DdEntite | null
  onSubmit: (payload: EntitePayload, lien?: { type: string }) => Promise<void>
}) {
  return (
    <MDialog
      open={open}
      onOpenChange={onOpenChange}
      title={entite ? "Modifier l’entité" : lierA ? `Nouvelle entité liée à « ${lierA.label} »` : "Nouvelle entité"}
      className="max-w-xl"
    >
      {open && <Formulaire key={entite?.id_entite ?? "nouvelle"} entite={entite} lierA={lierA} onSubmit={onSubmit} />}
    </MDialog>
  )
}

function Formulaire({
  entite,
  lierA,
  onSubmit,
}: {
  entite: DdEntite | null
  lierA?: DdEntite | null
  onSubmit: (payload: EntitePayload, lien?: { type: string }) => Promise<void>
}) {
  const [type, setType] = useState<DdEntiteType>(entite?.type ?? "personne")
  const [label, setLabel] = useState(entite?.label ?? "")
  const [description, setDescription] = useState(entite?.description ?? "")
  const [risque, setRisque] = useState<DdRisque>(entite?.risque ?? "aucun")
  const [tags, setTags] = useState((entite?.tags ?? []).join(", "))
  const [lignes, setLignes] = useState<Ligne[]>(() => {
    const existantes = attributsVisibles(entite?.attributs).map(([cle, valeur]) => ({ cle, valeur }))
    return existantes.length ? existantes : [{ cle: "", valeur: "" }]
  })
  const [typeLien, setTypeLien] = useState("lien avec")
  const [saving, setSaving] = useState(false)

  const suggestions = (ATTRIBUTS_SUGGERES[type] ?? []).filter((s) => !lignes.some((l) => l.cle === s))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    setSaving(true)
    try {
      const attributs = Object.fromEntries(
        lignes.filter((l) => l.cle.trim() && l.valeur.trim()).map((l) => [l.cle.trim(), l.valeur.trim()])
      )
      await onSubmit(
        {
          type,
          label: label.trim(),
          description: description.trim() || (entite ? null : undefined),
          attributs,
          risque,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        },
        lierA ? { type: typeLien.trim() || "lien avec" } : undefined
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {entite?.type !== "article" && (
        <div>
          <p className="mb-2 text-[13px] font-medium text-m-strong">Type</p>
          <div className="flex flex-wrap gap-1.5">
            {TYPES_SAISIE.map((t) => {
              const Icon = TYPE_META[t].icon
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={type === t}
                  onClick={() => setType(t)}
                  className={cn(
                    "flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
                    type === t ? "bg-m-ink text-white" : "bg-m-surface-2 text-m-strong hover:bg-m-surface-3"
                  )}
                >
                  <span className="flex size-5 items-center justify-center rounded-full" style={{ backgroundColor: TYPE_META[t].couleur }}>
                    <Icon className="size-3 text-m-ink" />
                  </span>
                  {TYPE_META[t].label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <MField label="Nom" htmlFor="dd-label">
        <MInput id="dd-label" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus maxLength={300} autoComplete="off" />
      </MField>

      {lierA && (
        <MField label="Relation" htmlFor="dd-type-lien" hint={`(« ${lierA.label} » → relation → nouvelle entité)`}>
          <MInput id="dd-type-lien" list="dd-types-lien" value={typeLien} onChange={(e) => setTypeLien(e.target.value)} maxLength={80} />
          <datalist id="dd-types-lien">
            {TYPES_LIEN.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </MField>
      )}

      <div>
        <p className="mb-2 text-[13px] font-medium text-m-strong">Niveau de risque</p>
        <MSegmented<DdRisque>
          value={risque}
          onChange={setRisque}
          items={(Object.keys(RISQUE_META) as DdRisque[]).map((r) => ({
            value: r,
            label: (
              <span className="flex items-center gap-1.5">
                {RISQUE_META[r].couleur && <span className="size-2 rounded-full" style={{ backgroundColor: RISQUE_META[r].couleur! }} />}
                {RISQUE_META[r].label}
              </span>
            ),
          }))}
          className="w-fit max-w-full flex-wrap"
        />
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-m-strong">Attributs</p>
        <div className="flex flex-col gap-1.5">
          {lignes.map((l, i) => (
            <div key={i} className="flex gap-1.5">
              <MInput
                aria-label="Nom de l’attribut"
                placeholder="Attribut"
                value={l.cle}
                onChange={(e) => setLignes((ls) => ls.map((x, j) => (j === i ? { ...x, cle: e.target.value } : x)))}
                className="h-10 w-[38%]"
              />
              <MInput
                aria-label="Valeur"
                placeholder="Valeur"
                value={l.valeur}
                onChange={(e) => setLignes((ls) => ls.map((x, j) => (j === i ? { ...x, valeur: e.target.value } : x)))}
                className="h-10 flex-1"
              />
              <MButton
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Retirer l’attribut"
                onClick={() => setLignes((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [{ cle: "", valeur: "" }]))}
              >
                <X />
              </MButton>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setLignes((ls) => [...ls, { cle: "", valeur: "" }])}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-full bg-m-surface-3 px-3 text-[12px] font-medium"
          >
            <Plus className="size-3.5" /> Attribut
          </button>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() =>
                setLignes((ls) => {
                  const vide = ls.findIndex((l) => !l.cle && !l.valeur)
                  return vide >= 0 ? ls.map((l, j) => (j === vide ? { cle: s, valeur: "" } : l)) : [...ls, { cle: s, valeur: "" }]
                })
              }
              className="h-8 cursor-pointer rounded-full px-3 text-[12px] text-m-soft shadow-[inset_0_0_0_1px_var(--color-m-surface-4)] hover:text-m-ink"
            >
              + {s}
            </button>
          ))}
        </div>
      </div>

      <MField label="Notes" htmlFor="dd-desc" hint="(optionnel)">
        <MTextarea id="dd-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} className="min-h-20" />
      </MField>
      <MField label="Étiquettes" htmlFor="dd-tags" hint="(séparées par des virgules)">
        <MInput id="dd-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ex. bénéficiaire, à surveiller" />
      </MField>

      <MButton type="submit" disabled={saving || !label.trim()} className="mt-1">
        {saving ? "Enregistrement…" : entite ? "Enregistrer" : "Ajouter à la cartographie"}
      </MButton>
    </form>
  )
}
