import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import {
  ArrowLeft,
  Download,
  Link2,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { MButton, MCard, MDialog, MEmpty, MHero, MPill, MSkeleton } from "@/components/mira/mira"
import { MMenu, MMenuContent, MMenuItem, MMenuTrigger } from "@/components/mira/menu"
import { toast } from "@/components/mira/toast-manager"
import { ApiError } from "@/lib/api/client"
import {
  createEntite,
  createLien,
  deleteEntite,
  deleteLien,
  getDisponibilites,
  getInvestigation,
  importerCandidat,
  lancerTransformation,
  rechercherCandidats,
  savePositions,
  updateEntite,
  updateLien,
  type DdCandidat,
  type DdDisponibilites,
  type DdEntite,
  type DdGraphe,
  type DdInvestigation,
  type DdLien,
  type TransformationRecherche,
} from "@/lib/api/dueDiligence"
import { cn } from "@/lib/utils"
import { GraphCanvas, type GraphHandle, type GraphSelection } from "@/components/dd/GraphCanvas"
import { Inspector, type InspectorActions } from "@/components/dd/Inspector"
import { EntiteDialog } from "@/components/dd/EntiteDialog"
import { LienDialog } from "@/components/dd/LienDialog"
import { CandidatsDialog } from "@/components/dd/CandidatsDialog"
import { RISQUE_META, SOURCE_LABELS, TYPE_META, attributsVisibles } from "@/components/dd/ddMeta"
import { TRANSFORMATIONS, type TransfoKey } from "@/components/dd/transformations"

function erreur(err: unknown, titre = "Erreur") {
  toast.add({ title: titre, description: err instanceof ApiError ? err.message : "Impossible de contacter le serveur", type: "error" })
}

function telecharger(nom: string, contenu: string, type: string) {
  const url = contenu.startsWith("data:") ? contenu : URL.createObjectURL(new Blob([contenu], { type }))
  const a = document.createElement("a")
  a.href = url
  a.download = nom
  a.click()
  if (!contenu.startsWith("data:")) setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function csv(lignes: string[][]) {
  // Séparateur « ; » et BOM : s'ouvre directement dans Excel en français
  return "﻿" + lignes.map((l) => l.map((c) => `"${(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n")
}

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
}

export default function Investigation() {
  const { id = "" } = useParams()
  const graphRef = useRef<GraphHandle>(null)
  const [inv, setInv] = useState<DdInvestigation | null>(null)
  const [introuvable, setIntrouvable] = useState(false)
  const [graphe, setGraphe] = useState<DdGraphe>({ entites: [], liens: [] })
  const [dispo, setDispo] = useState<DdDisponibilites | null>(null)
  const [selection, setSelection] = useState<GraphSelection>(null)
  const [modeLien, setModeLien] = useState(false)
  const [sourceLien, setSourceLien] = useState<string | null>(null)
  const [paireLien, setPaireLien] = useState<[string, string] | null>(null)
  const [entiteDialog, setEntiteDialog] = useState<{ entite: DdEntite | null; lierA: DdEntite | null } | null>(null)
  const [candidats, setCandidats] = useState<{ source: TransformationRecherche; entite: DdEntite; candidats: DdCandidat[] | null } | null>(null)
  const [transfo, setTransfo] = useState<TransfoKey | null>(null)
  const [filtre, setFiltre] = useState("")
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [aConfirmer, setAConfirmer] = useState<{ titre: string; texte: string; action: () => Promise<void> } | null>(null)

  useEffect(() => {
    getInvestigation(id)
      .then((data) => {
        setInv(data)
        setGraphe({ entites: data.entites, liens: data.liens })
      })
      .catch(() => setIntrouvable(true))
    getDisponibilites().then(setDispo).catch(() => undefined)
  }, [id])

  const parId = useMemo(() => new Map(graphe.entites.map((e) => [e.id_entite, e])), [graphe.entites])

  /** Applique un graphe renvoyé par l'API et affiche son résumé éventuel */
  const appliquer = useCallback((g: DdGraphe) => {
    setGraphe({ entites: g.entites, liens: g.liens })
    if (g.resume) toast.add({ title: g.resume, type: "success" })
    setSelection((s) =>
      s && ((s.kind === "entite" && !g.entites.some((e) => e.id_entite === s.id)) || (s.kind === "lien" && !g.liens.some((l) => l.id_lien === s.id)))
        ? null
        : s
    )
  }, [])

  // Échap : quitte le mode « relier » ou ferme le menu contextuel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      setMenu(null)
      setModeLien(false)
      setSourceLien(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  async function lancer(e: DdEntite, key: TransfoKey) {
    setMenu(null)
    if (key === "opensanctions" || key === "opencorporates") {
      setCandidats({ source: key, entite: e, candidats: null })
      try {
        const res = await rechercherCandidats(e.id_entite, key)
        setCandidats((c) => (c && c.entite.id_entite === e.id_entite ? { ...c, candidats: res } : c))
      } catch (err) {
        setCandidats(null)
        erreur(err, "Recherche impossible")
      }
      return
    }
    setTransfo(key)
    try {
      appliquer(await lancerTransformation(e.id_entite, key))
    } catch (err) {
      erreur(err, "Transformation impossible")
    } finally {
      setTransfo(null)
    }
  }

  const actions: InspectorActions = {
    onSelect: (s) => {
      setSelection(s)
      if (s?.kind === "entite") graphRef.current?.center(s.id)
    },
    onEdit: (e) => setEntiteDialog({ entite: e, lierA: null }),
    onAddLinked: (e) => setEntiteDialog({ entite: null, lierA: e }),
    onDelete: (e) =>
      setAConfirmer({
        titre: "Supprimer l’entité ?",
        texte: `« ${e.label} » et ses liens seront retirés de la cartographie.`,
        action: async () => appliquer(await deleteEntite(e.id_entite)),
      }),
    onRisque: async (e, r) => {
      try {
        appliquer(await updateEntite(e.id_entite, { risque: r }))
      } catch (err) {
        erreur(err)
      }
    },
    onTransform: lancer,
    onDeleteLien: async (l: DdLien) => {
      try {
        appliquer(await deleteLien(l.id_lien))
      } catch (err) {
        erreur(err)
      }
    },
    onConfiance: async (l, c) => {
      try {
        appliquer(await updateLien(l.id_lien, { confiance: c }))
      } catch (err) {
        erreur(err)
      }
    },
  }

  function exporter(format: "png" | "entites" | "liens") {
    const base = slug(inv?.nom ?? "investigation")
    if (format === "png") return telecharger(`${base}.png`, graphRef.current?.exportPng() ?? "", "image/png")
    if (format === "entites") {
      const cles = [...new Set(graphe.entites.flatMap((e) => attributsVisibles(e.attributs).map(([k]) => k)))]
      return telecharger(
        `${base}-entites.csv`,
        csv([
          ["Nom", "Type", "Risque", "Source", "Étiquettes", "Notes", ...cles],
          ...graphe.entites.map((e) => [
            e.label,
            TYPE_META[e.type].label,
            RISQUE_META[e.risque].label,
            SOURCE_LABELS[e.source] ?? e.source,
            e.tags.join(", "),
            e.description ?? "",
            ...cles.map((k) => e.attributs?.[k] ?? ""),
          ]),
        ]),
        "text/csv"
      )
    }
    return telecharger(
      `${base}-liens.csv`,
      csv([
        ["Source", "Relation", "Cible", "Fiabilité", "Précisions", "Origine"],
        ...graphe.liens.map((l) => [
          parId.get(l.source_id)?.label ?? "",
          l.type,
          parId.get(l.cible_id)?.label ?? "",
          l.confiance === "a_verifier" ? "À vérifier" : l.confiance === "confirme" ? "Confirmé" : "Probable",
          l.description ?? "",
          SOURCE_LABELS[l.origine] ?? l.origine,
        ]),
      ]),
      "text/csv"
    )
  }

  if (introuvable) {
    return (
      <MainLayout active={{ type: "duediligence" }}>
        <MCard>
          <MEmpty>
            Cette investigation n’existe pas ou ne t’appartient pas.{" "}
            <Link to="/due-diligence" className="underline">
              Retour aux investigations
            </Link>
          </MEmpty>
        </MCard>
      </MainLayout>
    )
  }

  const risquesEleves = graphe.entites.filter((e) => e.risque === "eleve").length
  const menuEntite = menu ? parId.get(menu.id) : undefined

  return (
    <MainLayout active={{ type: "duediligence" }}>
      <div>
        <Link to="/due-diligence" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-m-soft hover:text-m-ink">
          <ArrowLeft className="size-3.5" /> Investigations
        </Link>
        <div className="mt-3">
          {inv ? (
            <MHero
              title={`${inv.nom}.`}
              subtitle={inv.description || "Cartographie des liens."}
              stats={[
                { value: graphe.entites.length, label: "Entités", dot: "bg-m-ink" },
                { value: graphe.liens.length, label: "Liens", dot: "bg-m-green" },
                { value: risquesEleves, label: "Risques élevés", dot: "bg-[#e0452a]" },
              ]}
            />
          ) : (
            <MSkeleton className="h-28 rounded-[28px]" />
          )}
        </div>
        {inv?.dossier && (
          <MPill tone="neutral" className="mt-3">
            Dossier d’enquête : {inv.dossier.nom}
          </MPill>
        )}
      </div>

      <div className="grid gap-[18px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <MCard className="relative h-[min(74svh,780px)] min-h-[460px] overflow-hidden p-0">
          {/* Fond quadrillé façon table de travail */}
          <div
            className="absolute inset-0"
            style={{ backgroundImage: "radial-gradient(circle, rgba(15,17,15,.09) 1px, transparent 1.2px)", backgroundSize: "22px 22px" }}
            aria-hidden="true"
          />
          {inv && (
            <GraphCanvas
              ref={graphRef}
              entites={graphe.entites}
              liens={graphe.liens}
              selection={selection}
              onSelect={(s) => {
                setMenu(null)
                setSelection(s)
              }}
              modeLien={modeLien}
              sourceLien={sourceLien}
              onNodeTapEnModeLien={(nid) => {
                if (!sourceLien) return setSourceLien(nid)
                if (nid === sourceLien) return setSourceLien(null)
                setPaireLien([sourceLien, nid])
                setSourceLien(null)
                setModeLien(false)
              }}
              onPositions={(p) => savePositions(id, p).catch(() => undefined)}
              onContextMenu={(nid, pos) => setMenu({ id: nid, ...pos })}
              filtre={filtre}
            />
          )}

          {/* Barre d'outils */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-2">
            <div className="m-glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
              <MButton size="sm" onClick={() => setEntiteDialog({ entite: null, lierA: null })}>
                <Plus className="size-3.5!" /> Entité
              </MButton>
              <MButton
                size="sm"
                variant={modeLien ? "lime" : "ghost"}
                aria-pressed={modeLien}
                disabled={graphe.entites.length < 2}
                onClick={() => {
                  setModeLien((v) => !v)
                  setSourceLien(null)
                }}
              >
                <Link2 className="size-3.5!" /> Relier
              </MButton>
              <MButton size="icon-sm" variant="ghost" aria-label="Réorganiser la carte" title="Réorganiser" onClick={() => graphRef.current?.relayout()}>
                <Shuffle />
              </MButton>
              <MButton size="icon-sm" variant="ghost" aria-label="Tout afficher" title="Tout afficher" onClick={() => graphRef.current?.fit()}>
                <Maximize2 />
              </MButton>
              <MMenu>
                <MMenuTrigger
                  render={
                    <button type="button" aria-label="Exporter" title="Exporter" className="flex size-8 cursor-pointer items-center justify-center rounded-full text-m-soft hover:bg-m-surface-3 hover:text-m-ink">
                      <Download className="size-4" />
                    </button>
                  }
                />
                <MMenuContent align="start" className="w-52">
                  <MMenuItem onClick={() => exporter("png")}>Image de la carte (PNG)</MMenuItem>
                  <MMenuItem onClick={() => exporter("entites")}>Entités (CSV)</MMenuItem>
                  <MMenuItem onClick={() => exporter("liens")}>Liens (CSV)</MMenuItem>
                </MMenuContent>
              </MMenu>
            </div>
            <label className="m-glass pointer-events-auto flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full pr-1 pl-3.5 sm:max-w-64">
              <Search className="size-3.5 shrink-0 text-m-muted" />
              <input
                value={filtre}
                onChange={(e) => setFiltre(e.target.value)}
                placeholder="Mettre en évidence…"
                aria-label="Mettre en évidence des entités"
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-m-muted"
              />
              {filtre && (
                <button type="button" aria-label="Effacer" onClick={() => setFiltre("")} className="flex size-7 cursor-pointer items-center justify-center rounded-full hover:bg-m-surface-3">
                  <X className="size-3.5" />
                </button>
              )}
            </label>
          </div>

          {modeLien && (
            <p role="status" className="absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-m-ink px-4 py-2 text-[13px] whitespace-nowrap text-white shadow-lg">
              {sourceLien ? <>Clique maintenant sur l’entité <b>cible</b></> : <>Clique sur l’entité <b>source</b> du lien</>} · Échap pour annuler
            </p>
          )}

          {transfo && (
            <p role="status" className="absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-m-ink px-4 py-2 text-[13px] whitespace-nowrap text-white shadow-lg">
              {TRANSFORMATIONS.find((t) => t.key === transfo)?.label}…
            </p>
          )}

          {inv && graphe.entites.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="pointer-events-auto max-w-sm rounded-[24px] bg-m-surface/90 p-6 text-center shadow-[0_10px_30px_rgba(15,17,15,.08)] backdrop-blur">
                <p className="text-[17px] font-medium tracking-[-0.02em]">Point de départ</p>
                <p className="mt-1.5 text-sm text-m-soft">
                  Ajoute la personne ou la société à examiner, puis lance une transformation pour découvrir ses liens.
                </p>
                <MButton className="mt-4" onClick={() => setEntiteDialog({ entite: null, lierA: null })}>
                  <Plus className="size-4" /> Ajouter une entité
                </MButton>
              </div>
            </div>
          )}

          {/* Légende */}
          {graphe.entites.length > 0 && (
            <div className="m-glass pointer-events-none absolute bottom-3 left-3 hidden flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] px-3 py-2 text-[11px] text-m-soft sm:flex">
              {(["faible", "moyen", "eleve"] as const).map((r) => (
                <span key={r} className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full border-2 bg-white" style={{ borderColor: RISQUE_META[r].couleur! }} /> Risque {RISQUE_META[r].label.toLowerCase()}
                </span>
              ))}
              <span className="flex items-center gap-1">
                <span className="w-4 border-t-2 border-dashed border-m-soft" /> À vérifier
              </span>
            </div>
          )}

          {/* Menu contextuel (clic droit) */}
          {menu && menuEntite && (
            <div
              role="menu"
              className="absolute z-10 w-64 rounded-[18px] bg-m-surface p-1.5 shadow-[0_16px_40px_rgba(15,17,15,.2)]"
              style={{ left: Math.min(menu.x + 8, 9999), top: menu.y + 8 }}
            >
              <p className="truncate px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-m-muted">{menuEntite.label}</p>
              {menuEntite.type !== "article" &&
                TRANSFORMATIONS.filter((t) => t.applicable(menuEntite)).map((t) => {
                  const Icon = t.icon
                  const ok = dispo ? dispo[t.source] : true
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="menuitem"
                      disabled={!ok || transfo !== null}
                      onClick={() => lancer(menuEntite, t.key)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-2.5 py-2 text-left text-[13px] hover:bg-m-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Icon className="size-4 shrink-0" /> {t.label}
                    </button>
                  )
                })}
              <div className="my-1 h-px bg-m-surface-3" />
              <button type="button" role="menuitem" onClick={() => { setMenu(null); actions.onAddLinked(menuEntite) }} className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-2.5 py-2 text-left text-[13px] hover:bg-m-surface-2">
                <Plus className="size-4" /> Entité liée
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenu(null); actions.onEdit(menuEntite) }} className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-2.5 py-2 text-left text-[13px] hover:bg-m-surface-2">
                <Pencil className="size-4" /> Modifier
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenu(null); actions.onDelete(menuEntite) }} className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-2.5 py-2 text-left text-[13px] text-m-orange-text hover:bg-m-peach/50">
                <Trash2 className="size-4" /> Supprimer
              </button>
            </div>
          )}
        </MCard>

        <MCard className={cn("xl:sticky xl:top-24 xl:max-h-[calc(100svh-120px)] xl:self-start xl:overflow-y-auto")}>
          <Inspector
            entites={graphe.entites}
            liens={graphe.liens}
            selection={selection}
            disponibilites={dispo}
            transfoEnCours={transfo}
            actions={actions}
          />
        </MCard>
      </div>

      <EntiteDialog
        open={Boolean(entiteDialog)}
        onOpenChange={(o) => !o && setEntiteDialog(null)}
        entite={entiteDialog?.entite ?? null}
        lierA={entiteDialog?.lierA}
        onSubmit={async (payload, lien) => {
          try {
            if (entiteDialog?.entite) {
              appliquer(await updateEntite(entiteDialog.entite.id_entite, payload))
            } else {
              const centre = entiteDialog?.lierA ? undefined : graphRef.current?.viewportCenter()
              const avant = new Set(graphe.entites.map((e) => e.id_entite))
              const g = await createEntite(id, {
                ...payload,
                description: payload.description ?? undefined,
                ...(centre ? { pos_x: centre.x + (Math.random() - 0.5) * 80, pos_y: centre.y + (Math.random() - 0.5) * 80 } : {}),
                ...(entiteDialog?.lierA && lien ? { lier_a: { entite_id: entiteDialog.lierA.id_entite, type: lien.type } } : {}),
              })
              appliquer(g)
              const nouvelle = g.entites.find((e) => !avant.has(e.id_entite))
              if (nouvelle) setSelection({ kind: "entite", id: nouvelle.id_entite })
            }
            setEntiteDialog(null)
          } catch (err) {
            erreur(err)
          }
        }}
      />

      <LienDialog
        source={paireLien ? (parId.get(paireLien[0]) ?? null) : null}
        cible={paireLien ? (parId.get(paireLien[1]) ?? null) : null}
        onClose={() => setPaireLien(null)}
        onSubmit={async (p) => {
          try {
            const g = await createLien(id, p)
            appliquer(g)
            setPaireLien(null)
          } catch (err) {
            erreur(err)
          }
        }}
      />

      <CandidatsDialog
        etat={candidats}
        onClose={() => setCandidats(null)}
        onImporter={async (c, mode) => {
          if (!candidats) return
          try {
            appliquer(await importerCandidat(candidats.entite.id_entite, candidats.source, c.id, mode))
            setCandidats(null)
          } catch (err) {
            erreur(err, "Import impossible")
          }
        }}
      />

      <MDialog open={Boolean(aConfirmer)} onOpenChange={(o) => !o && setAConfirmer(null)} title={aConfirmer?.titre ?? ""} description={aConfirmer?.texte}>
        <div className="flex justify-end gap-2">
          <MButton variant="light" onClick={() => setAConfirmer(null)}>
            Annuler
          </MButton>
          <MButton
            variant="danger"
            onClick={async () => {
              try {
                await aConfirmer?.action()
              } catch (err) {
                erreur(err)
              } finally {
                setAConfirmer(null)
              }
            }}
          >
            Supprimer
          </MButton>
        </div>
      </MDialog>
    </MainLayout>
  )
}
