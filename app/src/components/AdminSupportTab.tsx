import { useEffect, useRef, useState } from "react"
import { ArrowLeft, CheckCircle2, RotateCcw, Search, Send } from "lucide-react"
import { toast } from "@/components/mira/toast-manager"
import { MButton, MHero, MSegmented, MSkeleton } from "@/components/mira/mira"
import { Avatar } from "@/components/v3/Avatar"
import { ApiError } from "@/lib/api/client"
import { changerStatutSupport, getFilSupport, getFilsSupport, repondreSupport, type FilSupportAdmin } from "@/lib/api/support"
import { cn } from "@/lib/utils"

type Filtre = "ouvert" | "resolu" | "tous"
const quand = (iso: string) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })
}

/** Support : conversations des abonnés, à gauche ; la conversation choisie et la réponse, à droite. */
export function AdminSupportTab() {
  const [filtre, setFiltre] = useState<Filtre>("ouvert")
  const [q, setQ] = useState("")
  const [liste, setListe] = useState<{ fils: FilSupportAdmin[]; ouverts: number; nonLus: number } | null>(null)
  const [choisi, setChoisi] = useState<string | null>(null)
  const [fil, setFil] = useState<FilSupportAdmin | null>(null)
  const [texte, setTexte] = useState("")
  const [envoi, setEnvoi] = useState(false)
  const finRef = useRef<HTMLDivElement>(null)

  const chargerListe = () =>
    getFilsSupport({ statut: filtre === "tous" ? undefined : filtre, q: q.trim() || undefined })
      .then(setListe)
      .catch(() => setListe((l) => l ?? { fils: [], ouverts: 0, nonLus: 0 }))

  useEffect(() => {
    const t0 = window.setTimeout(() => void chargerListe(), 250)
    const t = window.setInterval(() => void chargerListe(), 20_000)
    return () => {
      window.clearTimeout(t0)
      window.clearInterval(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtre, q])

  useEffect(() => {
    if (!choisi) return
    let annule = false
    const charger = () =>
      getFilSupport(choisi)
        .then((f) => {
          if (annule) return
          setFil(f)
          // Ouvrir la conversation la marque comme lue : la liste et les compteurs suivent
          void chargerListe()
        })
        .catch(() => undefined)
    void charger()
    const t = window.setInterval(charger, 15_000)
    return () => {
      annule = true
      window.clearInterval(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choisi])

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" })
  }, [fil?.messages?.length])

  async function repondre(e: React.FormEvent) {
    e.preventDefault()
    if (!choisi || !texte.trim()) return
    setEnvoi(true)
    try {
      const m = await repondreSupport(choisi, texte.trim())
      setFil((f) => (f ? { ...f, messages: [...(f.messages ?? []), m] } : f))
      setTexte("")
      void chargerListe()
    } catch (err) {
      toast.add({ title: "Réponse impossible", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    } finally {
      setEnvoi(false)
    }
  }

  async function basculer() {
    if (!fil) return
    const statut = fil.statut === "ouvert" ? "resolu" : "ouvert"
    try {
      await changerStatutSupport(fil.id_fil, statut)
      setFil({ ...fil, statut })
      toast.add({ title: statut === "resolu" ? "Conversation résolue" : "Conversation rouverte", description: fil.user.pseudo, type: "success" })
      void chargerListe()
    } catch (err) {
      toast.add({ title: "Erreur", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    }
  }

  return (
    <>
      <MHero
        title="Support."
        subtitle="Les messages des abonnés. Ils reçoivent ta réponse dans l’app et en notification."
        stats={[
          { value: liste ? liste.ouverts : "…", label: "Conversations ouvertes", dot: "bg-pri" },
          { value: liste ? liste.nonLus : "…", label: "Messages non lus", dot: "bg-err" },
        ]}
      />

      <div className="grid min-h-[560px] overflow-hidden rounded-[20px] border border-ligne lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Liste */}
        <div className={cn("flex flex-col border-ligne lg:border-r", choisi && "max-lg:hidden")}>
          <div className="flex flex-col gap-3 border-b border-ligne p-4">
            <label className="flex h-10 items-center gap-2 rounded-[10px] bg-groupe px-3">
              <Search className="size-4 text-encre2" aria-hidden />
              <span className="sr-only">Rechercher un abonné</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pseudo ou e-mail" className="min-w-0 flex-1 bg-transparent ty-sub outline-none" />
            </label>
            <MSegmented
              value={filtre}
              onChange={setFiltre}
              items={[
                { value: "ouvert", label: "Ouvertes" },
                { value: "resolu", label: "Résolues" },
                { value: "tous", label: "Toutes" },
              ]}
            />
          </div>
          <ul className="flex-1 overflow-y-auto">
            {!liste && Array.from({ length: 4 }, (_, i) => <MSkeleton key={i} className="m-3 h-14 rounded-2xl" />)}
            {liste?.fils.length === 0 && <li className="p-8 text-center ty-sub text-encre2">Aucune conversation</li>}
            {liste?.fils.map((f) => (
              <li key={f.id_fil}>
                <button
                  type="button"
                  onClick={() => setChoisi(f.id_fil)}
                  className={cn("flex w-full cursor-pointer items-center gap-3 border-b border-ligne px-4 py-3 text-left hover:bg-groupe", choisi === f.id_fil && "bg-groupe")}
                >
                  <Avatar user={f.user} taille={36} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate ty-sub", f.non_lus_support ? "font-semibold" : "font-medium")}>{f.user.pseudo}</span>
                      <span className="ml-auto shrink-0 ty-cap font-normal text-encre3">{quand(f.derniere_activite)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="truncate ty-foot text-encre2">
                        {f.dernier?.auteur === "support" ? "Toi : " : ""}
                        {f.dernier?.texte}
                      </span>
                      {f.non_lus_support > 0 && (
                        <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-pri px-1.5 ty-cap text-white">{f.non_lus_support}</span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Conversation */}
        <div className={cn("flex min-w-0 flex-col", !choisi && "max-lg:hidden")}>
          {!fil || fil.id_fil !== choisi ? (
            <p className="m-auto p-8 text-center ty-sub text-encre2">{choisi ? "Chargement…" : "Choisis une conversation à gauche."}</p>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-ligne p-4">
                <button type="button" onClick={() => setChoisi(null)} aria-label="Retour à la liste" className="flex size-10 items-center justify-center rounded-full hover:bg-groupe lg:hidden">
                  <ArrowLeft className="size-[18px]" />
                </button>
                <Avatar user={fil.user} taille={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate ty-hl">{fil.user.pseudo}</p>
                  <p className="truncate ty-foot text-encre2">
                    {fil.user.mail}
                    {fil.user.organisation ? ` · ${fil.user.organisation}` : ""}
                    {fil.user.region ? ` · ${fil.user.region}` : ""}
                  </p>
                </div>
                <MButton size="sm" variant={fil.statut === "ouvert" ? "light" : "white"} onClick={() => void basculer()}>
                  {fil.statut === "ouvert" ? <CheckCircle2 className="size-4!" /> : <RotateCcw className="size-4!" />}
                  {fil.statut === "ouvert" ? "Résolue" : "Rouvrir"}
                </MButton>
              </div>

              <div className="flex max-h-[460px] min-h-[300px] flex-1 flex-col gap-3 overflow-y-auto p-4">
                {(fil.messages ?? []).map((m) => (
                  <div key={m.id_message} className={cn("flex max-w-[80%] flex-col", m.auteur === "support" ? "items-end self-end" : "self-start")}>
                    <p
                      className={cn(
                        "rounded-[16px] px-3.5 py-2.5 ty-body whitespace-pre-line",
                        m.auteur === "support" ? "rounded-br-[6px] bg-pri text-white" : "rounded-bl-[6px] bg-groupe text-encre"
                      )}
                    >
                      {m.texte}
                    </p>
                    <span className="mt-1 ty-cap font-normal text-encre3">
                      {m.auteur === "support" ? `${m.nom ?? "Équipe"} · ` : ""}
                      {new Date(m.createdAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
                <div ref={finRef} />
              </div>

              <form onSubmit={repondre} className="flex items-end gap-2 border-t border-ligne p-3">
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Ta réponse</span>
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
                    placeholder={`Répondre à ${fil.user.pseudo}…`}
                    className="w-full resize-none rounded-[14px] bg-champ px-3.5 py-2.5 ty-body outline-none focus:ring-2 focus:ring-pri50"
                  />
                </label>
                <MButton type="submit" disabled={!texte.trim() || envoi} aria-label="Envoyer la réponse">
                  <Send className="size-4!" />
                  {envoi ? "Envoi…" : "Envoyer"}
                </MButton>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  )
}
