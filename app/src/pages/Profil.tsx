import { useMemo, useState } from "react"
import type React from "react"
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom"
import {
  Accessibility,
  Bell,
  BookmarkCheck,
  Camera,
  ChevronRight,
  CreditCard,
  HelpCircle,
  Clock,
  FileText,
  FolderSearch,
  Gauge,
  Languages,
  LineChart,
  ListChecks,
  MapPin,
  Plus,
  Rss,
  RotateCcw,
  Shield,
  ShieldCheck,
  SunMoon,
  UserRound,
} from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { PushSettingsCard } from "@/components/app/PushSettingsCard"
import { RecoSettingsCard } from "@/components/app/RecoSettingsCard"
import { FeuillePhoto, RecadrerPhoto } from "@/components/v3/PhotoProfil"
import { BarreNav, Bouton, Champ, Interrupteur, Message, Selecteur } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { Avatar } from "@/components/v3/Avatar"
import { toast } from "@/components/mira/toast-manager"
import { useAuth } from "@/context/AuthContext"
import { logoutUser } from "@/lib/api/auth"
import { deleteAvatar, updateMe, uploadAvatar } from "@/lib/api/users"
import type { User } from "@/lib/api/types"
import { disablePushOnLogout } from "@/lib/push"
import { useTheme, type ThemePreference } from "@/lib/theme"
import {
  ECHELLES,
  arreterVoix,
  lireAVoixHaute,
  majAccessibilite,
  useAccessibilite,
  useListeVoix,
  voixDisponible,
} from "@/lib/accessibilite"
import { PAYS, REGIONS, codePays, regionDeVille } from "@/lib/zones"
import { cn } from "@/lib/utils"
import { useAbonnement } from "@/hooks/useAbonnement"
import { LIBELLES_FORMULE } from "@/lib/api/abonnement"

/** Profil (maquette V3) et ses sous-écrans : /profil, /profil/modifier, /profil/zone… */
export default function Profil() {
  const { user } = useAuth()
  return (
    <MainLayout active={{ type: "compte" }} mobileEntete="aucun">
      <div className="mx-auto w-full max-w-[640px]">
        {!user ? (
          <div aria-hidden className="mt-24 h-40 animate-pulse rounded-[24px] bg-groupe" />
        ) : (
          <Routes>
            <Route index element={<Accueil user={user} />} />
            <Route path="modifier" element={<Modifier user={user} />} />
            <Route path="zone" element={<MaZone user={user} />} />
            <Route path="affichage" element={<Affichage />} />
            <Route path="accessibilite" element={<Accessibilite />} />
            <Route path="notifications" element={<Section titre="Notifications" sous="Alertes et notes prêtes, sur cet appareil."><PushSettingsCard /></Section>} />
            <Route path="pour-toi" element={<Section titre="Fil « Pour toi »" sous="Comment ton fil apprend de tes lectures."><RecoSettingsCard /></Section>} />
            <Route path="regles" element={<Regles />} />
            <Route path="*" element={<Navigate to="/profil" replace />} />
          </Routes>
        )}
      </div>
    </MainLayout>
  )
}

/* ------------------------------------------------------------------ */

function Ligne({
  to,
  titre,
  sous,
  icone: Icone,
  fond,
  onClick,
}: {
  to?: string
  titre: string
  sous?: string
  icone: typeof Bell
  fond: string
  onClick?: () => void
}) {
  const contenu = (
    <>
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[10px] text-[#15151c]", fond)}>
        <Icone className="size-[18px]" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b border-ligne py-2">
        <span className="min-w-0 flex-1">
          <span className="block ty-body">{titre}</span>
          {sous && <span className="block truncate ty-foot text-encre2">{sous}</span>}
        </span>
        <ChevronRight className="size-[18px] shrink-0 text-encre3" strokeWidth={2} aria-hidden />
      </span>
    </>
  )
  const cls = "flex min-h-[60px] w-full cursor-pointer items-center gap-3 text-left text-encre"
  return to ? (
    <Link to={to} className={cls}>
      {contenu}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {contenu}
    </button>
  )
}

function Groupe({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-7" aria-label={titre}>
      <h2 className="mb-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">{titre}</h2>
      <div>{children}</div>
    </section>
  )
}

/** Sous-écran : retour vers le profil, grand titre, contenu. */
function Section({ titre, sous, children, droite }: { titre: string; sous?: string; children: React.ReactNode; droite?: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <div>
      <BarreNav onRetour={() => navigate("/profil")} droite={droite} />
      <h1 className="mt-2 ty-lt">{titre}</h1>
      {sous && <p className="mt-2 ty-sub text-encre2">{sous}</p>}
      <div className="mt-6">{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Accueil du profil                                                   */
/* ------------------------------------------------------------------ */

function Accueil({ user }: { user: User }) {
  const navigate = useNavigate()
  const vue = (type: string) => () => navigate("/", { state: { view: { type } } })
  const region = user.region || regionDeVille(codePays(user.pays), user.ville)
  const zone = [user.ville, region, user.pays].filter(Boolean).join(" · ")
  const { etat: abonnement } = useAbonnement()
  const sousAbonnement = !abonnement
    ? "Formule et tarifs"
    : abonnement.formule === "essai" && abonnement.joursRestants !== null
      ? `Essai : ${abonnement.joursRestants} jour${abonnement.joursRestants > 1 ? "s" : ""} restant${abonnement.joursRestants > 1 ? "s" : ""}`
      : LIBELLES_FORMULE[abonnement.formule]
  const [sortie, setSortie] = useState(false)

  async function deconnecter() {
    setSortie(true)
    try {
      await disablePushOnLogout().catch(() => undefined)
      await logoutUser()
    } finally {
      navigate("/bienvenue", { replace: true })
    }
  }

  return (
    <div>
      <div className="flex h-11 items-center justify-end">
        <Link to="/profil/modifier" className="flex min-h-11 items-center ty-body font-medium text-pri">
          Modifier
        </Link>
      </div>
      <div className="flex flex-col items-center text-center">
        <Link to="/profil/modifier" aria-label="Changer ma photo de profil" className="relative">
          <Avatar user={user} />
          <span className="absolute -right-0.5 -bottom-0.5 flex size-8 items-center justify-center rounded-full border-[3px] border-fond bg-pri text-surpri">
            <Camera className="size-3.5" strokeWidth={2.2} aria-hidden />
          </span>
        </Link>
        <h1 className="mt-3 ty-t1">{user.pseudo}</h1>
        <p className="mt-0.5 ty-sub text-encre2">{[user.fonction, user.organisation || user.ville].filter(Boolean).join(" · ") || user.mail}</p>
      </div>

      <div className="mt-6 flex flex-col items-start gap-3 rounded-[20px] bg-peche p-5 text-[#15151c]">
        <p className="max-w-[300px] ty-hl">Ajoute tes modèles de note pour que Cauri IA écrive comme ton service.</p>
        <Link to="/cauri?modeles=1" className="flex h-11 items-center gap-2 rounded-full bg-[#15151c] px-[18px] ty-sub font-semibold text-white">
          <Plus className="size-4" strokeWidth={2.2} aria-hidden />
          Ajouter un modèle (PDF ou Word)
        </Link>
      </div>

      <Groupe titre="Compte">
        <Ligne to="/profil/modifier" titre="Mon profil" sous="Nom, photo, fonction" icone={UserRound} fond="bg-pri25 text-encre" />
        <Ligne to="/profil/zone" titre="Ma zone" sous={zone || "À renseigner"} icone={MapPin} fond="bg-sarc" />
        <Ligne to="/abonnement" titre="Mon abonnement" sous={sousAbonnement} icone={CreditCard} fond="bg-pri25 text-encre" />
        <Ligne to="/account" titre="Sécurité" sous="Mot de passe, double authentification, suppression" icone={ShieldCheck} fond="bg-peche" />
      </Groupe>

      <Groupe titre="Ma veille">
        <Ligne to="/dashboard/feeds" titre="Mes sources" sous="Les médias que tu suis" icone={Rss} fond="bg-sarc" />
        <Ligne onClick={vue("later")} titre="À lire plus tard" icone={Clock} fond="bg-pri25 text-encre" />
        <Ligne onClick={vue("annotated")} titre="Annotées" icone={BookmarkCheck} fond="bg-peche" />
        <Ligne onClick={vue("alertes")} titre="Alertes" sous="Mots-clés surveillés" icone={Bell} fond="bg-sarc" />
        <Ligne onClick={vue("dossiers")} titre="Enquêtes" sous="Dossiers d’investigation" icone={FolderSearch} fond="bg-pri25 text-encre" />
        <Ligne onClick={vue("marches")} titre="Marchés" sous="Devises et matières premières" icone={LineChart} fond="bg-peche" />
        <Ligne to="/tableau-de-bord" titre="Tableau de bord" icone={Gauge} fond="bg-sarc" />
        <Ligne to="/recherche" titre="Recherche multilingue" icone={Languages} fond="bg-pri25 text-encre" />
      </Groupe>

      <Groupe titre="Préférences">
        <Ligne to="/profil/affichage" titre="Affichage" sous="Jour, nuit ou comme le téléphone" icone={SunMoon} fond="bg-peche" />
        <Ligne to="/profil/accessibilite" titre="Accessibilité" sous="Taille du texte, contraste, animations" icone={Accessibility} fond="bg-pri25 text-encre" />
        <Ligne to="/profil/notifications" titre="Notifications" sous="Alertes et notes prêtes" icone={Bell} fond="bg-sarc" />
        <Ligne to="/profil/pour-toi" titre="Fil « Pour toi »" sous="Réinitialiser mes préférences" icone={RotateCcw} fond="bg-peche" />
      </Groupe>

      <Groupe titre="Informations">
        <Ligne onClick={() => navigate("/aide")} titre="Aide et support" sous="Questions fréquentes, écrire à l’équipe, visite guidée" icone={HelpCircle} fond="bg-groupe text-encre" />
        <Ligne to="/profil/regles" titre="Règles générales" sous="Bon usage de la plateforme" icone={ListChecks} fond="bg-groupe text-encre" />
        {user.role === "admin" && <Ligne to="/admin" titre="Administration" icone={Shield} fond="bg-groupe text-encre" />}
      </Groupe>

      <div className="mt-6">
        <Bouton variante="contour" className="text-err" onClick={() => void deconnecter()} chargement={sortie}>
          Se déconnecter
        </Bouton>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modifier le profil (nom, photo, fonction, organisation)             */
/* ------------------------------------------------------------------ */

function Modifier({ user }: { user: User }) {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [nom, setNom] = useState(user.pseudo)
  const [fonction, setFonction] = useState(user.fonction ?? "")
  const [organisation, setOrganisation] = useState(user.organisation ?? "")
  const [erreur, setErreur] = useState<string | null>(null)
  const [nomErreur, setNomErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [feuille, setFeuille] = useState(false)
  const [fichier, setFichier] = useState<File | null>(null)

  async function enregistrer() {
    const n = nom.trim()
    if (n.length < 3) {
      setNomErreur("Ton nom doit contenir au moins 3 caractères.")
      return
    }
    setEnCours(true)
    setErreur(null)
    try {
      const u = await updateMe({ pseudo: n, fonction: fonction.trim() || null, organisation: organisation.trim() || null })
      setUser(u)
      navigate("/profil")
    } catch (err) {
      const m = messageErreur(err)
      if (/nom/i.test(m)) setNomErreur(m)
      else setErreur(m)
    } finally {
      setEnCours(false)
    }
  }

  async function supprimerPhoto() {
    setFeuille(false)
    try {
      setUser(await deleteAvatar())
      toast.add({ title: "Photo supprimée", type: "success" })
    } catch (err) {
      setErreur(messageErreur(err))
    }
  }

  return (
    <div>
      <div className="relative flex h-11 items-center">
        <button type="button" onClick={() => navigate("/profil")} className="min-h-11 cursor-pointer ty-body text-pri">
          Annuler
        </button>
        <p className="pointer-events-none absolute inset-x-24 text-center ty-hl">Modifier le profil</p>
        <button
          type="button"
          onClick={() => void enregistrer()}
          disabled={enCours}
          className="ml-auto min-h-11 cursor-pointer ty-hl text-pri disabled:opacity-50"
        >
          {enCours ? "…" : "Enregistrer"}
        </button>
      </div>

      <div className="mt-6 flex flex-col items-center">
        <div className="relative">
          <Avatar user={user} taille={120} />
          <button
            type="button"
            onClick={() => setFeuille(true)}
            aria-label="Changer la photo"
            className="absolute -right-0.5 -bottom-0.5 flex size-11 cursor-pointer items-center justify-center rounded-full border-[3px] border-fond bg-pri text-surpri"
          >
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
            </svg>
          </button>
        </div>
        <button type="button" onClick={() => setFeuille(true)} className="mt-3 min-h-11 cursor-pointer ty-body font-medium text-pri">
          Changer la photo
        </button>
      </div>

      <div className="mt-2 flex flex-col gap-4">
        <Champ label="Nom affiché" value={nom} onChange={(e) => (setNom(e.target.value), setNomErreur(null))} erreur={nomErreur} autoComplete="name" />
        <Champ label="Fonction" value={fonction} onChange={(e) => setFonction(e.target.value)} placeholder="Chargée de veille" autoComplete="organization-title" />
        <Champ label="Organisation" value={organisation} onChange={(e) => setOrganisation(e.target.value)} autoComplete="organization" />
        <div>
          <label htmlFor="mail-lecture" className="block ty-foot text-encre2">
            Adresse e-mail
          </label>
          <input
            id="mail-lecture"
            type="email"
            value={user.mail}
            readOnly
            className="mt-2 h-[50px] w-full rounded-[12px] bg-groupe px-4 ty-body text-encre2 outline-none"
          />
          <p className="mt-2 ty-foot text-encre2">L’adresse e-mail sert à te connecter ; elle ne peut pas être changée ici.</p>
        </div>
        {erreur && <Message>{erreur}</Message>}
      </div>

      <FeuillePhoto
        ouverte={feuille}
        aPhoto={Boolean(user.avatar)}
        onFermer={() => setFeuille(false)}
        onFichier={(f) => {
          setFeuille(false)
          setFichier(f)
        }}
        onSupprimer={() => void supprimerPhoto()}
      />
      {fichier && (
        <RecadrerPhoto
          fichier={fichier}
          onAnnuler={() => setFichier(null)}
          onUtiliser={async (photo) => {
            try {
              setUser(await uploadAvatar(photo))
              setFichier(null)
              toast.add({ title: "Photo mise à jour", type: "success" })
            } catch (err) {
              throw new Error(messageErreur(err), { cause: err })
            }
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Ma zone                                                             */
/* ------------------------------------------------------------------ */

const AUTRE = "Autre ville"

function MaZone({ user }: { user: User }) {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const cpInitial = codePays(user.pays)
  const paysInitial = PAYS.find((p) => p.code === cpInitial)?.nom ?? user.pays ?? "Cameroun"
  const [pays, setPays] = useState(paysInitial)
  const cp = useMemo(() => PAYS.find((p) => p.nom === pays)?.code ?? null, [pays])
  const regions = cp ? REGIONS[cp] : undefined
  const [region, setRegion] = useState(user.region || regionDeVille(cpInitial, user.ville) || "")
  const villeConnue = Boolean(regions && region && regions[region]?.includes(user.ville ?? ""))
  const [ville, setVille] = useState(villeConnue ? user.ville! : regions ? (user.ville ? AUTRE : "") : "")
  const [villeLibre, setVilleLibre] = useState(villeConnue ? "" : (user.ville ?? ""))
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault()
    const v = !regions || ville === AUTRE ? villeLibre.trim() : ville
    if (!v) {
      setErreur("Indique ta ville.")
      return
    }
    setEnCours(true)
    setErreur(null)
    try {
      setUser(await updateMe({ pays, region: region || null, ville: v }))
      toast.add({ title: "Zone enregistrée", type: "success" })
      navigate("/profil")
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <Section titre="Ma zone" sous="Elle sert à te proposer la presse de ta ville, de ta région et de ton pays.">
      <form onSubmit={enregistrer} noValidate className="flex flex-col gap-4">
        <Selecteur label="Pays" options={PAYS.map((p) => p.nom)} value={pays} onChange={(v) => (setPays(v), setRegion(""), setVille(""))} />
        {regions ? (
          <>
            <Selecteur label="Région" options={Object.keys(regions)} value={region} placeholder="Choisis ta région" onChange={(v) => (setRegion(v), setVille(""))} />
            {region && regions[region] && (
              <Selecteur label="Ville" options={[...regions[region], AUTRE]} value={ville} placeholder="Choisis ta ville" onChange={setVille} />
            )}
            {ville === AUTRE && <Champ label="Nom de ta ville" value={villeLibre} onChange={(e) => setVilleLibre(e.target.value)} />}
          </>
        ) : (
          <>
            <Champ label="Région (facultatif)" value={region} onChange={(e) => setRegion(e.target.value)} />
            <Champ label="Ville" value={villeLibre} onChange={(e) => setVilleLibre(e.target.value)} />
          </>
        )}
        {erreur && <Message>{erreur}</Message>}
        <Bouton type="submit" chargement={enCours} className="mt-4">
          Enregistrer
        </Bouton>
      </form>
    </Section>
  )
}

/* ------------------------------------------------------------------ */
/* Affichage                                                           */
/* ------------------------------------------------------------------ */

function Segment<T extends string>({ options, value, onChange, label }: { options: { v: T; l: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid rounded-[10px] bg-groupe p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn("h-8 cursor-pointer rounded-[8px] ty-sub text-encre", value === o.v && "bg-fond font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]")}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}

const THEMES: { v: ThemePreference; l: string }[] = [
  { v: "light", l: "Jour" },
  { v: "dark", l: "Nuit" },
  { v: "system", l: "Automatique" },
]

function Affichage() {
  const { preference, setPreference } = useTheme()
  return (
    <Section titre="Affichage" sous="« Automatique » suit le réglage de ton téléphone ou de ton ordinateur.">
      <Segment label="Apparence" options={THEMES} value={preference} onChange={setPreference} />
    </Section>
  )
}

/* ------------------------------------------------------------------ */
/* Accessibilité                                                       */
/* ------------------------------------------------------------------ */

function LigneReglage({ titre, sous, actif, onChange, disabled }: { titre: string; sous?: string; actif: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex min-h-[60px] items-center gap-3 border-b border-ligne py-2">
      <span className="min-w-0 flex-1">
        <span className="block ty-body">{titre}</span>
        {sous && <span className="block ty-foot text-encre2">{sous}</span>}
      </span>
      <Interrupteur actif={actif} onChange={onChange} label={titre} disabled={disabled} />
    </div>
  )
}

function Accessibilite() {
  const r = useAccessibilite()
  const { preference, setPreference } = useTheme()
  const voix = voixDisponible()
  return (
    <Section titre="Accessibilité" sous="Ces réglages s’appliquent à toute l’application, sur cet appareil.">
      <h2 className="mt-2 mb-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">Texte</h2>
      <div className="border-b border-ligne pt-3 pb-4">
        <label htmlFor="taille" className="block ty-body">
          Taille du texte
        </label>
        <div className="mt-3 flex items-center gap-3">
          <span aria-hidden className="text-[13px]">
            A
          </span>
          <input
            id="taille"
            type="range"
            min={1}
            max={7}
            step={1}
            value={r.taille}
            aria-valuetext={`${Math.round(ECHELLES[r.taille - 1] * 100)} %`}
            onChange={(e) => majAccessibilite({ taille: Number(e.target.value) })}
            className="flex-1 accent-[var(--color-pri)]"
          />
          <span aria-hidden className="text-[22px]">
            A
          </span>
        </div>
        <p className="mt-3 ty-sub text-encre2">Aperçu : les articles et les menus suivent la taille choisie.</p>
      </div>
      <LigneReglage titre="Texte en gras" actif={r.gras} onChange={(v) => majAccessibilite({ gras: v })} />

      <h2 className="mt-7 mb-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">Affichage</h2>
      <LigneReglage titre="Contraste renforcé" sous="Textes et séparateurs plus marqués" actif={r.contraste} onChange={(v) => majAccessibilite({ contraste: v })} />
      <div className="border-b border-ligne pt-3 pb-4">
        <p className="mb-3 ty-body">Apparence</p>
        <Segment label="Apparence" options={THEMES} value={preference} onChange={setPreference} />
      </div>

      <h2 className="mt-7 mb-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">Mouvement</h2>
      <LigneReglage titre="Réduire les animations" sous="Pas d’effets au défilement" actif={r.calme} onChange={(v) => majAccessibilite({ calme: v })} />
      <LigneReglage titre="Avancer seul en mode défilement" sous="Article suivant toutes les 10 secondes" actif={r.avanceAuto} onChange={(v) => majAccessibilite({ avanceAuto: v })} />

      <h2 className="mt-7 mb-1 ty-foot font-semibold tracking-[0.04em] text-encre2 uppercase">Lecture</h2>
      <LigneReglage
        titre="Lecture à voix haute"
        sous={voix ? "Un bouton « Écouter » dans chaque article" : "Non disponible sur ce navigateur"}
        actif={r.voix && voix}
        disabled={!voix}
        onChange={(v) => majAccessibilite({ voix: v })}
      />
      {r.voix && voix && <ReglagesVoix />}
    </Section>
  )
}

function ReglagesVoix() {
  const r = useAccessibilite()
  const liste = useListeVoix()
  const [essai, setEssai] = useState(false)
  const defaut = liste.find((v) => v.lang.toLowerCase().startsWith("fr"))
  const libelle = (v: SpeechSynthesisVoice) => `${v.name} · ${v.lang}`
  const options = liste.map(libelle)
  const actuelle = liste.find((v) => v.name === r.voixNom) ?? defaut
  const curseur = (id: string, label: string, valeur: number, onChange: (v: number) => void) => (
    <div className="border-b border-ligne pt-3 pb-4">
      <div className="flex">
        <label htmlFor={id} className="flex-1 ty-body">
          {label}
        </label>
        <span className="ty-sub text-encre2 tabular-nums">× {valeur.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</span>
      </div>
      <input
        id={id}
        type="range"
        min={0.5}
        max={2}
        step={0.1}
        value={valeur}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-[var(--color-pri)]"
      />
    </div>
  )
  return (
    <div className="mt-2">
      {liste.length === 0 ? (
        <p className="py-3 ty-sub text-encre2">Aucune voix installée sur cet appareil.</p>
      ) : (
        <div className="border-b border-ligne pt-3 pb-4">
          <Selecteur
            label="Voix"
            options={options}
            value={actuelle ? libelle(actuelle) : ""}
            onChange={(o) => majAccessibilite({ voixNom: liste.find((v) => libelle(v) === o)?.name ?? "" })}
          />
          <p className="mt-2 ty-foot text-encre2">Les voix sont celles installées sur ton téléphone ou ton ordinateur.</p>
        </div>
      )}
      {curseur("debit", "Débit", r.debit, (v) => majAccessibilite({ debit: v }))}
      {curseur("ton", "Ton", r.ton, (v) => majAccessibilite({ ton: v }))}
      <Bouton
        variante="doux"
        className="mt-4"
        onClick={() => {
          if (essai) {
            arreterVoix()
            setEssai(false)
          } else {
            setEssai(true)
            lireAVoixHaute("Bonjour, voici comment Sentinelle237 lira tes articles.", () => setEssai(false))
          }
        }}
      >
        {essai ? "Arrêter" : "Écouter un exemple"}
      </Bouton>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Règles générales                                                    */
/* ------------------------------------------------------------------ */

const REGLES: { titre: string; texte: string; icone: typeof Bell; fond: string }[] = [
  { titre: "Un compte, une personne", texte: "Ne partage pas tes identifiants. Chaque membre de ton équipe crée son propre compte.", icone: UserRound, fond: "bg-pri25 text-encre" },
  { titre: "Respecte les éditeurs", texte: "Cite la source et partage le lien de l’article plutôt que son texte intégral.", icone: Rss, fond: "bg-sarc" },
  { titre: "Relis ce que Cauri IA écrit", texte: "Une note générée est un brouillon. Vérifie les faits et les chiffres avant de la transmettre.", icone: FileText, fond: "bg-peche" },
  { titre: "Garde tes documents internes", texte: "Tes modèles et tes notes restent privés. Ne charge pas de document que tu n’as pas le droit d’utiliser.", icone: Shield, fond: "bg-pri25 text-encre" },
  { titre: "Usage loyal", texte: "Pas d’extraction massive des articles ni de contournement des limites de la plateforme.", icone: ListChecks, fond: "bg-sarc" },
  { titre: "Signale un problème", texte: "Un flux en panne, un contenu choquant ou une erreur de Cauri IA : écris à l’équipe Sentinelle237.", icone: Bell, fond: "bg-peche" },
]

function Regles() {
  return (
    <Section titre="Règles générales" sous="Six règles pour une veille utile et respectueuse.">
      <ul>
        {REGLES.map(({ titre, texte, icone: Icone, fond }) => (
          <li key={titre} className="flex gap-4 border-b border-ligne py-4">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[12px] text-[#15151c]", fond)}>
              <Icone className="size-5" strokeWidth={1.8} aria-hidden />
            </span>
            <span>
              <span className="block ty-hl">{titre}</span>
              <span className="mt-1 block ty-sub text-encre2">{texte}</span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
