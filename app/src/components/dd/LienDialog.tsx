import { useState } from "react"
import { ArrowRight, ArrowLeftRight } from "lucide-react"
import { MButton, MDialog, MField, MInput, MSegmented, MTextarea } from "@/components/mira/mira"
import type { DdConfiance, DdEntite } from "@/lib/api/dueDiligence"
import { CONFIANCE_META, TYPES_LIEN } from "./ddMeta"

/** Création d'un lien entre deux entités choisies sur la carte. */
export function LienDialog({
  source,
  cible,
  onClose,
  onSubmit,
}: {
  source: DdEntite | null
  cible: DdEntite | null
  onClose: () => void
  onSubmit: (p: { source_id: string; cible_id: string; type: string; description?: string; confiance: DdConfiance }) => Promise<void>
}) {
  const open = Boolean(source && cible)
  return (
    <MDialog open={open} onOpenChange={(o) => !o && onClose()} title="Nouveau lien" className="max-w-lg">
      {source && cible && <Formulaire key={`${source.id_entite}-${cible.id_entite}`} source={source} cible={cible} onSubmit={onSubmit} />}
    </MDialog>
  )
}

function Formulaire({
  source: s0,
  cible: c0,
  onSubmit,
}: {
  source: DdEntite
  cible: DdEntite
  onSubmit: (p: { source_id: string; cible_id: string; type: string; description?: string; confiance: DdConfiance }) => Promise<void>
}) {
  const [inverse, setInverse] = useState(false)
  const [type, setType] = useState("")
  const [description, setDescription] = useState("")
  const [confiance, setConfiance] = useState<DdConfiance>("probable")
  const [saving, setSaving] = useState(false)
  const [source, cible] = inverse ? [c0, s0] : [s0, c0]

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!type.trim()) return
    setSaving(true)
    try {
      await onSubmit({ source_id: source.id_entite, cible_id: cible.id_entite, type: type.trim(), description: description.trim() || undefined, confiance })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-[20px] bg-m-surface-2 p-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{source.label}</span>
        <ArrowRight className="size-4 shrink-0 text-m-muted" />
        <span className="min-w-0 flex-1 truncate text-right font-medium">{cible.label}</span>
        <MButton type="button" variant="white" size="icon-sm" aria-label="Inverser le sens" onClick={() => setInverse((v) => !v)}>
          <ArrowLeftRight />
        </MButton>
      </div>
      <MField label="Relation" htmlFor="dd-lien-type">
        <MInput id="dd-lien-type" list="dd-lien-types" value={type} onChange={(e) => setType(e.target.value)} placeholder="ex. dirigeant de" autoFocus maxLength={80} />
        <datalist id="dd-lien-types">
          {TYPES_LIEN.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </MField>
      <div className="flex flex-wrap gap-1.5">
        {TYPES_LIEN.slice(0, 8).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)} className="h-8 cursor-pointer rounded-full bg-m-surface-3 px-3 text-[12px] font-medium hover:bg-m-surface-4">
            {t}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 text-[13px] font-medium text-m-strong">Fiabilité</p>
        <MSegmented<DdConfiance>
          value={confiance}
          onChange={setConfiance}
          items={(Object.keys(CONFIANCE_META) as DdConfiance[]).map((c) => ({ value: c, label: CONFIANCE_META[c].label }))}
          className="w-fit"
        />
      </div>
      <MField label="Précisions / source" htmlFor="dd-lien-desc" hint="(optionnel)">
        <MTextarea id="dd-lien-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20" placeholder="ex. 40 % du capital, d’après le RCCM de 2024" />
      </MField>
      <MButton type="submit" disabled={saving || !type.trim()}>
        {saving ? "Création…" : "Créer le lien"}
      </MButton>
    </form>
  )
}
