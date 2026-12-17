import { useEffect, useState } from "react"
import { Bell, Mail, Megaphone, Smartphone, Trash2 } from "lucide-react"
import { toast } from "@/components/mira/toast-manager"
import { MButton, MCard, MCardHeader, MDialog, MField, MHero, MInput, MPill, MSelect, MSkeleton, MSwitch, MTextarea } from "@/components/mira/mira"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { apercuAnnonce, envoyerAnnonce, getAnnoncesAdmin, supprimerAnnonce, type Annonce, type BlocAnnonce, type DemandeAnnonce } from "@/lib/api/admin"
import { ApercuEmail, EditeurBlocsEmail } from "@/components/admin/EditeurBlocsEmail"
import { blocValide } from "@/lib/blocsAnnonce"
import { ApiError } from "@/lib/api/client"
import { REGIONS } from "@/lib/zones"
import { cn } from "@/lib/utils"

const AUDIENCES = [
  { value: "tous", label: "Tous les utilisateurs" },
  { value: "admins", label: "Admins seulement" },
  ...Object.keys(REGIONS.CM).map((r) => ({ value: `region:${r}`, label: `Région ${r}` })),
]
const LIENS = [
  { value: "", label: "Pas de lien" },
  { value: "/", label: "Accueil" },
  { value: "/cauri", label: "Cauri IA" },
  { value: "/explorer", label: "Explorer" },
  { value: "/profil", label: "Profil" },
  { value: "autre", label: "Autre adresse…" },
]

const libelleAudience = (a: string) => AUDIENCES.find((x) => x.value === a)?.label ?? a
const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })

/** Annonces de l'admin : dans l'app (bandeau de l'accueil), en push et, si besoin, par e-mail. */
export function AdminAnnoncesTab() {
  const [titre, setTitre] = useState("")
  const [message, setMessage] = useState("")
  const [choixLien, setChoixLien] = useState("")
  const [lienAutre, setLienAutre] = useState("")
  const [audience, setAudience] = useState("tous")
  const [dansApp, setDansApp] = useState(true)
  const [push, setPush] = useState(true)
  const [email, setEmail] = useState(false)
  const [blocs, setBlocs] = useState<BlocAnnonce[]>([])
  const [apercu, setApercu] = useState<{ utilisateurs: number; avecPush: number } | null>(null)
  const [confirmer, setConfirmer] = useState(false)
  const [envoi, setEnvoi] = useState<"essai" | "vrai" | null>(null)

  const { data: historique, loading, refresh } = useCachedFetch<Annonce[]>("admin-annonces", getAnnoncesAdmin, 15 * 1000)

  useEffect(() => {
    let annule = false
    apercuAnnonce(audience)
      .then((a) => !annule && setApercu(a))
      .catch(() => !annule && setApercu(null))
    return () => {
      annule = true
    }
  }, [audience])

  // Les compteurs d'une annonce en cours d'envoi se mettent à jour seuls
  const enCours = (historique ?? []).some((a) => a.statut === "en_cours")
  useEffect(() => {
    if (!enCours) return
    const t = window.setInterval(refresh, 4000)
    return () => window.clearInterval(t)
  }, [enCours, refresh])

  const lien = choixLien === "autre" ? lienAutre.trim() : choixLien
  const blocsOk = !email || blocs.every(blocValide)
  const valide = titre.trim().length >= 3 && message.trim().length >= 3 && (dansApp || push || email) && (choixLien !== "autre" || /^https:\/\//.test(lien)) && blocsOk

  /** À l'activation de l'e-mail, le contenu part du message et du lien déjà saisis. */
  function basculerEmail(v: boolean) {
    setEmail(v)
    if (v && blocs.length === 0) {
      const depart: BlocAnnonce[] = [{ type: "texte", texte: message }]
      if (lien) depart.push({ type: "bouton", texte: "Découvrir", lien })
      setBlocs(depart)
    }
  }
  const demande = (test: boolean): DemandeAnnonce => ({
    titre: titre.trim(),
    message: message.trim(),
    lien: lien || null,
    audience,
    dans_app: dansApp,
    push,
    email,
    blocs: email ? blocs : null,
    test,
  })

  async function envoyer(test: boolean) {
    setEnvoi(test ? "essai" : "vrai")
    try {
      const r = await envoyerAnnonce(demande(test))
      if (r.test) {
        toast.add({
          title: "Essai envoyé",
          description: [push ? `${r.push ?? 0} notification${(r.push ?? 0) > 1 ? "s" : ""} sur tes appareils` : null, email ? "un e-mail à ton adresse" : null]
            .filter(Boolean)
            .join(" et ") || "Rien à essayer : coche le push ou l’e-mail.",
          type: "success",
        })
      } else {
        toast.add({ title: "Annonce envoyée", description: "L’envoi se poursuit en arrière-plan.", type: "success" })
        setTitre("")
        setMessage("")
        setChoixLien("")
        setLienAutre("")
        setBlocs([])
        setEmail(false)
        setConfirmer(false)
        refresh()
      }
    } catch (err) {
      toast.add({ title: "Envoi impossible", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    } finally {
      setEnvoi(null)
    }
  }

  async function retirer(a: Annonce) {
    try {
      await supprimerAnnonce(a.id_annonce)
      toast.add({ title: "Annonce retirée", description: "Elle n’apparaît plus dans l’app.", type: "success" })
      refresh()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Impossible de retirer", type: "error" })
    }
  }

  return (
    <>
      <MHero
        title="Notifications."
        subtitle="Une annonce à tous les utilisateurs : dans l’app, en push, par e-mail."
        stats={[
          { value: apercu ? apercu.utilisateurs : "…", label: "Utilisateurs", dot: "bg-pri" },
          { value: apercu ? apercu.avecPush : "…", label: "Avec le push activé", dot: "bg-sarc" },
        ]}
      />

      <div className={cn("grid gap-6", email ? "xl:grid-cols-[minmax(0,1fr)_420px]" : "lg:grid-cols-[minmax(0,1fr)_360px]")}>
        <MCard>
          <MCardHeader title="Nouvelle annonce" subtitle="Sois bref : le push n’affiche que le début du message." />
          <div className="mt-5 flex flex-col gap-4">
            <MField label={`Titre · ${titre.length}/80`} htmlFor="an-titre">
              <MInput id="an-titre" value={titre} maxLength={80} onChange={(e) => setTitre(e.target.value)} placeholder="Nouveau : les textes officiels dans ton fil" />
            </MField>
            <MField label={email ? `Message court (bandeau et notification) · ${message.length}/1000` : `Message · ${message.length}/1000`} htmlFor="an-message">
              <MTextarea
                id="an-message"
                value={message}
                maxLength={1000}
                rows={5}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Les communiqués de la BEAC, de la COBAC et du MINFI arrivent désormais dans ton fil, avec le lien vers le texte original."
              />
            </MField>
            <div className="grid gap-4 sm:grid-cols-2">
              <MField label="Au clic, ouvrir" htmlFor="an-lien">
                <MSelect ariaLabel="Lien" value={choixLien} onChange={setChoixLien} options={LIENS} className="h-11 w-full" />
              </MField>
              <MField label="Destinataires" htmlFor="an-audience">
                <MSelect ariaLabel="Destinataires" value={audience} onChange={setAudience} options={AUDIENCES} className="h-11 w-full" />
              </MField>
            </div>
            {choixLien === "autre" && (
              <MField label="Adresse (https)" htmlFor="an-lien-autre">
                <MInput id="an-lien-autre" value={lienAutre} onChange={(e) => setLienAutre(e.target.value)} placeholder="https://iecameroun.cm/…" />
              </MField>
            )}

            <fieldset className="flex flex-col gap-3 border-t border-ligne pt-4">
              <legend className="sr-only">Canaux</legend>
              <Canal id="an-app" icone={<Megaphone />} label="Dans l’app" aide="Bandeau en haut de l’accueil, jusqu’à ce que l’utilisateur le ferme (30 jours au plus)." checked={dansApp} onChange={setDansApp} />
              <Canal
                id="an-push"
                icone={<Smartphone />}
                label="Notification push"
                aide={apercu ? `${apercu.avecPush} personne${apercu.avecPush > 1 ? "s" : ""} l’ont activée.` : "Sur les appareils où elle est activée."}
                checked={push}
                onChange={setPush}
              />
              <Canal
                id="an-email"
                icone={<Mail />}
                label="E-mail"
                aide="À réserver aux annonces importantes : chaque compte reçoit un e-mail."
                checked={email}
                onChange={basculerEmail}
              />
            </fieldset>

            {email && (
              <div className="flex flex-col gap-3 border-t border-ligne pt-4">
                <div>
                  <p className="ty-hl">Contenu de l’e-mail</p>
                  <p className="ty-foot text-encre2">
                    L’en-tête reprend le titre, puis les blocs jusqu’au premier bouton. La suite vient après « Bonjour … ».
                  </p>
                </div>
                <EditeurBlocsEmail blocs={blocs} onChange={setBlocs} />
                {!blocsOk && <p className="ty-foot text-err">Complète ou retire les blocs vides : texte, image envoyée, bouton avec un lien (/cauri ou https://…).</p>}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <MButton variant="white" disabled={!valide || envoi !== null || (!push && !email)} onClick={() => void envoyer(true)}>
                {envoi === "essai" ? "Envoi…" : "M’envoyer un essai"}
              </MButton>
              <MButton disabled={!valide || envoi !== null} onClick={() => setConfirmer(true)}>
                Envoyer{apercu ? ` à ${apercu.utilisateurs} personne${apercu.utilisateurs > 1 ? "s" : ""}` : ""}
              </MButton>
            </div>
          </div>
        </MCard>

        <aside className={cn("flex flex-col gap-3", email ? "xl:self-start" : "lg:sticky lg:top-8 lg:self-start")}>
          {email && <ApercuEmail titre={titre} message={message} lien={lien || null} blocs={blocs} />}
          <p className="ty-foot text-encre2">Aperçu dans l’app</p>
          <BandeauApercu titre={titre || "Titre de l’annonce"} message={message || "Le message apparaît ici."} lien={!!lien} />
          <p className="ty-foot text-encre2">Aperçu de la notification</p>
          <div className="flex gap-3 rounded-[18px] bg-groupe p-3.5">
            <img src="/icons/logo-mark.png" alt="" className="size-9 rounded-[8px] bg-white p-1.5" />
            <div className="min-w-0">
              <p className="truncate ty-sub font-semibold">{titre || "Titre de l’annonce"}</p>
              <p className="line-clamp-2 ty-foot text-encre2">{message || "Le message apparaît ici."}</p>
            </div>
          </div>
        </aside>
      </div>

      <MCard>
        <MCardHeader title="Annonces envoyées" subtitle="Les 50 dernières. Retirer une annonce la fait disparaître de l’app ; les push et e-mails déjà partis restent reçus." />
        <ul className="mt-4">
          {loading && !historique && Array.from({ length: 3 }, (_, i) => <MSkeleton key={i} className="mb-2 h-16 rounded-2xl" />)}
          {historique && historique.length === 0 && <li className="py-10 text-center text-sm text-m-muted">Aucune annonce pour l’instant</li>}
          {(historique ?? []).map((a) => (
            <li key={a.id_annonce} className="flex items-start gap-3 border-t border-ligne py-4 first:border-t-0">
              <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-pri12 text-pri">
                <Bell className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="ty-hl">{a.titre}</span>
                  {a.statut === "en_cours" && <MPill tone="lime">Envoi en cours</MPill>}
                </p>
                <p className="line-clamp-2 ty-sub text-encre2">{a.message}</p>
                <p className="mt-1 ty-foot text-encre3">
                  {quand(a.createdAt)} · {libelleAudience(a.audience)}
                  {a.auteur ? ` · par ${a.auteur.pseudo}` : ""}
                </p>
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 ty-foot tabular-nums">
                  <span>{a.destinataires} destinataires</span>
                  {a.dans_app && <span>{a.lues} fermée{a.lues > 1 ? "s" : ""} dans l’app</span>}
                  {a.push && <span>{a.push_envoyes} push envoyés</span>}
                  {a.email && <span>{a.emails_envoyes} e-mails envoyés</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void retirer(a)}
                aria-label={`Retirer l’annonce ${a.titre}`}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-err12 hover:text-err"
              >
                <Trash2 className="size-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      </MCard>

      <MDialog
        open={confirmer}
        onOpenChange={setConfirmer}
        title={`Envoyer « ${titre.trim()} » ?`}
        description={[
          `${libelleAudience(audience)}${apercu ? `, soit ${apercu.utilisateurs} personne${apercu.utilisateurs > 1 ? "s" : ""}` : ""}.`,
          [dansApp && "dans l’app", push && "en push", email && "par e-mail"].filter(Boolean).join(", ") + ".",
          email ? "Un e-mail ne se rattrape pas : vérifie le texte avant d’envoyer." : "",
        ]
          .filter(Boolean)
          .join(" ")}
        footer={
          <>
            <MButton variant="white" onClick={() => setConfirmer(false)}>
              Annuler
            </MButton>
            <MButton onClick={() => void envoyer(false)} disabled={envoi !== null}>
              {envoi === "vrai" ? "Envoi…" : "Envoyer maintenant"}
            </MButton>
          </>
        }
      />
    </>
  )
}

function Canal({
  id,
  icone,
  label,
  aide,
  checked,
  onChange,
}: {
  id: string
  icone: React.ReactNode
  label: string
  aide: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-groupe text-encre2 [&_svg]:size-[18px]">{icone}</span>
      <label htmlFor={id} className="min-w-0 flex-1 ty-body">
        {label}
        <span className="block ty-foot text-encre2">{aide}</span>
      </label>
      <MSwitch id={id} checked={checked} onChange={onChange} />
    </div>
  )
}

/** Même rendu que le bandeau affiché aux utilisateurs. */
export function BandeauApercu({ titre, message, lien, className }: { titre: string; message: string; lien: boolean; className?: string }) {
  return (
    <div className={cn("flex gap-3 rounded-[18px] bg-pri p-4 text-white", className)}>
      <Megaphone className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="ty-hl">{titre}</p>
        <p className="mt-0.5 line-clamp-3 ty-sub text-white/85">{message}</p>
        {lien && <p className="mt-2 ty-sub font-semibold underline underline-offset-4">Voir</p>}
      </div>
    </div>
  )
}
