import { ExternalLink, ShieldAlert } from "lucide-react"
import { MButton, MDialog, MEmpty, MPill, MSkeleton } from "@/components/mira/mira"
import type { DdCandidat, DdEntite, TransformationRecherche } from "@/lib/api/dueDiligence"
import { TYPE_META } from "./ddMeta"

const TITRES: Record<TransformationRecherche, string> = {
  opensanctions: "Sanctions et personnes politiquement exposées",
  opencorporates: "Registre des sociétés",
}

/** Résultats d'une source externe : l'analyste choisit lui-même la bonne correspondance (risque d'homonymie). */
export function CandidatsDialog({
  etat,
  onClose,
  onImporter,
}: {
  etat: { source: TransformationRecherche; entite: DdEntite; candidats: DdCandidat[] | null } | null
  onClose: () => void
  onImporter: (candidat: DdCandidat, mode: "enrichir" | "nouvelle") => Promise<void>
}) {
  const source = etat?.source
  const mandats = source === "opencorporates" && etat?.entite.type === "personne"
  return (
    <MDialog
      open={Boolean(etat)}
      onOpenChange={(o) => !o && onClose()}
      title={source ? TITRES[source] : ""}
      description={
        etat
          ? mandats
            ? `Mandats de dirigeant au nom de « ${etat.entite.label} ». Vérifie qu’il s’agit bien de la même personne avant d’ajouter.`
            : `Correspondances pour « ${etat.entite.label} ». Vérifie les dates, pays et fonctions avant de valider : les homonymes sont fréquents.`
          : undefined
      }
      className="max-w-2xl"
    >
      {etat && etat.candidats === null && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <MSkeleton key={i} className="h-24 rounded-[20px]" />
          ))}
        </div>
      )}
      {etat?.candidats?.length === 0 && (
        <MEmpty>
          Aucune correspondance trouvée.
          {source === "opensanctions" && " Cette entité n’apparaît ni sur les listes de sanctions ni parmi les personnes politiquement exposées connues."}
        </MEmpty>
      )}
      {etat?.candidats && etat.candidats.length > 0 && (
        <ul className="flex flex-col gap-2">
          {etat.candidats.map((c) => (
            <li key={c.id} className="rounded-[20px] bg-m-surface-2 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: TYPE_META[c.type].couleur }}>
                  {(() => {
                    const Icon = TYPE_META[c.type].icon
                    return <Icon className="size-4" />
                  })()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{c.label}</p>
                    {typeof c.score === "number" && (
                      <MPill tone={c.score >= 0.85 ? "lime" : c.score >= 0.7 ? "sand" : "neutral"}>
                        {Math.round(c.score * 100)} % de similarité
                      </MPill>
                    )}
                  </div>
                  {c.risques.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {c.risques.map((r) => (
                        <MPill key={r} tone="peach">
                          <ShieldAlert className="size-3" /> {r}
                        </MPill>
                      ))}
                    </div>
                  )}
                  <ul className="mt-1.5 text-[13px] leading-[1.5] text-m-soft">
                    {c.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {mandats ? (
                      <MButton size="sm" onClick={() => onImporter(c, "nouvelle")}>
                        Ajouter la société et le mandat
                      </MButton>
                    ) : (
                      <>
                        <MButton size="sm" onClick={() => onImporter(c, "enrichir")}>
                          C’est la même : enrichir la fiche
                        </MButton>
                        <MButton size="sm" variant="light" onClick={() => onImporter(c, "nouvelle")}>
                          Ajouter comme entité liée
                        </MButton>
                      </>
                    )}
                    {c.url && (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto flex items-center gap-1 text-[12px] font-medium text-m-soft hover:text-m-ink"
                      >
                        Voir la fiche <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </MDialog>
  )
}
