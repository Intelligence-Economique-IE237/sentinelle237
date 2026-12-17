import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { ChevronDown, Compass, MessageCircle, Search, Send } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { Bouton, Spinner } from "@/components/v3/ui"
import { messageErreur } from "@/components/v3/erreurs"
import { useGuide } from "@/components/guide/guide-context"
import { ecrireSupport, getMonSupport, type MessageSupport } from "@/lib/api/support"
import { cn } from "@/lib/utils"

/** Questions fréquentes, par thème. Texte relu : à tenir à jour quand une fonction change. */
const FAQ: { theme: string; questions: { q: string; r: string }[] }[] = [
  {
    theme: "Le fil",
    questions: [
      {
        q: "Comment est classé l’onglet « Pour toi » ?",
        r: "Selon ce que tu lis, gardes et notes « J’aime » ou « Pertinent ». Le badge sur chaque article explique pourquoi il t’est proposé. Pour repartir de zéro : Profil › Fil « Pour toi » › Réinitialiser mes préférences.",
      },
      {
        q: "À quoi sert « Ma zone » ?",
        r: "Il réunit les sources qui couvrent ta ville, puis ta région, puis le Cameroun. Change ta zone dans Profil › Ma zone.",
      },
      {
        q: "Que signifie le badge « Officiel » ?",
        r: "L’article vient d’une source officielle (BEAC, COBAC, ministère…). Le badge « PDF » indique que le lien ouvre le texte original. Un document scanné est signalé sans résumé : ouvre le texte original pour le lire.",
      },
      {
        q: "Comment ajouter une source ?",
        r: "Avec le bouton +. Choisis dans le catalogue, ou colle l’adresse d’un site, d’un flux RSS ou d’une page de communiqués : sans flux RSS, la page est lue directement, PDF compris.",
      },
    ],
  },
  {
    theme: "Cauri IA, revues et notes",
    questions: [
      {
        q: "Comment faire une revue de presse ?",
        r: "Cauri IA › Revue de presse : choisis la période, les catégories, les sources et ton modèle, puis « Rédiger la revue de presse ». Le fichier se télécharge en Word et en PDF.",
      },
      {
        q: "Mon modèle est repris comment ?",
        r: "Seul son habillage est gardé : en-tête, pied de page, logo et styles. Le contenu d’exemple de ton modèle n’apparaît jamais dans le document produit.",
      },
      {
        q: "Combien de temps prend une note Cauri ?",
        r: "Quelques minutes : Cauri tourne sur nos serveurs au Cameroun et rédige une note à la fois. Tu peux quitter la page, tu es prévenu quand elle est prête.",
      },
      {
        q: "Les notes sont-elles fiables ?",
        r: "Cauri n’écrit qu’à partir des articles de tes sources et cite la source de chaque fait entre crochets. Relis toujours une note avant de la diffuser.",
      },
      {
        q: "Puis-je changer la police des documents ?",
        r: "Oui : Cauri IA › Typographie. Les titres sont en Tangerine par défaut, le texte en Source Sans 3. Le choix vaut pour les revues et les notes.",
      },
    ],
  },
  {
    theme: "Compte",
    questions: [
      {
        q: "Combien coûte Sentinelle 237 ?",
        r: "Le fil et tes sources sont gratuits. Les 14 premiers jours, tout est offert. Ensuite, Cauri IA et les revues de presse demandent un abonnement : Plus à 20 000 FCFA par mois pour une personne, ou Organisation à 15 000 FCFA par utilisateur et par mois, sans limite d’utilisateurs. Demande-le dans Profil › Mon abonnement : l’équipe t’envoie le devis puis active ta formule.",
      },
      {
        q: "Comment changer ma photo de profil ?",
        r: "Profil › Modifier mon profil, puis appuie sur ta photo. Elle est recadrée et ses données de localisation sont retirées.",
      },
      {
        q: "Le texte est trop petit, comment l’agrandir ?",
        r: "Profil › Accessibilité : taille du texte, gras, contraste renforcé et animations réduites.",
      },
      {
        q: "J’ai oublié mon mot de passe",
        r: "Sur l’écran de connexion, « Mot de passe oublié ? » t’envoie un lien de réinitialisation par e-mail.",
      },
    ],
  },
]

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
const heure = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

export default function Aide() {
  const { startTour } = useGuide()
  const [params] = useSearchParams()
  const [recherche, setRecherche] = useState("")
  const [ouverte, setOuverte] = useState<string | null>(null)
  const supportRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (params.get("support")) supportRef.current?.scrollIntoView({ block: "start" })
  }, [params])

  const faq = useMemo(() => {
    const r = sansAccents(recherche.trim())
    if (!r) return FAQ
    return FAQ.map((t) => ({ ...t, questions: t.questions.filter((x) => sansAccents(`${x.q} ${x.r}`).includes(r)) })).filter((t) => t.questions.length)
  }, [recherche])

  return (
    <MainLayout active={{ type: "dashboard" }} mobileEntete="aucun">
      <div className="mx-auto w-full max-w-[1100px]">
        <h1 className="pt-1 ty-lt">Aide et support</h1>
        <p className="mt-1 ty-sub text-encre2">Les réponses aux questions courantes, et l’équipe si elles ne suffisent pas.</p>
        {/* Téléphone : la conversation est sous les questions, on y mène directement */}
        <button
          type="button"
          onClick={() => supportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pri12 px-4 ty-sub font-semibold text-pri lg:hidden"
        >
          <MessageCircle className="size-[18px]" aria-hidden />
          Écrire au support
        </button>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
          <section aria-labelledby="titre-faq">
            <h2 id="titre-faq" className="sr-only">
              Questions fréquentes
            </h2>
            <label className="flex h-11 items-center gap-2 rounded-[12px] bg-groupe px-3">
              <Search className="size-[18px] shrink-0 text-encre2" aria-hidden />
              <span className="sr-only">Chercher dans l’aide</span>
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Chercher : revue, modèle, police, source…"
                className="min-w-0 flex-1 bg-transparent ty-body outline-none placeholder:text-encre3"
              />
            </label>

            {faq.length === 0 && (
              <p className="mt-6 ty-sub text-encre2">Rien sur « {recherche} ». Écris-nous : l’équipe te répond.</p>
            )}
            {faq.map((t) => (
              <div key={t.theme} className="mt-6">
                <h3 className="ty-t3">{t.theme}</h3>
                <ul className="mt-1">
                  {t.questions.map((x) => {
                    const id = `${t.theme}-${x.q}`
                    const ouvert = ouverte === id || !!recherche.trim()
                    return (
                      <li key={x.q} className="border-b border-ligne">
                        <button
                          type="button"
                          aria-expanded={ouvert}
                          onClick={() => setOuverte(ouverte === id ? null : id)}
                          className="flex min-h-14 w-full cursor-pointer items-center gap-3 py-3 text-left ty-hl"
                        >
                          <span className="flex-1">{x.q}</span>
                          <ChevronDown className={cn("size-[18px] shrink-0 text-encre2 transition-transform", ouvert && "rotate-180")} aria-hidden />
                        </button>
                        {ouvert && <p className="pb-4 ty-body text-encre2">{x.r}</p>}
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}

            <button
              type="button"
              onClick={startTour}
              className="mt-8 flex w-full cursor-pointer items-center gap-3 rounded-[16px] bg-groupe p-4 text-left hover:bg-ligne"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-fond text-pri">
                <Compass className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block ty-hl">Revoir la visite guidée</span>
                <span className="block ty-foot text-encre2">Les écrans principaux en moins d’une minute.</span>
              </span>
            </button>
          </section>

          <section ref={supportRef} aria-labelledby="titre-support" className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start">
            <ConversationSupport />
          </section>
        </div>
      </div>
    </MainLayout>
  )
}

/** Conversation avec l'équipe : les messages, puis la zone de saisie. */
function ConversationSupport() {
  const [messages, setMessages] = useState<MessageSupport[] | null>(null)
  const [texte, setTexte] = useState("")
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const finRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let annule = false
    const charger = () =>
      getMonSupport()
        .then((r) => !annule && setMessages(r.messages))
        .catch(() => !annule && setMessages((m) => m ?? []))
    void charger()
    // Les réponses de l'équipe arrivent sans recharger la page
    const t = window.setInterval(charger, 20_000)
    return () => {
      annule = true
      window.clearInterval(t)
    }
  }, [])

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" })
  }, [messages?.length])

  async function envoyer(e: React.FormEvent) {
    e.preventDefault()
    if (!texte.trim()) return
    setEnvoi(true)
    setErreur(null)
    try {
      const m = await ecrireSupport(texte.trim())
      setMessages((l) => [...(l ?? []), m])
      setTexte("")
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="flex flex-col rounded-[20px] border border-ligne bg-fond">
      <div className="flex items-center gap-3 border-b border-ligne p-4">
        <span className="flex size-10 items-center justify-center rounded-full bg-pri text-white">
          <MessageCircle className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="titre-support" className="ty-hl">
            Écrire au support
          </h2>
          <p className="ty-foot text-encre2">L’équipe te répond ici, en général dans la journée ouvrée.</p>
        </div>
      </div>

      <div className="flex max-h-[min(460px,55svh)] min-h-[220px] flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        {messages === null && (
          <div className="m-auto">
            <Spinner />
          </div>
        )}
        {messages?.length === 0 && (
          <p className="m-auto max-w-[30ch] text-center ty-sub text-encre2">
            Une question, un souci, une idée ? Écris-nous : ta conversation reste ici.
          </p>
        )}
        {messages?.map((m) => (
          <div key={m.id_message} className={cn("flex max-w-[85%] flex-col", m.auteur === "client" ? "self-end items-end" : "self-start")}>
            <p
              className={cn(
                "rounded-[16px] px-3.5 py-2.5 ty-body whitespace-pre-line",
                m.auteur === "client" ? "rounded-br-[6px] bg-pri text-white" : "rounded-bl-[6px] bg-groupe text-encre"
              )}
            >
              {m.texte}
            </p>
            <span className="mt-1 ty-cap font-normal text-encre3">
              {m.auteur === "support" ? `${m.nom ?? "Équipe"} · ` : ""}
              {heure(m.createdAt)}
            </span>
          </div>
        ))}
        <div ref={finRef} />
      </div>

      <form onSubmit={envoyer} className="border-t border-ligne p-3">
        {erreur && <p className="mb-2 ty-foot text-err">{erreur}</p>}
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Ton message</span>
            <textarea
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              rows={2}
              maxLength={4000}
              placeholder="Décris ta question ou ton problème…"
              className="w-full resize-none rounded-[14px] bg-champ px-3.5 py-2.5 ty-body outline-none placeholder:text-encre3 focus:ring-2 focus:ring-pri50"
            />
          </label>
          <Bouton type="submit" className="w-auto shrink-0 px-4" disabled={!texte.trim()} chargement={envoi} aria-label="Envoyer">
            <Send className="size-[18px]" />
          </Bouton>
        </div>
      </form>
    </div>
  )
}
