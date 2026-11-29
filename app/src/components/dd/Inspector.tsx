import { ArrowLeft, ArrowRight, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { MButton, MPill, MSegmented } from "@/components/mira/mira"
import type { DdConfiance, DdDisponibilites, DdEntite, DdLien, DdRisque } from "@/lib/api/dueDiligence"
import { cn } from "@/lib/utils"
import { CONFIANCE_META, RISQUE_META, SOURCE_LABELS, TYPE_META, attributsVisibles } from "./ddMeta"
import { TRANSFORMATIONS, VARIABLES_SOURCES, type TransfoKey } from "./transformations"
import type { GraphSelection } from "./GraphCanvas"

export type InspectorActions = {
  onSelect: (s: GraphSelection) => void
  onEdit: (e: DdEntite) => void
  onDelete: (e: DdEntite) => void
  onRisque: (e: DdEntite, r: DdRisque) => void
  onAddLinked: (e: DdEntite) => void
  onTransform: (e: DdEntite, key: TransfoKey) => void
  onDeleteLien: (l: DdLien) => void
  onConfiance: (l: DdLien, c: DdConfiance) => void
}

function Valeur({ v }: { v: string }) {
  if (/^https?:\/\//.test(v)) {
    return (
      <a href={v} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all underline decoration-m-surface-4 underline-offset-2 hover:decoration-m-ink">
        {v.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)}
        <ExternalLink className="size-3 shrink-0" />
      </a>
    )
  }
  return <span className="break-words">{v}</span>
}

export function Inspector({
  entites,
  liens,
  selection,
  disponibilites,
  transfoEnCours,
  actions,
}: {
  entites: DdEntite[]
  liens: DdLien[]
  selection: GraphSelection
  disponibilites: DdDisponibilites | null
  transfoEnCours: TransfoKey | null
  actions: InspectorActions
}) {
  const parId = new Map(entites.map((e) => [e.id_entite, e]))

  if (selection?.kind === "lien") {
    const l = liens.find((x) => x.id_lien === selection.id)
    if (!l) return null
    const s = parId.get(l.source_id)
    const c = parId.get(l.cible_id)
    return (
      <div className="flex flex-col gap-4">
        <p className="font-mono text-[11px] tracking-wide text-m-muted uppercase">Lien</p>
        <div className="flex flex-col gap-1.5 rounded-[20px] bg-m-surface-2 p-3.5 text-sm">
          <button type="button" className="cursor-pointer truncate text-left font-medium hover:underline" onClick={() => actions.onSelect({ kind: "entite", id: l.source_id })}>
            {s?.label}
          </button>
          <span className="flex items-center gap-1.5 text-m-soft">
            <ArrowRight className="size-3.5" /> {l.type}
          </span>
          <button type="button" className="cursor-pointer truncate text-left font-medium hover:underline" onClick={() => actions.onSelect({ kind: "entite", id: l.cible_id })}>
            {c?.label}
          </button>
        </div>
        {l.description && <p className="text-sm text-m-soft">{l.description}</p>}
        <div>
          <p className="mb-2 text-[13px] font-medium">Fiabilité</p>
          <MSegmented<DdConfiance>
            value={l.confiance}
            onChange={(v) => actions.onConfiance(l, v)}
            items={(Object.keys(CONFIANCE_META) as DdConfiance[]).map((k) => ({ value: k, label: CONFIANCE_META[k].label }))}
            itemClassName="px-3 text-[13px]"
          />
        </div>
        <p className="text-[12px] text-m-muted">Origine : {SOURCE_LABELS[l.origine] ?? l.origine}</p>
        <MButton variant="danger" size="sm" className="self-start" onClick={() => actions.onDeleteLien(l)}>
          <Trash2 className="size-3.5!" /> Supprimer le lien
        </MButton>
      </div>
    )
  }

  const e = selection?.kind === "entite" ? parId.get(selection.id) : undefined
  if (!e) return <Apercu entites={entites} liens={liens} onSelect={actions.onSelect} />

  const meta = TYPE_META[e.type]
  const Icon = meta.icon
  const connexions = liens.filter((l) => l.source_id === e.id_entite || l.cible_id === e.id_entite)
  const attrs = attributsVisibles(e.attributs)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: meta.couleur, boxShadow: RISQUE_META[e.risque].couleur ? `0 0 0 3px ${RISQUE_META[e.risque].couleur}` : undefined }}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] tracking-wide text-m-muted uppercase">{meta.label}</p>
          <h3 className="mt-0.5 text-[19px] leading-tight font-medium tracking-[-0.03em] break-words">{e.label}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <MPill tone="neutral">{SOURCE_LABELS[e.source] ?? e.source}</MPill>
            {e.tags.map((t) => (
              <MPill key={t} tone="sand">
                {t}
              </MPill>
            ))}
          </div>
        </div>
      </div>

      {e.type !== "article" && (
        <div>
          <p className="mb-2 text-[13px] font-medium">Risque</p>
          <MSegmented<DdRisque>
            value={e.risque}
            onChange={(v) => actions.onRisque(e, v)}
            items={(Object.keys(RISQUE_META) as DdRisque[]).map((r) => ({
              value: r,
              label: (
                <span className="flex items-center gap-1.5">
                  {RISQUE_META[r].couleur && <span className="size-2 rounded-full" style={{ backgroundColor: RISQUE_META[r].couleur! }} />}
                  {RISQUE_META[r].label}
                </span>
              ),
            }))}
            itemClassName="px-2.5 text-[12px]"
          />
        </div>
      )}

      {e.description && <p className="text-sm leading-[1.55] text-m-soft">{e.description}</p>}

      {attrs.length > 0 && (
        <dl className="flex flex-col gap-2 rounded-[20px] bg-m-surface-2 p-3.5 text-[13px]">
          {attrs.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(0,40%)_1fr] gap-2">
              <dt className="text-m-muted">{k}</dt>
              <dd className="min-w-0">
                <Valeur v={v} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="flex flex-wrap gap-1.5">
        {e.type === "article" && e.attributs.Lien && (
          <a href={e.attributs.Lien} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-m-ink px-4 text-[13px] font-medium text-white">
            Lire l’article <ExternalLink className="size-3.5" />
          </a>
        )}
        <MButton size="sm" variant="light" onClick={() => actions.onAddLinked(e)}>
          <Plus className="size-3.5!" /> Entité liée
        </MButton>
        <MButton size="sm" variant="light" onClick={() => actions.onEdit(e)}>
          <Pencil className="size-3.5!" /> Modifier
        </MButton>
        <MButton size="sm" variant="ghost" onClick={() => actions.onDelete(e)} aria-label="Supprimer l’entité">
          <Trash2 className="size-3.5!" />
        </MButton>
      </div>

      {e.type !== "article" && (
        <section>
          <p className="mb-2 font-mono text-[11px] tracking-wide text-m-muted uppercase">Transformations</p>
          <div className="flex flex-col gap-1.5">
            {TRANSFORMATIONS.filter((t) => t.applicable(e)).map((t) => {
              const dispo = disponibilites ? disponibilites[t.source] : true
              const TIcon = t.icon
              const enCours = transfoEnCours === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  disabled={!dispo || transfoEnCours !== null}
                  onClick={() => actions.onTransform(e, t.key)}
                  title={!dispo && t.source !== "veille" ? `Source non configurée sur le serveur (${VARIABLES_SOURCES[t.source]})` : undefined}
                  className="flex cursor-pointer items-center gap-3 rounded-[18px] bg-m-surface-2 px-3.5 py-2.5 text-left transition-colors hover:bg-m-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-m-surface">
                    {enCours ? <Loader2 className="size-4 animate-spin" /> : <TIcon className="size-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{t.label}</span>
                    <span className="block text-[11px] leading-snug text-m-muted">
                      {!dispo && t.source !== "veille" ? "Non configuré sur le serveur" : t.description}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section>
        <p className="mb-2 font-mono text-[11px] tracking-wide text-m-muted uppercase">Connexions · {connexions.length}</p>
        {connexions.length === 0 ? (
          <p className="text-[13px] text-m-muted">Aucune. Utilise « Relier » ou une transformation.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {connexions.map((l) => {
              const sortant = l.source_id === e.id_entite
              const autre = parId.get(sortant ? l.cible_id : l.source_id)
              if (!autre) return null
              const AIcon = TYPE_META[autre.type].icon
              return (
                <li key={l.id_lien}>
                  <button
                    type="button"
                    onClick={() => actions.onSelect({ kind: "entite", id: autre.id_entite })}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[14px] px-2 py-1.5 text-left text-[13px] hover:bg-m-surface-2"
                  >
                    {sortant ? <ArrowRight className="size-3.5 shrink-0 text-m-muted" /> : <ArrowLeft className="size-3.5 shrink-0 text-m-muted" />}
                    <span className="w-[38%] shrink-0 truncate text-m-soft">{l.type}</span>
                    <AIcon className="size-3.5 shrink-0" />
                    <span className={cn("min-w-0 flex-1 truncate font-medium", l.confiance === "a_verifier" && "italic")}>{autre.label}</span>
                    {RISQUE_META[autre.risque].couleur && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: RISQUE_META[autre.risque].couleur! }} />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

function Apercu({ entites, liens, onSelect }: { entites: DdEntite[]; liens: DdLien[]; onSelect: (s: GraphSelection) => void }) {
  const aRisque = entites
    .filter((e) => e.risque === "eleve" || e.risque === "moyen")
    .sort((a, b) => (a.risque === b.risque ? 0 : a.risque === "eleve" ? -1 : 1))
  const aVerifier = liens.filter((l) => l.confiance === "a_verifier").length
  const parType = Object.entries(
    entites.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.type]: (acc[e.type] ?? 0) + 1 }), {})
  )
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="font-mono text-[11px] tracking-wide text-m-muted uppercase">Vue d’ensemble</p>
        <p className="mt-2 text-sm leading-[1.55] text-m-soft">
          Clique sur une entité pour voir sa fiche et lancer des transformations. Clic droit : menu rapide. Fais glisser pour organiser la carte.
        </p>
      </div>
      {parType.length > 0 && (
        <ul className="grid grid-cols-2 gap-1.5">
          {parType.map(([t, n]) => {
            const meta = TYPE_META[t as keyof typeof TYPE_META]
            const Icon = meta.icon
            return (
              <li key={t} className="flex items-center gap-2 rounded-[14px] bg-m-surface-2 px-2.5 py-2 text-[12px]">
                <span className="flex size-6 items-center justify-center rounded-full" style={{ backgroundColor: meta.couleur }}>
                  <Icon className="size-3" />
                </span>
                <span className="min-w-0 flex-1 truncate">{meta.label}</span>
                <span className="font-mono tabular-nums">{n}</span>
              </li>
            )
          })}
        </ul>
      )}
      <section>
        <p className="mb-2 font-mono text-[11px] tracking-wide text-m-muted uppercase">Points d’attention · {aRisque.length}</p>
        {aRisque.length === 0 ? (
          <p className="text-[13px] text-m-muted">Aucune entité signalée à risque pour l’instant.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {aRisque.map((e) => (
              <li key={e.id_entite}>
                <button type="button" onClick={() => onSelect({ kind: "entite", id: e.id_entite })} className="flex w-full cursor-pointer items-center gap-2 rounded-[14px] px-2 py-1.5 text-left text-[13px] hover:bg-m-surface-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: RISQUE_META[e.risque].couleur! }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{e.label}</span>
                  <span className="text-[11px] text-m-muted">{e.attributs?.Signalements?.split(" · ")[0] ?? RISQUE_META[e.risque].label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {aVerifier > 0 && (
        <p className="rounded-[18px] bg-m-sand px-4 py-2.5 text-[13px]">
          {aVerifier} lien{aVerifier > 1 ? "s" : ""} à vérifier (traits pointillés) : correspondances trouvées par le nom.
        </p>
      )}
    </div>
  )
}
