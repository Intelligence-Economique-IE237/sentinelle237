import { useEffect, useState } from "react"
import type React from "react"
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react"
import { MMenu, MMenuContent, MMenuItem, MMenuSeparator, MMenuTrigger } from "@/components/mira/menu"
import { toast } from "@/components/mira/toast-manager"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { actualiserFluxAdmin, creerFluxAdmin, getAllFluxAdmin, importOpml, supprimerFluxAdmin, updateFluxAdmin, uploadFluxLogo } from "@/lib/api/admin"
import { getCategoriesFlux } from "@/lib/api/feeds"
import { FLUX_ZONES, type AdminFluxItem, type AdminFluxListParams, type CategorieFlux, type FluxZone } from "@/lib/api/types"
import { ApiError } from "@/lib/api/client"
import {
  MButton,
  MCard,
  MCardHeader,
  MDialog,
  MDot,
  MField,
  MHero,
  MInput,
  MPagination,
  MPill,
  MSegmented,
  MSelect,
  MSkeleton,
  MSwitch,
  MTextarea,
} from "@/components/mira/mira"
import { mButtonClasses } from "@/components/mira/mira-styles"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20
const DAY = 24 * 60 * 60 * 1000

const TH = "px-3 pb-3 text-left text-[12px] font-semibold text-m-soft"
const TD = "px-3 py-3 align-middle"

function formatDate(iso: string | null) {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })
}

/** Fraîcheur de la dernière collecte : < 24 h, < 7 j, au-delà / jamais. */
function freshnessDot(iso: string | null) {
  if (!iso) return "bg-m-ring"
  const age = Date.now() - new Date(iso).getTime()
  if (age < DAY) return "bg-sarc"
  if (age < 7 * DAY) return "bg-peche"
  return "bg-err"
}

type Filtre = "tous" | "officiels" | "catalogue" | "suspendus" | "erreurs"
const FILTRES: { value: Filtre; label: string }[] = [
  { value: "tous", label: "Toutes" },
  { value: "officiels", label: "Officielles" },
  { value: "catalogue", label: "Catalogue" },
  { value: "suspendus", label: "Suspendues" },
  { value: "erreurs", label: "En erreur" },
]
type Tri = NonNullable<AdminFluxListParams["tri"]>
const TRIS: { value: Tri; label: string }[] = [
  { value: "recent", label: "Ajout récent" },
  { value: "nom", label: "Nom" },
  { value: "articles", label: "Articles" },
  { value: "abonnes", label: "Abonnés" },
  { value: "collecte", label: "Collecte la plus ancienne" },
]
const PARAMS_FILTRE: Record<Filtre, Partial<AdminFluxListParams>> = {
  tous: {},
  officiels: { officiel: "oui" },
  catalogue: { catalogue: "oui" },
  suspendus: { actif: "non" },
  erreurs: { erreur: "oui", actif: "oui" },
}

const hote = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "")
  } catch {
    return u
  }
}

export function AdminFluxTab() {
  const [page, setPage] = useState(1)
  const [saisie, setSaisie] = useState("")
  const [q, setQ] = useState("")
  const [filtre, setFiltre] = useState<Filtre>("tous")
  const [tri, setTri] = useState<Tri>("recent")
  const [importOpen, setImportOpen] = useState(false)
  const [ajoutOpen, setAjoutOpen] = useState(false)
  const [logoFor, setLogoFor] = useState<AdminFluxItem | null>(null)
  const [couvertureFor, setCouvertureFor] = useState<AdminFluxItem | null>(null)
  const [modifFor, setModifFor] = useState<AdminFluxItem | null>(null)
  const [suppFor, setSuppFor] = useState<AdminFluxItem | null>(null)
  const [occupe, setOccupe] = useState<string | null>(null)

  // Recherche : on attend la fin de la frappe
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(saisie.trim())
      setPage(1)
    }, 350)
    return () => window.clearTimeout(t)
  }, [saisie])

  const {
    data: result,
    loading,
    refresh,
  } = useCachedFetch(
    `admin-flux:${page}:${q}:${filtre}:${tri}`,
    () => getAllFluxAdmin({ page, limit: PAGE_SIZE, q: q || undefined, tri, ...PARAMS_FILTRE[filtre] }),
    30 * 1000,
    [page, q, filtre, tri]
  )
  const { data: categoriesData } = useCachedFetch<CategorieFlux[]>("categories-flux", getCategoriesFlux, 30 * 60 * 1000)
  const categories = categoriesData ?? []
  const items = result?.flux ?? []
  const totalPages = result?.pagination.totalPages ?? 1
  const resume = result?.resume

  async function actualiser(item: AdminFluxItem) {
    setOccupe(item.id_flux)
    try {
      const r = await actualiserFluxAdmin(item.id_flux)
      toast.add({
        title: "Collecte terminée",
        description: `${item.nom} : ${r.nouveaux} nouvel${r.nouveaux > 1 ? "s" : ""} article${r.nouveaux > 1 ? "s" : ""} sur ${r.lus} lu${r.lus > 1 ? "s" : ""}.`,
        type: "success",
      })
    } catch (err) {
      toast.add({ title: "Collecte impossible", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    } finally {
      setOccupe(null)
      refresh()
    }
  }

  async function basculerActif(item: AdminFluxItem) {
    setOccupe(item.id_flux)
    try {
      await updateFluxAdmin(item.id_flux, { actif: item.actif === false })
      toast.add({
        title: item.actif === false ? "Source réactivée" : "Source suspendue",
        description: item.actif === false ? `${item.nom} sera de nouveau collectée.` : `${item.nom} n’est plus collectée. Ses articles restent visibles.`,
        type: "success",
      })
      refresh()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Impossible de modifier", type: "error" })
    } finally {
      setOccupe(null)
    }
  }

  async function basculerCatalogue(item: AdminFluxItem) {
    try {
      await updateFluxAdmin(item.id_flux, { is_suggestion: !item.is_suggestion })
      toast.add({ title: item.is_suggestion ? "Retirée du catalogue" : "Ajoutée au catalogue", description: item.nom, type: "success" })
      refresh()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Impossible de modifier", type: "error" })
    }
  }

  return (
    <>
      <MHero
        title="Flux."
        subtitle="Les sources surveillées par Sentinelle."
        stats={[
          { value: resume ? resume.total : "…", label: "Sources", dot: "bg-m-shiraz" },
          { value: resume ? resume.officiels : "…", label: "Officielles", dot: "bg-pri" },
          { value: resume ? resume.enErreur : "…", label: "En erreur", dot: "bg-err" },
          { value: resume ? resume.suspendus : "…", label: "Suspendues", dot: "bg-m-ring" },
        ]}
      />

      <MCard>
        <MCardHeader
          title="Sources"
          subtitle="Pastille sarcelle : collecte de moins de 24 h. Pêche : moins de 7 jours. Rouge : plus ancienne."
          action={
            <div className="flex gap-2">
              <MButton size="sm" variant="white" onClick={() => setImportOpen(true)}>
                <Upload className="size-3.5!" />
                <span className="max-sm:hidden">Importer un OPML</span>
                <span className="sm:hidden">OPML</span>
              </MButton>
              <MButton size="sm" onClick={() => setAjoutOpen(true)}>
                <Plus className="size-3.5!" />
                Ajouter
              </MButton>
            </div>
          }
        />

        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Rechercher une source</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-encre3" aria-hidden />
            <MInput value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="Nom, adresse ou organisme" className="pl-10" />
          </label>
          <MSelect ariaLabel="Trier" value={tri} onChange={(t) => (setTri(t), setPage(1))} options={TRIS} className="h-11 w-full lg:w-56" />
        </div>
        <div className="mt-3 overflow-x-auto [scrollbar-width:none]">
          <MSegmented value={filtre} onChange={(f) => (setFiltre(f), setPage(1))} items={FILTRES} />
        </div>

        <div className="-mx-3 mt-5 overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className={TH}>Source</th>
                <th className={cn(TH, "hidden text-right sm:table-cell")}>Articles</th>
                <th className={cn(TH, "hidden text-right sm:table-cell")}>Abonnés</th>
                <th className={cn(TH, "hidden lg:table-cell")}>Catégorie</th>
                <th className={cn(TH, "hidden md:table-cell")}>Dernière collecte</th>
                <th className={TH}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading &&
                items.length === 0 &&
                Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-3 py-1.5">
                      <MSkeleton className="h-12 rounded-2xl" />
                    </td>
                  </tr>
                ))}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-sm text-m-muted">
                    {q ? `Aucune source ne correspond à « ${q} »` : "Aucune source"}
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr
                  key={item.id_flux}
                  className={cn(
                    "[&>td]:border-t [&>td]:border-m-surface-3 hover:[&>td]:bg-m-surface-2 [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl",
                    item.actif === false && "opacity-60"
                  )}
                >
                  <td className={TD}>
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setLogoFor(item)}
                        title={item.logo ? "Changer le logo" : "Ajouter un logo"}
                        aria-label={item.logo ? `Changer le logo de ${item.nom}` : `Ajouter un logo à ${item.nom}`}
                        className={cn(
                          "flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full",
                          item.logo ? "bg-white ring-1 ring-ligne" : "bg-m-peach text-m-orange-text"
                        )}
                      >
                        {item.logo ? <img src={item.logo} alt="" className="size-6 object-contain" /> : <ImageOff className="size-4" />}
                      </button>
                      <div className="min-w-0">
                        <p className="flex max-w-[44ch] items-center gap-1.5">
                          <span className="truncate font-medium">{item.nom}</span>
                          {item.officiel && (
                            <MPill tone="lime" className="shrink-0">
                              Officiel{item.organisme ? ` · ${item.organisme}` : ""}
                            </MPill>
                          )}
                          {item.actif === false && <MPill className="shrink-0">Suspendue</MPill>}
                        </p>
                        <p className="max-w-[44ch] truncate text-[12px] text-m-soft">
                          <span className="uppercase">{item.type}</span> · {hote(item.lien_rss)}
                          {item.is_suggestion && " · catalogue"}
                        </p>
                        {item.derniere_erreur && item.actif !== false && (
                          <p className="flex max-w-[52ch] items-center gap-1 text-[12px] text-err" title={item.derniere_erreur}>
                            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{item.derniere_erreur}</span>
                          </p>
                        )}
                        <p className="flex items-center gap-1.5 text-[12px] text-m-soft md:hidden">
                          <MDot className={freshnessDot(item.last_crawled_at)} />
                          {formatDate(item.last_crawled_at)} · {item.nb_articles ?? 0} articles
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={cn(TD, "hidden text-right tabular-nums sm:table-cell")}>{item.nb_articles ?? "—"}</td>
                  <td className={cn(TD, "hidden text-right tabular-nums sm:table-cell")}>{item.nb_abonnes ?? "—"}</td>
                  <td className={cn(TD, "hidden lg:table-cell")}>
                    <CategorieSelect item={item} categories={categories} onUpdated={refresh} />
                  </td>
                  <td className={cn(TD, "hidden md:table-cell")}>
                    <span className="flex items-center gap-2 font-mono text-[12px] text-m-strong">
                      <MDot className={freshnessDot(item.last_crawled_at)} />
                      {formatDate(item.last_crawled_at)}
                    </span>
                  </td>
                  <td className={cn(TD, "w-12 text-right")}>
                    <MMenu>
                      <MMenuTrigger
                        render={
                          <button
                            type="button"
                            aria-label={`Actions pour ${item.nom}`}
                            disabled={occupe === item.id_flux}
                            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-groupe"
                          >
                            {occupe === item.id_flux ? <Loader2 className="size-[18px] animate-spin" /> : <MoreHorizontal className="size-[18px]" />}
                          </button>
                        }
                      />
                      <MMenuContent align="end">
                        <MMenuItem onClick={() => void actualiser(item)}>
                          <RefreshCw /> Collecter maintenant
                        </MMenuItem>
                        <MMenuItem onClick={() => setModifFor(item)}>
                          <Pencil /> Modifier
                        </MMenuItem>
                        <MMenuItem onClick={() => setCouvertureFor(item)}>
                          <MapPin /> Couverture et statut officiel
                        </MMenuItem>
                        <MMenuItem onClick={() => setLogoFor(item)}>
                          <ImageIcon /> Logo
                        </MMenuItem>
                        <MMenuItem onClick={() => void basculerCatalogue(item)}>
                          <BookOpen /> {item.is_suggestion ? "Retirer du catalogue" : "Ajouter au catalogue"}
                        </MMenuItem>
                        <MMenuItem onClick={() => window.open(item.url_site || item.lien_rss, "_blank", "noopener,noreferrer")}>
                          <ExternalLink /> Ouvrir le site
                        </MMenuItem>
                        <MMenuSeparator />
                        <MMenuItem onClick={() => void basculerActif(item)}>
                          {item.actif === false ? <Play /> : <Pause />} {item.actif === false ? "Réactiver la collecte" : "Suspendre la collecte"}
                        </MMenuItem>
                        <MMenuItem tone="danger" onClick={() => setSuppFor(item)}>
                          <Trash2 /> Supprimer
                        </MMenuItem>
                      </MMenuContent>
                    </MMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5">
          <MPagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      </MCard>

      <ImportOpmlDialog open={importOpen} onOpenChange={setImportOpen} onImported={refresh} />
      <AjoutDialog open={ajoutOpen} onClose={() => setAjoutOpen(false)} onSaved={refresh} />
      <ModifDialog flux={modifFor} onClose={() => setModifFor(null)} onSaved={refresh} />
      <SuppressionDialog flux={suppFor} onClose={() => setSuppFor(null)} onDeleted={refresh} />
      <LogoDialog flux={logoFor} onClose={() => setLogoFor(null)} onSaved={refresh} />
      <CouvertureDialog flux={couvertureFor} onClose={() => setCouvertureFor(null)} onSaved={refresh} />
    </>
  )
}

/** Nouvelle source : RSS détecté, sinon la page est lue directement (listes de PDF comprises). */
function AjoutDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [adresse, setAdresse] = useState("")
  const [nom, setNom] = useState("")
  const [catalogue, setCatalogue] = useState(true)
  const [officiel, setOfficiel] = useState(false)
  const [organisme, setOrganisme] = useState("")
  const [suivre, setSuivre] = useState(false)
  const [saving, setSaving] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const fermer = () => {
    setAdresse("")
    setNom("")
    setOfficiel(false)
    setOrganisme("")
    setErreur(null)
    onClose()
  }

  async function save() {
    if (adresse.trim().length < 3) return setErreur("Indique l’adresse du site, de la page ou du flux RSS.")
    setSaving(true)
    setErreur(null)
    try {
      const r = await creerFluxAdmin({
        identifiant: adresse.trim(),
        nom: nom.trim() || undefined,
        catalogue,
        officiel,
        organisme: officiel ? organisme.trim() || undefined : undefined,
        suivre,
      })
      toast.add({
        title: r.existait ? "Source déjà présente, réglages appliqués" : "Source ajoutée",
        description: `${r.flux.nom} · ${r.flux.type === "web" ? "page lue directement" : r.flux.type.toUpperCase()}`,
        type: "success",
      })
      onSaved()
      fermer()
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : "Impossible d’ajouter cette source")
    } finally {
      setSaving(false)
    }
  }

  return (
    <MDialog
      open={open}
      onOpenChange={(o) => !o && fermer()}
      title="Ajouter une source"
      description="Site, flux RSS ou page de communiqués. Sans RSS, la page est lue directement, PDF compris."
      footer={
        <>
          <MButton variant="white" onClick={fermer}>
            Annuler
          </MButton>
          <MButton onClick={save} disabled={saving}>
            {saving ? "Lecture de la source…" : "Ajouter"}
          </MButton>
        </>
      }
    >
      <MField label="Adresse" htmlFor="aj-adresse">
        <MInput id="aj-adresse" value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="https://www.beac.int/beac/communiques-de-presse/" />
      </MField>
      <MField label="Nom (facultatif)" htmlFor="aj-nom">
        <MInput id="aj-nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Repris du site s’il est vide" />
      </MField>
      <Bascule id="aj-catalogue" label="Proposer dans le catalogue" aide="Les utilisateurs peuvent la suivre." checked={catalogue} onChange={setCatalogue} />
      <Bascule id="aj-officiel" label="Source officielle" aide="Badge « Officiel » sur ses textes." checked={officiel} onChange={setOfficiel} />
      {officiel && (
        <MField label="Organisme émetteur" htmlFor="aj-organisme">
          <MInput id="aj-organisme" value={organisme} onChange={(e) => setOrganisme(e.target.value)} placeholder="COBAC, BEAC, MINFI…" />
        </MField>
      )}
      <Bascule id="aj-suivre" label="La suivre dans mon fil" checked={suivre} onChange={setSuivre} />
      {erreur && <p className="rounded-[12px] bg-err12 px-4 py-3 text-[13px] text-err">{erreur}</p>}
    </MDialog>
  )
}

function Bascule({ id, label, aide, checked, onChange }: { id: string; label: string; aide?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="ty-body">
        {label}
        {aide && <span className="block ty-foot text-encre2">{aide}</span>}
      </label>
      <MSwitch id={id} checked={checked} onChange={onChange} />
    </div>
  )
}

/** Nom, adresses et zone d'une source. */
function ModifDialog({ flux, onClose, onSaved }: { flux: AdminFluxItem | null; onClose: () => void; onSaved: () => void }) {
  const [nom, setNom] = useState("")
  const [lienRss, setLienRss] = useState("")
  const [urlSite, setUrlSite] = useState("")
  const [zone, setZone] = useState<FluxZone>("national" as FluxZone)
  const [pour, setPour] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  if (flux && pour !== flux.id_flux) {
    setPour(flux.id_flux)
    setNom(flux.nom)
    setLienRss(flux.lien_rss)
    setUrlSite(flux.url_site ?? "")
    setZone(flux.zone as FluxZone)
    setErreur(null)
  }

  async function save() {
    if (!flux) return
    setSaving(true)
    setErreur(null)
    try {
      await updateFluxAdmin(flux.id_flux, {
        ...(nom.trim() !== flux.nom ? { nom: nom.trim() } : {}),
        ...(lienRss.trim() !== flux.lien_rss ? { lien_rss: lienRss.trim() } : {}),
        ...(urlSite.trim() !== (flux.url_site ?? "") ? { url_site: urlSite.trim() || null } : {}),
        ...(zone !== flux.zone ? { zone } : {}),
      })
      toast.add({ title: "Source modifiée", description: nom.trim(), type: "success" })
      onSaved()
      onClose()
      setPour(null)
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : "Impossible d’enregistrer")
    } finally {
      setSaving(false)
    }
  }

  return (
    <MDialog
      open={!!flux}
      onOpenChange={(o) => !o && (onClose(), setPour(null))}
      title="Modifier la source"
      description="Après un changement d’adresse, utilise « Collecter maintenant » pour vérifier qu’elle répond."
      footer={
        <>
          <MButton variant="white" onClick={() => (onClose(), setPour(null))}>
            Annuler
          </MButton>
          <MButton onClick={save} disabled={saving || nom.trim().length < 2}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </MButton>
        </>
      }
    >
      <MField label="Nom" htmlFor="mo-nom">
        <MInput id="mo-nom" value={nom} onChange={(e) => setNom(e.target.value)} />
      </MField>
      <MField label="Adresse collectée (flux RSS ou page)" htmlFor="mo-rss">
        <MInput id="mo-rss" value={lienRss} onChange={(e) => setLienRss(e.target.value)} />
      </MField>
      <MField label="Site" htmlFor="mo-site">
        <MInput id="mo-site" value={urlSite} onChange={(e) => setUrlSite(e.target.value)} placeholder="https://" />
      </MField>
      <MField label="Zone" htmlFor="mo-zone">
        <MSelect ariaLabel="Zone" value={zone} onChange={setZone} options={ZONE_OPTIONS} className="h-11 w-full" />
      </MField>
      {erreur && <p className="rounded-[12px] bg-err12 px-4 py-3 text-[13px] text-err">{erreur}</p>}
    </MDialog>
  )
}

/** Suppression définitive, avec ce qu'elle emporte. */
function SuppressionDialog({ flux, onClose, onDeleted }: { flux: AdminFluxItem | null; onClose: () => void; onDeleted: () => void }) {
  const [saving, setSaving] = useState(false)
  async function supprimer() {
    if (!flux) return
    setSaving(true)
    try {
      const r = await supprimerFluxAdmin(flux.id_flux)
      toast.add({ title: "Source supprimée", description: `${r.nom} · ${r.articles} articles retirés`, type: "success" })
      onDeleted()
      onClose()
    } catch (err) {
      toast.add({ title: "Suppression impossible", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    } finally {
      setSaving(false)
    }
  }
  return (
    <MDialog
      open={!!flux}
      onOpenChange={(o) => !o && onClose()}
      title={flux ? `Supprimer « ${flux.nom} » ?` : ""}
      description={
        flux
          ? `Ses ${flux.nb_articles ?? 0} articles disparaissent du fil, des revues et des notes, et ${flux.nb_abonnes ?? 0} abonné${(flux.nb_abonnes ?? 0) > 1 ? "s" : ""} perdent cette source. C’est définitif. Pour arrêter seulement la collecte, suspends-la plutôt.`
          : undefined
      }
      footer={
        <>
          <MButton variant="white" onClick={onClose}>
            Annuler
          </MButton>
          <MButton variant="danger" onClick={supprimer} disabled={saving}>
            {saving ? "Suppression…" : "Supprimer définitivement"}
          </MButton>
        </>
      }
    />
  )
}

const ZONE_OPTIONS = FLUX_ZONES.map((z) => ({ value: z, label: z.charAt(0).toUpperCase() + z.slice(1) }))

const AUCUNE = "__aucune__"

/** Sélecteur de catégorie en ligne : l'enregistrement part dès le choix. */
function CategorieSelect({
  item,
  categories,
  onUpdated,
}: {
  item: AdminFluxItem
  categories: CategorieFlux[]
  onUpdated: () => void
}) {
  const [categorieId, setCategorieId] = useState<string>(item.categorie_id ?? AUCUNE)
  const [saving, setSaving] = useState(false)

  const options = [
    { value: AUCUNE, label: "Aucune" },
    ...categories.map((c) => ({
      value: c.id_categorie,
      label: c.libelle,
      icon: <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.couleur }} />,
    })),
  ]

  async function handleChange(next: string) {
    if (next === categorieId) return
    const previous = categorieId
    setCategorieId(next)
    setSaving(true)
    try {
      await updateFluxAdmin(item.id_flux, { categorie_id: next === AUCUNE ? null : next })
      const libelle = categories.find((c) => c.id_categorie === next)?.libelle ?? "aucune"
      toast.add({ title: "Catégorie mise à jour", description: `${item.nom} → ${libelle}`, type: "success" })
      onUpdated()
    } catch (err) {
      setCategorieId(previous)
      const message = err instanceof ApiError ? err.message : "Impossible de modifier la catégorie"
      toast.add({ title: "Erreur", description: message, type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <MSelect
      ariaLabel={`Catégorie de ${item.nom}`}
      value={categorieId}
      onChange={handleChange}
      options={options}
      className={cn("h-8 w-44 pr-2 pl-3 text-[13px]", saving && "opacity-60")}
    />
  )
}

function ImportOpmlDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => void
}) {
  const [mode, setMode] = useState<"url" | "content">("url")
  const [opmlUrl, setOpmlUrl] = useState("")
  const [opmlContent, setOpmlContent] = useState("")
  const [zone, setZone] = useState("")
  const [importing, setImporting] = useState(false)

  async function handleImport() {
    if (mode === "url" && !opmlUrl.trim()) return
    if (mode === "content" && !opmlContent.trim()) return
    setImporting(true)
    try {
      const res = await importOpml({
        opmlUrl: mode === "url" ? opmlUrl : undefined,
        opmlContent: mode === "content" ? opmlContent : undefined,
        zone: zone || undefined,
      })
      toast.add({
        title: "Import terminé",
        description: `${res.importedCount} flux importés, ${res.skippedCount} ignorés`,
        type: "success",
      })
      onImported()
      onOpenChange(false)
      setOpmlUrl("")
      setOpmlContent("")
      setZone("")
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Impossible d'importer le fichier OPML"
      toast.add({ title: "Erreur", description: message, type: "error" })
    } finally {
      setImporting(false)
    }
  }

  return (
    <MDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Importer un OPML"
      description="Import en masse de flux depuis une URL ou un contenu OPML."
      footer={
        <>
          <MButton variant="light" onClick={() => onOpenChange(false)} disabled={importing}>
            Annuler
          </MButton>
          <MButton onClick={handleImport} disabled={importing}>
            {importing ? "Import en cours…" : "Importer"}
          </MButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <MSegmented
          value={mode}
          onChange={setMode}
          className="w-full"
          itemClassName="flex-1"
          items={[
            { value: "url", label: "Depuis une URL" },
            { value: "content", label: "Coller le contenu" },
          ]}
        />
        {mode === "url" ? (
          <MField label="URL du fichier OPML" htmlFor="opmlUrl">
            <MInput
              id="opmlUrl"
              type="url"
              value={opmlUrl}
              onChange={(e) => setOpmlUrl(e.target.value)}
              placeholder="https://exemple.com/flux.opml"
            />
          </MField>
        ) : (
          <MField label="Contenu OPML" htmlFor="opmlContent">
            <MTextarea
              id="opmlContent"
              value={opmlContent}
              onChange={(e) => setOpmlContent(e.target.value)}
              rows={6}
              className="font-mono text-[12px]"
              placeholder="<opml>…</opml>"
            />
          </MField>
        )}
        <MField label="Zone" hint="(optionnel)" htmlFor="zone">
          <MInput id="zone" value={zone} onChange={(e) => setZone(e.target.value)} placeholder="ex : afrique" />
        </MField>
      </div>
    </MDialog>
  )
}

/** Réduit une image matricielle à 256 px max (PNG) pour garder des logos légers. SVG et ICO restent tels quels. */
async function prepareLogo(file: File): Promise<{ blob: Blob; name: string }> {
  if (file.type === "image/svg+xml" || /icon/.test(file.type)) return { blob: file, name: file.name }
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("Image illisible"))
      el.src = url
    })
    const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight))
    if (scale === 1 && file.size < 200 * 1024) return { blob: file, name: file.name }
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Conversion impossible"))), "image/png")
    )
    return { blob, name: file.name.replace(/\.[^.]+$/, "") + ".png" }
  } finally {
    URL.revokeObjectURL(url)
  }
}

const LOGO_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/x-icon,image/vnd.microsoft.icon,.ico"

/** Ajout ou remplacement du logo d'un flux : fichier importé ou lien vers une image. */
function LogoDialog({ flux, onClose, onSaved }: { flux: AdminFluxItem | null; onClose: () => void; onSaved: () => void }) {
  const [url, setUrl] = useState("")
  const [file, setFile] = useState<{ blob: Blob; name: string; preview: string } | null>(null)
  const [broken, setBroken] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lastId, setLastId] = useState<string | null>(null)
  if (flux && flux.id_flux !== lastId) {
    setLastId(flux.id_flux)
    setUrl(flux.logo && /^https?:/i.test(flux.logo) ? flux.logo : "")
    setFile(null)
    setBroken(false)
  }
  const validUrl = /^https?:\/\/\S+$/i.test(url.trim())
  const preview = file?.preview ?? (validUrl ? url.trim() : flux?.logo ?? null)
  const canSave = !saving && !broken && (!!file || (validUrl && url.trim() !== flux?.logo))

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0]
    e.target.value = ""
    if (!picked) return
    try {
      const prepared = await prepareLogo(picked)
      if (prepared.blob.size > 1024 * 1024) {
        toast.add({ title: "Logo trop lourd", description: "1 Mo maximum", type: "error" })
        return
      }
      if (file) URL.revokeObjectURL(file.preview)
      setFile({ ...prepared, preview: URL.createObjectURL(prepared.blob) })
      setBroken(false)
    } catch {
      toast.add({ title: "Erreur", description: "Cette image ne peut pas être lue", type: "error" })
    }
  }

  async function save() {
    if (!flux || !canSave) return
    setSaving(true)
    try {
      if (file) await uploadFluxLogo(flux.id_flux, file.blob, file.name)
      else await updateFluxAdmin(flux.id_flux, { logo: url.trim() })
      toast.add({ title: "Logo enregistré", description: flux.nom, type: "success" })
      onSaved()
      onClose()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Impossible d’enregistrer le logo", type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <MDialog
      open={!!flux}
      onOpenChange={(open) => !open && onClose()}
      title={flux?.logo ? "Changer le logo" : "Ajouter un logo"}
      description={flux?.nom}
      footer={
        <>
          <MButton variant="white" onClick={onClose}>
            Annuler
          </MButton>
          <MButton onClick={save} disabled={!canSave}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </MButton>
        </>
      }
    >
      <div className="flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
          {preview && !broken ? (
            <img src={preview} alt="Aperçu du logo" className="size-11 object-contain" onError={() => setBroken(true)} />
          ) : (
            <ImageOff className="size-6 text-[#999]" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <label className={mButtonClasses("white", "md", "w-full cursor-pointer")}>
            <Upload /> {file ? "Choisir un autre fichier" : "Importer un fichier"}
            <input type="file" accept={LOGO_ACCEPT} className="sr-only" onChange={onPick} />
          </label>
          <p className="mt-1.5 truncate text-[12px] text-m-soft">{file ? file.name : "PNG, JPG, WEBP, GIF, SVG ou ICO · 1 Mo max"}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 text-[12px] text-m-soft">
        <span className="h-px flex-1 bg-m-line" /> ou un lien <span className="h-px flex-1 bg-m-line" />
      </div>

      <MField label="URL du logo" htmlFor="flux-logo">
        <MInput
          id="flux-logo"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setBroken(false)
            if (file) {
              URL.revokeObjectURL(file.preview)
              setFile(null)
            }
          }}
          placeholder="https://exemple.cm/logo.png"
        />
      </MField>
      {broken && <p className="-mt-3 text-[12px] text-m-orange-text">Cette image ne se charge pas.</p>}
    </MDialog>
  )
}

/** Couverture géographique d'un média : sert aux suggestions de l'accueil (ville, région, pays). */
function CouvertureDialog({ flux, onClose, onSaved }: { flux: AdminFluxItem | null; onClose: () => void; onSaved: () => void }) {
  const [pays, setPays] = useState("")
  const [region, setRegion] = useState("")
  const [ville, setVille] = useState("")
  const [officiel, setOfficiel] = useState(false)
  const [organisme, setOrganisme] = useState("")
  const [saving, setSaving] = useState(false)
  const [pour, setPour] = useState<string | null>(null)

  if (flux && pour !== flux.id_flux) {
    setPour(flux.id_flux)
    setPays(flux.pays ?? "")
    setRegion(flux.region ?? "")
    setVille(flux.ville ?? "")
    setOfficiel(!!flux.officiel)
    setOrganisme(flux.organisme ?? "")
  }

  async function save() {
    if (!flux) return
    setSaving(true)
    try {
      await updateFluxAdmin(flux.id_flux, {
        pays: pays.trim() || null,
        region: region.trim() || null,
        ville: ville.trim() || null,
        officiel,
        organisme: officiel ? organisme.trim() || null : null,
      })
      onSaved()
      onClose()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Impossible d’enregistrer", type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <MDialog
      open={!!flux}
      onOpenChange={(open) => !open && onClose()}
      title="Couverture et statut"
      description={flux ? `${flux.nom} · laisse vide ce qui ne s’applique pas (un média national n’a pas de ville).` : undefined}
      footer={
        <>
          <MButton variant="white" onClick={onClose}>
            Annuler
          </MButton>
          <MButton onClick={save} disabled={saving}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </MButton>
        </>
      }
    >
      <MField label="Pays" htmlFor="couv-pays">
        <MInput id="couv-pays" value={pays} onChange={(e) => setPays(e.target.value)} placeholder="Cameroun" />
      </MField>
      <MField label="Région" htmlFor="couv-region">
        <MInput id="couv-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Littoral" />
      </MField>
      <MField label="Ville" htmlFor="couv-ville">
        <MInput id="couv-ville" value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Douala" />
      </MField>
      <div className="flex items-center justify-between gap-4 border-t border-ligne pt-4">
        <label htmlFor="couv-officiel" className="ty-body">
          Source officielle
          <span className="block ty-foot text-encre2">Journal officiel, régulateur, ministère… Ses textes portent le badge « Officiel ».</span>
        </label>
        <MSwitch id="couv-officiel" checked={officiel} onChange={setOfficiel} />
      </div>
      {officiel && (
        <MField label="Organisme émetteur" htmlFor="couv-organisme">
          <MInput id="couv-organisme" value={organisme} onChange={(e) => setOrganisme(e.target.value)} placeholder="COBAC, BEAC, MINFI…" />
        </MField>
      )}
    </MDialog>
  )
}
