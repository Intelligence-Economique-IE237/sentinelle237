import { useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import { useSearchParams } from "react-router-dom"
import { AlertCircle, Download, FileText, RotateCcw, Sparkles, Trash2, Upload, X } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { Bouton, Champ, Message, Selecteur, Spinner } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { Typographie } from "@/components/v3/Typographie"
import { BandeauAbonnement } from "@/components/v3/BandeauAbonnement"
import { useAbonnement } from "@/hooks/useAbonnement"
import { toast } from "@/components/mira/toast-manager"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { getDossiers } from "@/lib/api/dossiers"
import { getMyFluxes } from "@/lib/api/feeds"
import { genererRevue, getRevues, getTemplates, supprimerTemplate, telechargerRevue, uploadTemplate } from "@/lib/api/revues"
import type { Dossier, Flux, ModeleRevue, Revue, TypeNote } from "@/lib/api/types"
import { CATEGORIES_ARTICLE, type CategorieArticle } from "@/lib/api/reco"
import {
  demanderNote,
  getEtatCauri,
  getNotesCauri,
  supprimerNote,
  telechargerNote,
  type DemandeNote,
  type EtatCauri,
  type NoteCauri,
  type TypeCauri,
} from "@/lib/api/cauri"
import { REGIONS } from "@/lib/zones"
import { cn } from "@/lib/utils"

const TYPES: { id: TypeNote; label: string }[] = [
  { id: "note_synthese", label: "Note de synthèse" },
  { id: "note_veille", label: "Note de veille" },
  { id: "revue_de_presse", label: "Revue de presse" },
  { id: "note_alerte", label: "Note d’alerte" },
  // Note de profil gelée : le code reste, elle n'est plus proposée
]
const PERIODES = [
  { jours: 1, label: "Jour", titre: "du jour" },
  { jours: 7, label: "Semaine", titre: "de la semaine" },
  { jours: 30, label: "Mois", titre: "du mois" },
]
const TOUTES = "Toutes mes sources"
const SANS_MODELE = "Sans modèle (PDF simple)"
const AUCUN = "aucun"
const TOUTE_ZONE = "Toute zone"
const CAMEROUN = "Cameroun (tout le pays)"
const ZONES = [TOUTE_ZONE, CAMEROUN, ...Object.keys(REGIONS.CM).map((r) => `Région · ${r}`)]
const EN_COURS = new Set(["en_attente", "en_cours"])

/** Ce que chaque note apporte, affiché sous le formulaire. */
const AIDE: Record<TypeCauri, string> = {
  note_synthese: "Objet, contexte, faits marquants, analyse, perspectives et recommandations.",
  note_veille: "L’essentiel de la période, les faits marquants par thème, les signaux faibles et les points de vigilance.",
  note_alerte: "Ce qui se passe, les faits établis, le niveau de risque, les impacts et les actions immédiates.",
  note_profil: "Identité, activités, actualité récente, relations et points d’attention d’un acteur cité dans tes sources.",
}
const duree = (s: number) => (s < 90 ? `${s} s` : `${Math.round(s / 60)} min`)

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
  const [type, setType] = useState<TypeNote>("note_synthese")
  // Aucune catégorie cochée = toutes
  const [categories, setCategories] = useState<CategorieArticle[]>([])
  const [zone, setZone] = useState(TOUTE_ZONE)
  const [sujet, setSujet] = useState("")
  const [notes, setNotes] = useState<NoteCauri[] | null>(null)
  const [etat, setEtat] = useState<EtatCauri | null>(null)
  const [demande, setDemande] = useState(false)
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

  const { etat: abonnement, premium } = useAbonnement()
  const { data: feeds } = useCachedFetch<Flux[]>("feeds", getMyFluxes, 2 * 60 * 1000)
  const { data: dossiers } = useCachedFetch<Dossier[]>("dossiers", getDossiers, 2 * 60 * 1000)

  useEffect(() => {
    getTemplates().then(setModeles).catch(() => setModeles([]))
    getRevues().then(setRevues).catch(() => setRevues([]))
    getNotesCauri().then(setNotes).catch(() => setNotes([]))
    getEtatCauri().then(setEtat).catch(() => setEtat(null))
  }, [])

  // Suivi des notes en préparation : on relit la liste toutes les 3 s tant qu'il en reste
  const enPreparation = (notes ?? []).some((n) => EN_COURS.has(n.statut))
  useEffect(() => {
    if (!enPreparation) return
    const t = window.setInterval(() => {
      getNotesCauri()
        .then((suivantes) => {
          setNotes((avant) => {
            for (const n of suivantes) {
              const a = avant?.find((x) => x.id_note === n.id_note)
              if (a && EN_COURS.has(a.statut) && n.statut === "terminee") {
                toast.add({ title: "Ta note est prête", description: n.titre, type: "success" })
              }
            }
            return suivantes
          })
        })
        .catch(() => undefined)
    }, 3000)
    return () => window.clearInterval(t)
  }, [enPreparation])

  // Lien d'une notification : ?note=… met la note en avant
  const noteVisee = params.get("note")

  // Lien « Ajouter un modèle » depuis le profil
  useEffect(() => {
    if (params.get("modeles") === "1") {
      modelesRef.current?.scrollIntoView({ block: "start" })
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const estRevue = type === "revue_de_presse"
  const libelle = TYPES.find((t) => t.id === type)!.label
  const modelesDuType = useMemo(() => (modeles ?? []).filter((m) => m.type_note === type && m.disponible), [modeles, type])
  // Par défaut le premier modèle du type ; « Sans modèle » ne vaut que s'il est choisi
  const modeleChoisi = modeleId === AUCUN && !estRevue ? undefined : (modelesDuType.find((m) => m.id_modele === modeleId) ?? modelesDuType[0])
  const enquetes = dossiers ?? []
  const recents = useMemo(
    () =>
      [
        ...(notes ?? []).map((note) => ({ genre: "note" as const, date: note.createdAt, note })),
        ...(revues ?? []).map((revue) => ({ genre: "revue" as const, date: revue.createdAt, revue })),
      ]
        .sort((x, y) => y.date.localeCompare(x.date))
        .slice(0, 12),
    [notes, revues]
  )

  async function rediger(e: React.FormEvent) {
    e.preventDefault()
    if (!estRevue) return void demanderACauri()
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
        ...(categories.length ? { categories } : {}),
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

  function demandeCourante(): DemandeNote {
    const dossier = enquetes.find((d) => `Enquête · ${d.nom}` === perimetre)
    return {
      type_note: type as TypeCauri,
      jours,
      categories,
      pays: zone === TOUTE_ZONE ? null : "Cameroun",
      region: zone.startsWith("Région · ") ? zone.slice(9) : null,
      dossier_id: dossier?.id_dossier ?? null,
      sujet: sujet.trim() || null,
      modele_id: modeleChoisi?.id_modele ?? null,
    }
  }

  async function demanderACauri(d: DemandeNote = demandeCourante()) {
    if (d.type_note === "note_profil" && !d.sujet) {
      setErreur("Indique la personne, l’entreprise ou l’institution à profiler.")
      return
    }
    setDemande(true)
    setErreur(null)
    try {
      const note = await demanderNote(d)
      setNotes((l) => [note, ...(l ?? [])])
      toast.add({
        title: "Note demandée",
        description: "Cauri la rédige sur nos serveurs. Tu peux quitter cette page : tu seras prévenu quand elle sera prête.",
        type: "success",
      })
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setDemande(false)
    }
  }

  async function retirer(n: NoteCauri) {
    const question = EN_COURS.has(n.statut) ? `Annuler la note « ${n.titre} » ?` : `Supprimer la note « ${n.titre} » ?`
    if (!window.confirm(question)) return
    try {
      await supprimerNote(n.id_note)
      setNotes((l) => (l ?? []).filter((x) => x.id_note !== n.id_note))
    } catch (err) {
      toast.add({ title: "Suppression impossible", description: messageErreur(err), type: "error" })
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
        <BandeauAbonnement etat={abonnement} />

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

          <fieldset className="mt-4">
            <legend className="mb-2 ty-foot text-encre2">
              Catégories <span className="text-encre3">· {categories.length ? `${categories.length} choisie${categories.length > 1 ? "s" : ""}` : "toutes"}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(CATEGORIES_ARTICLE) as [CategorieArticle, string][]).map(([id, label]) => {
                const actif = categories.includes(id)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={actif}
                    onClick={() => setCategories((l) => (actif ? l.filter((c) => c !== id) : [...l, id]))}
                    className={cn(
                      "h-9 cursor-pointer rounded-full border px-3.5 ty-sub transition-colors",
                      actif ? "border-pri bg-pri12 font-semibold text-pri" : "border-ligne text-encre hover:bg-groupe"
                    )}
                  >
                    {label}
                  </button>
                )
              })}
              {categories.length > 0 && (
                <button type="button" onClick={() => setCategories([])} className="h-9 cursor-pointer px-2 ty-sub text-pri">
                  Toutes
                </button>
              )}
            </div>
          </fieldset>

          {!estRevue && (
            <>
              <Champ
                className="mt-4"
                label={type === "note_profil" ? "Acteur à profiler" : "Sujet précis (facultatif)"}
                placeholder={type === "note_profil" ? "Personne, entreprise ou institution" : "Par exemple : cacao, BEAC, port de Kribi"}
                value={sujet}
                maxLength={120}
                onChange={(e) => setSujet(e.target.value)}
              />
              <div className="mt-4">
                <Selecteur label="Zone" options={ZONES} value={zone} onChange={setZone} />
              </div>
            </>
          )}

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
                options={[...(estRevue ? [] : [SANS_MODELE]), ...modelesDuType.map((m) => m.nom)]}
                value={modeleChoisi?.nom ?? SANS_MODELE}
                onChange={(nom) => setModeleId(modelesDuType.find((m) => m.nom === nom)?.id_modele ?? AUCUN)}
              />
            ) : estRevue ? (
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
            ) : (
              <div>
                <p className="ty-foot text-encre2">Modèle de document</p>
                <button
                  type="button"
                  onClick={() => fichierRef.current?.click()}
                  className="mt-2 flex h-[50px] w-full cursor-pointer items-center gap-2 rounded-[12px] border border-ligne px-4 text-left ty-sub text-encre2 hover:bg-groupe"
                >
                  <Upload className="size-4 shrink-0 text-pri" aria-hidden /> PDF simple, ou ajoute ton modèle
                </button>
              </div>
            )}
          </div>

          {!estRevue && (
            <div className="mt-4 flex gap-3 rounded-[16px] bg-peche25 p-4">
              <Sparkles className="mt-0.5 size-5 shrink-0 text-encre" strokeWidth={1.8} aria-hidden />
              <div className="ty-sub text-encre2">
                <p className="text-encre">{AIDE[type as TypeCauri]}</p>
                <p className="mt-1">
                  Rédigée par Cauri IA sur nos serveurs, uniquement à partir des articles de tes sources, chaque fait suivi de sa
                  source. {modeleChoisi ? `Mise en page dans « ${modeleChoisi.nom} », au même format.` : "Rendue en PDF."}{" "}
                  {etat?.dureeMoyenneS ? `Compte environ ${duree(etat.dureeMoyenneS)}.` : "Compte quelques minutes."}
                </p>
                {etat && !etat.disponible && (
                  <p className="mt-1 font-medium text-encre">
                    Cauri est en cours d’installation : ta demande attendra dans la file et partira dès qu’il sera prêt.
                  </p>
                )}
              </div>
            </div>
          )}

          {erreur && (
            <div className="mt-4">
              <Message>{erreur}</Message>
            </div>
          )}
          {estRevue ? (
            <Bouton type="submit" className="mt-5" disabled={!modeleChoisi || !premium} chargement={generation}>
              {generation ? "Rédaction…" : "Rédiger la revue de presse"}
            </Bouton>
          ) : (
            <Bouton type="submit" className="mt-5" disabled={!premium} chargement={demande}>
              Demander à Cauri
            </Bouton>
          )}
        </form>

        {recents.length > 0 && (
          <section className="mt-8" aria-labelledby="titre-recents">
            <h2 id="titre-recents" className="ty-t3">
              Récents
            </h2>
            <ul className="mt-1">
              {recents.map((r) =>
                r.genre === "note" ? (
                  <LigneNote
                    key={r.note.id_note}
                    note={r.note}
                    visee={r.note.id_note === noteVisee}
                    onRetirer={() => void retirer(r.note)}
                    onReessayer={() => void demanderACauri({ ...r.note.params, type_note: r.note.type_note, modele_id: r.note.modele_id })}
                  />
                ) : (
                  <li key={r.revue.id_revue} className="flex min-h-[60px] items-center gap-3 border-b border-ligne py-2">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-peche25">
                      <FileText className="size-[18px]" strokeWidth={1.8} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate ty-hl">{r.revue.titre}</span>
                      <span className="block ty-foot text-encre2">
                        Revue de presse · {r.revue.nb_articles ?? "?"} articles · {quand(r.revue.createdAt)}
                      </span>
                    </span>
                    <BoutonsFormats
                      titre={r.revue.titre}
                      onTelecharger={(f) => telechargerRevue(r.revue, f)}
                    />
                  </li>
                )
              )}
            </ul>
          </section>
        )}

        <Typographie />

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

/** Une note Cauri : en file, en rédaction (avec avancement), prête ou en échec. */
function LigneNote({
  note,
  visee,
  onRetirer,
  onReessayer,
}: {
  note: NoteCauri
  visee: boolean
  onRetirer: () => void
  onReessayer: () => void
}) {
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (visee) ref.current?.scrollIntoView({ block: "center" })
  }, [visee])
  const libelle = TYPES.find((t) => t.id === note.type_note)?.label ?? (note.type_note === "note_profil" ? "Note de profil" : "Note")
  const prete = note.statut === "terminee"
  const echec = note.statut === "erreur"
  const enCours = note.statut === "en_cours"

  const telecharger = () =>
    void telechargerNote(note, note.format === "docx" ? "docx" : "pdf").catch((err) =>
      toast.add({ title: "Téléchargement impossible", description: messageErreur(err), type: "error" })
    )

  const detail = prete
    ? `${libelle} · ${note.nb_articles ?? "?"} articles · ${quand(note.fin_at ?? note.createdAt)}`
    : echec
      ? note.erreur ?? "La rédaction a échoué."
      : enCours
        ? `${note.etape ?? "Rédaction en cours"} · ${note.progression} %`
        : note.position && note.position > 1
          ? `En file · ${note.position - 1} note${note.position > 2 ? "s" : ""} avant la tienne`
          : note.etape ?? "En file d’attente"

  return (
    <li ref={ref} className={cn("flex min-h-[60px] items-center gap-3 border-b border-ligne py-2", visee && "bg-pri12 -mx-2 px-2 rounded-[12px]")}>
      <button
        type="button"
        disabled={!prete}
        onClick={telecharger}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left disabled:cursor-default"
      >
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px]",
            echec ? "bg-err12 text-err" : prete ? "bg-pri12 text-pri" : "bg-groupe text-pri"
          )}
        >
          {echec ? (
            <AlertCircle className="size-[18px]" strokeWidth={1.8} aria-hidden />
          ) : prete ? (
            <Sparkles className="size-[18px]" strokeWidth={1.8} aria-hidden />
          ) : (
            <Spinner className="size-[18px]" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate ty-hl">{note.titre}</span>
          <span className={cn("block ty-foot", echec ? "text-err" : "text-encre2")} aria-live={enCours ? "polite" : undefined}>
            {detail}
          </span>
          {enCours && (
            <span
              className="mt-1.5 block h-1 overflow-hidden rounded-full bg-groupe"
              role="progressbar"
              aria-valuenow={note.progression}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Avancement de ${note.titre}`}
            >
              <span className="block h-full rounded-full bg-pri transition-[width] duration-700" style={{ width: `${note.progression}%` }} />
            </span>
          )}
        </span>
      </button>
      {prete && <BoutonsFormats titre={note.titre} onTelecharger={(f) => telechargerNote(note, f)} />}
      {echec && (
        <button
          type="button"
          onClick={onReessayer}
          aria-label={`Relancer ${note.titre}`}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-groupe hover:text-pri"
        >
          <RotateCcw className="size-[18px]" />
        </button>
      )}
      <button
        type="button"
        onClick={onRetirer}
        aria-label={EN_COURS.has(note.statut) ? `Annuler ${note.titre}` : `Supprimer ${note.titre}`}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-groupe hover:text-err"
      >
        {EN_COURS.has(note.statut) ? <X className="size-[18px]" /> : <Trash2 className="size-[18px]" />}
      </button>
    </li>
  )
}

/** Deux boutons de téléchargement : Word et PDF. */
function BoutonsFormats({ titre, onTelecharger }: { titre: string; onTelecharger: (f: "docx" | "pdf") => Promise<void> }) {
  const [enCours, setEnCours] = useState<"docx" | "pdf" | null>(null)
  const lancer = async (f: "docx" | "pdf") => {
    setEnCours(f)
    try {
      await onTelecharger(f)
    } catch (err) {
      toast.add({ title: "Téléchargement impossible", description: messageErreur(err), type: "error" })
    } finally {
      setEnCours(null)
    }
  }
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {(["docx", "pdf"] as const).map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => void lancer(f)}
          disabled={enCours !== null}
          aria-label={`Télécharger ${titre} en ${f === "docx" ? "Word" : "PDF"}`}
          className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-ligne px-3 ty-sub font-medium text-encre hover:bg-groupe disabled:opacity-60"
        >
          {enCours === f ? <Spinner className="size-4" /> : <Download className="size-4 text-pri" aria-hidden />}
          {f === "docx" ? "Word" : "PDF"}
        </button>
      ))}
    </span>
  )
}
