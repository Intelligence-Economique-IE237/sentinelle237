import { useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import { useSearchParams } from "react-router-dom"
import { Download, FileText, Sparkles, Trash2, Upload } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { Bouton, Message, Selecteur, Spinner } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { toast } from "@/components/mira/toast-manager"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { getDossiers } from "@/lib/api/dossiers"
import { getMyFluxes } from "@/lib/api/feeds"
import { genererRevue, getRevues, getTemplates, supprimerTemplate, telechargerRevue, uploadTemplate } from "@/lib/api/revues"
import type { Dossier, Flux, ModeleRevue, Revue, TypeNote } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const TYPES: { id: TypeNote; label: string }[] = [
  { id: "note_synthese", label: "Note de synthèse" },
  { id: "note_veille", label: "Note de veille" },
  { id: "revue_de_presse", label: "Revue de presse" },
  { id: "note_alerte", label: "Note d’alerte" },
  { id: "note_profil", label: "Note de profil" },
]
const PERIODES = [
  { jours: 1, label: "Jour", titre: "du jour" },
  { jours: 7, label: "Semaine", titre: "de la semaine" },
  { jours: 30, label: "Mois", titre: "du mois" },
]
const TOUTES = "Toutes mes sources"

const taille = (o: number | null) =>
  o == null ? "" : o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toFixed(1)} Mo`
const quand = (d: string) => {
  const x = new Date(d)
  const jour = x.toDateString() === new Date().toDateString() ? "aujourd’hui" : x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })
  return `${jour} ${x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
}

/**
 * Cauri IA (maquette V3). La revue de presse est disponible : elle est mise en forme dans ton
 * modèle (PDF ou Word). Les autres notes seront rédigées par le modèle installé sur nos serveurs.
 */
export default function Cauri() {
  const [params, setParams] = useSearchParams()
  const [type, setType] = useState<TypeNote>("revue_de_presse")
  const [jours, setJours] = useState(7)
  const [perimetre, setPerimetre] = useState(TOUTES)
  const [modeleId, setModeleId] = useState("")
  const [modeles, setModeles] = useState<ModeleRevue[] | null>(null)
  const [revues, setRevues] = useState<Revue[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [generation, setGeneration] = useState(false)
  const [envoi, setEnvoi] = useState<number | null>(null)
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null)
  const fichierRef = useRef<HTMLInputElement>(null)
  const modelesRef = useRef<HTMLElement>(null)

  const { data: feeds } = useCachedFetch<Flux[]>("feeds", getMyFluxes, 2 * 60 * 1000)
  const { data: dossiers } = useCachedFetch<Dossier[]>("dossiers", getDossiers, 2 * 60 * 1000)

  useEffect(() => {
    getTemplates().then(setModeles).catch(() => setModeles([]))
    getRevues().then(setRevues).catch(() => setRevues([]))
  }, [])

  // Lien « Ajouter un modèle » depuis le profil
  useEffect(() => {
    if (params.get("modeles") === "1") {
      modelesRef.current?.scrollIntoView({ block: "start" })
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const disponible = type === "revue_de_presse"
  const libelle = TYPES.find((t) => t.id === type)!.label
  const modelesDuType = useMemo(() => (modeles ?? []).filter((m) => m.type_note === type && m.disponible), [modeles, type])
  const modeleChoisi = modelesDuType.find((m) => m.id_modele === modeleId) ?? modelesDuType[0]
  const enquetes = dossiers ?? []

  async function rediger(e: React.FormEvent) {
    e.preventDefault()
    if (!modeleChoisi) return
    const dossier = enquetes.find((d) => `Enquête · ${d.nom}` === perimetre)
    const fluxIds = (feeds ?? []).map((f) => f.id_flux)
    if (!dossier && fluxIds.length === 0) {
      setErreur("Tu ne suis encore aucune source.")
      return
    }
    setGeneration(true)
    setErreur(null)
    try {
      const periode = PERIODES.find((p) => p.jours === jours)!
      const titre = `Revue de presse ${periode.titre} · ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`
      const revue = await genererRevue({
        modele_id: modeleChoisi.id_modele,
        titre,
        jours,
        ...(dossier ? { dossier_id: dossier.id_dossier } : { flux_ids: fluxIds }),
      })
      setRevues((l) => [revue, ...(l ?? [])])
      await telechargerRevue(revue)
      toast.add({ title: "Revue prête", description: `${revue.nb_articles ?? 0} articles · ${revue.format === "docx" ? "Word" : "PDF"}`, type: "success" })
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setGeneration(false)
    }
  }

  async function envoyer(f: File) {
    setErreurEnvoi(null)
    if (!/\.(pdf|docx)$/i.test(f.name)) {
      setErreurEnvoi("Choisis un fichier PDF ou Word (.docx).")
      return
    }
    if (f.size > 10 * 1024 * 1024) {
      setErreurEnvoi("Le fichier dépasse 10 Mo.")
      return
    }
    setEnvoi(0)
    try {
      const m = await uploadTemplate(f, type, setEnvoi)
      setModeles((l) => [m, ...(l ?? [])])
      setModeleId(m.id_modele)
      toast.add({ title: "Modèle ajouté", description: m.nom, type: "success" })
    } catch (err) {
      setErreurEnvoi(messageErreur(err))
    } finally {
      setEnvoi(null)
    }
  }

  async function supprimer(m: ModeleRevue) {
    if (!window.confirm(`Supprimer le modèle « ${m.nom} » ? Les revues produites avec ce modèle seront aussi supprimées.`)) return
    try {
      await supprimerTemplate(m.id_modele)
      setModeles((l) => (l ?? []).filter((x) => x.id_modele !== m.id_modele))
      getRevues().then(setRevues).catch(() => undefined)
    } catch (err) {
      toast.add({ title: "Suppression impossible", description: messageErreur(err), type: "error" })
    }
  }

  return (
    <MainLayout active={{ type: "dashboard" }} mobileEntete="aucun">
      <div className="mx-auto w-full max-w-[720px]">
        <h1 className="pt-1 ty-lt">Cauri IA</h1>
        <p className="mt-1 ty-sub text-encre2">Tes notes rédigées à partir de tes sources, dans la forme de tes modèles.</p>

        <form onSubmit={rediger} noValidate>
          <p className="mt-5 ty-foot text-encre2">Type de document</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Type de document">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={type === t.id}
                onClick={() => {
                  setType(t.id)
                  setErreur(null)
                }}
                className={cn(
                  "h-9 cursor-pointer rounded-full border px-3.5 ty-sub font-medium",
                  type === t.id ? "border-pri bg-pri text-surpri" : "border-ligne bg-fond text-encre hover:bg-groupe"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {disponible ? (
            <>
              <p className="mt-4 mb-2 ty-foot text-encre2">Période</p>
              <div role="radiogroup" aria-label="Période" className="grid grid-cols-3 rounded-[10px] bg-groupe p-0.5">
                {PERIODES.map((p) => (
                  <button
                    key={p.jours}
                    type="button"
                    role="radio"
                    aria-checked={jours === p.jours}
                    onClick={() => setJours(p.jours)}
                    className={cn(
                      "h-8 cursor-pointer rounded-[8px] ty-sub",
                      jours === p.jours && "bg-fond font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Selecteur
                  label="Sources"
                  options={[TOUTES, ...enquetes.map((d) => `Enquête · ${d.nom}`)]}
                  value={perimetre}
                  onChange={setPerimetre}
                />
                {modelesDuType.length > 0 ? (
                  <Selecteur
                    label="Modèle de document"
                    options={modelesDuType.map((m) => m.nom)}
                    value={modeleChoisi?.nom ?? ""}
                    onChange={(nom) => setModeleId(modelesDuType.find((m) => m.nom === nom)?.id_modele ?? "")}
                  />
                ) : (
                  <div>
                    <p className="ty-foot text-encre2">Modèle de document</p>
                    <button
                      type="button"
                      onClick={() => fichierRef.current?.click()}
                      className="mt-2 flex h-[50px] w-full cursor-pointer items-center gap-2 rounded-[12px] border border-dashed border-pri50 px-4 ty-sub font-medium text-pri"
                    >
                      <Upload className="size-4" aria-hidden /> Ajoute d’abord un modèle
                    </button>
                  </div>
                )}
              </div>
              {erreur && (
                <div className="mt-4">
                  <Message>{erreur}</Message>
                </div>
              )}
              <Bouton type="submit" className="mt-5" disabled={!modeleChoisi} chargement={generation}>
                {generation ? "Rédaction…" : "Rédiger la revue de presse"}
              </Bouton>
            </>
          ) : (
            <div className="mt-5 rounded-[20px] bg-peche25 p-5">
              <Sparkles className="size-6 text-encre" strokeWidth={1.8} aria-hidden />
              <p className="mt-3 ty-hl">Bientôt avec Cauri IA</p>
              <p className="mt-1 ty-sub text-encre2">
                La {libelle.toLowerCase()} sera rédigée par Cauri IA, installé sur nos serveurs, à partir des articles de la
                période, de la catégorie et de la zone choisies. Tu peux déjà ajouter tes modèles pour ce type de note.
              </p>
            </div>
          )}
        </form>

        {(revues ?? []).length > 0 && (
          <section className="mt-8" aria-labelledby="titre-recents">
            <h2 id="titre-recents" className="ty-t3">
              Récents
            </h2>
            <ul className="mt-1">
              {(revues ?? []).slice(0, 8).map((r) => (
                <li key={r.id_revue}>
                  <button
                    type="button"
                    onClick={() =>
                      void telechargerRevue(r).catch((err) =>
                        toast.add({ title: "Téléchargement impossible", description: messageErreur(err), type: "error" })
                      )
                    }
                    className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 border-b border-ligne text-left"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-peche25">
                      <FileText className="size-[18px]" strokeWidth={1.8} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate ty-hl">{r.titre}</span>
                      <span className="block ty-foot text-encre2">
                        {r.format === "docx" ? "Word" : "PDF"} · {r.nb_articles ?? "?"} articles · {quand(r.createdAt)}
                      </span>
                    </span>
                    <Download className="size-[18px] shrink-0 text-encre3" aria-label="Télécharger" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section ref={modelesRef} className="mt-8 scroll-mt-6" aria-labelledby="titre-modeles">
          <div className="flex items-center">
            <h2 id="titre-modeles" className="flex-1 ty-t3">
              Mes modèles
            </h2>
            <button
              type="button"
              onClick={() => fichierRef.current?.click()}
              disabled={envoi !== null}
              className="flex min-h-11 cursor-pointer items-center gap-1.5 ty-sub font-semibold text-pri disabled:opacity-60"
            >
              {envoi !== null ? <Spinner className="size-4" /> : <Upload className="size-4" aria-hidden />}
              {envoi !== null ? `Envoi ${envoi} %` : "Ajouter (PDF ou Word)"}
            </button>
          </div>
          <p className="ty-foot text-encre2">
            Le modèle ajouté sert pour « {libelle} ». Chaque fichier est vérifié avant d’être enregistré dans ton compte : pas de
            macros, de scripts ni de fichiers joints, 10 Mo au plus. Dans un modèle Word, tu peux placer les repères {"{{titre}}"},{" "}
            {"{{date}}"} et {"{{contenu}}"}.
          </p>
          <input
            ref={fichierRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (f) void envoyer(f)
            }}
          />
          {erreurEnvoi && (
            <div className="mt-3">
              <Message>{erreurEnvoi}</Message>
            </div>
          )}
          {!modeles ? (
            <div aria-hidden className="mt-3 h-16 animate-pulse rounded-[12px] bg-groupe" />
          ) : modeles.length === 0 ? (
            <p className="mt-3 ty-sub text-encre2">Aucun modèle pour l’instant.</p>
          ) : (
            <ul className="mt-2">
              {modeles.map((m) => (
                <li key={m.id_modele} className="flex min-h-[60px] items-center gap-3 border-b border-ligne py-2">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-[10px] text-[11px] font-bold",
                      m.type === "docx" ? "bg-pri12 text-pri" : "bg-err12 text-err"
                    )}
                  >
                    {m.type === "docx" ? "DOCX" : "PDF"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate ty-hl">{m.nom}</span>
                    <span className={cn("block ty-foot", m.disponible ? "text-encre2" : "text-err")}>
                      {m.disponible
                        ? `${TYPES.find((t) => t.id === m.type_note)?.label ?? ""} · ${taille(m.taille)}`
                        : "Fichier perdu lors d’une mise à jour : supprime-le et charge-le à nouveau"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void supprimer(m)}
                    aria-label={`Supprimer ${m.nom}`}
                    className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-groupe hover:text-err"
                  >
                    <Trash2 className="size-[18px]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </MainLayout>
  )
}
