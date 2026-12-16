import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Ban, Bookmark, ExternalLink, Heart, Lightbulb, PenLine, Share2, Square, Volume2 } from "lucide-react"
import { MIconButton } from "@/components/mira/mira"
import { Bouton } from "@/components/v3/ui"
import { arreterVoix, lireAVoixHaute, useAccessibilite, voixDisponible } from "@/lib/accessibilite"
import { trackSignal } from "@/lib/signals"
import type { SignalSource } from "@/lib/api/articles"
import { cn } from "@/lib/utils"
import { SourceAvatar, type ArticleHandlers } from "./articles"
import { timeAgo, type DisplayArticle } from "./articleUtils"

/**
 * Lecture d'un article (modèle « News Hub », 3e écran) :
 * image en haut, volet blanc arrondi, barre de réactions flottante en bas.
 */
export function ArticleReader({
  article,
  handlers,
  source = "lecture",
  onClose,
}: {
  article: DisplayArticle | null
  handlers: ArticleHandlers
  source?: SignalSource
  onClose: () => void
}) {
  const openedAt = useRef(0)
  const id = article?.id_article
  const { voix } = useAccessibilite()
  // Article en cours d'écoute (la lecture s'arrête quand on change d'article ou qu'on ferme)
  const [ecouteId, setEcouteId] = useState<string | null>(null)
  const ecoute = Boolean(id) && ecouteId === id
  useEffect(() => () => arreterVoix(), [id])

  // Signaux : ouverture, puis temps passé à la fermeture
  useEffect(() => {
    if (!id) return
    openedAt.current = Date.now()
    trackSignal({ article_id: id, type: "ouverture", source })
    return () => {
      trackSignal({ article_id: id, type: "lecture", duree_ms: Date.now() - openedAt.current, source })
    }
  }, [id, source])

  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [id, onClose])

  if (!article) return null

  const published = article.publishedAt
    ? new Date(article.publishedAt).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : ""

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/40 font-sans text-m-ink sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={article.title}>
      <button type="button" aria-label="Fermer" className="absolute inset-0 hidden cursor-default sm:block" onClick={onClose} />
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-m-surface sm:h-[min(860px,100%)] sm:max-w-[560px] sm:rounded-[32px] sm:shadow-[0_30px_80px_rgba(0,0,0,0.3)]">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-32">
          {/* Image */}
          <div className="relative h-[clamp(240px,40vh,360px)] w-full shrink-0 bg-m-surface-4">
            {article.imageUrl ? (
              <img src={article.imageUrl} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center pb-8" style={{ backgroundColor: "#2e2e38" }}>
                <SourceAvatar name={article.feedName} logo={article.feedLogo} className="size-16 text-[18px]" />
              </div>
            )}
            <div className="absolute inset-x-4 top-[max(env(safe-area-inset-top),16px)] flex items-center justify-between">
              <MIconButton label="Retour" tone="glass" onClick={onClose}>
                <ArrowLeft />
              </MIconButton>
              <span className="text-[15px] font-semibold text-white drop-shadow">Lecture</span>
              <MIconButton label="Partager" tone="glass" onClick={() => handlers.onShare(article, source)}>
                <Share2 />
              </MIconButton>
            </div>
          </div>

          {/* Volet blanc */}
          <article className="relative -mt-10 rounded-t-[30px] bg-m-surface px-5 pt-5 sm:px-7">
            <div className="flex items-center gap-2.5">
              <SourceAvatar name={article.feedName} logo={article.feedLogo} className="size-11" />
              <div className="min-w-0 flex-1">
                <p className="truncate ty-hl">{article.feedName}</p>
                <p className="ty-foot text-encre2">{timeAgo(article.publishedAt)}</p>
              </div>
              {voix && voixDisponible() && (
                <button
                  type="button"
                  onClick={() => {
                    if (ecoute) {
                      arreterVoix()
                      setEcouteId(null)
                    } else {
                      setEcouteId(article.id_article)
                      lireAVoixHaute(`${article.title}. ${article.excerpt ?? ""}`, () => setEcouteId(null))
                    }
                  }}
                  aria-pressed={ecoute}
                  className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-pri12 px-4 ty-sub font-semibold text-pri"
                >
                  {ecoute ? <Square className="size-4" fill="currentColor" /> : <Volume2 className="size-[18px]" />}
                  {ecoute ? "Arrêter" : "Écouter"}
                </button>
              )}
            </div>
            <h1 className="mt-4 ty-t1 text-pretty">{article.title}</h1>
            {published && <p className="mt-2 ty-foot text-encre2">{published}</p>}
            {article.excerpt && <p className="mt-4 ty-body leading-[1.6] text-encre2">{article.excerpt}</p>}
            {article.annotation && (
              <p className="mt-5 rounded-[14px] bg-m-surface-2 px-4 py-3 text-[14px] leading-snug text-m-strong">
                <PenLine className="mr-2 inline size-4 text-m-soft" />
                {article.annotation}
              </p>
            )}
            {article.url && (
              <Bouton className="mt-6" onClick={() => window.open(article.url, "_blank", "noopener,noreferrer")}>
                {article.document ? "Ouvrir le texte original (PDF)" : "Lire l’article complet"} <ExternalLink className="size-[18px]" />
              </Bouton>
            )}
          </article>
        </div>

        {/* Barre de réactions flottante */}
        <div className="absolute inset-x-3 bottom-[calc(14px+env(safe-area-inset-bottom))] flex items-center gap-1.5 rounded-full border border-m-line bg-m-surface p-2 shadow-[var(--m-float-shadow)]">
          <ReaderReaction article={article} handlers={handlers} source={source} value="aime" label="J’aime" icon={Heart} />
          <ReaderReaction article={article} handlers={handlers} source={source} value="pertinent" label="Pertinent" icon={Lightbulb} />
          <ReaderReaction article={article} handlers={handlers} source={source} value="pas_interesse" label="Pas intéressé" icon={Ban} />
          <span className="flex-1" />
          <button
            type="button"
            aria-pressed={article.savedForLater}
            aria-label="À lire plus tard"
            title="À lire plus tard"
            onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
            className={cn(
              "flex size-10 cursor-pointer items-center justify-center rounded-full border border-m-line [&_svg]:size-[17px]",
              article.savedForLater && "border-pri bg-pri text-surpri"
            )}
          >
            <Bookmark className={cn(article.savedForLater && "fill-current")} />
          </button>
        </div>
      </div>
    </div>
  )
}

function ReaderReaction({
  article,
  handlers,
  source,
  value,
  label,
  icon: Icon,
}: {
  article: DisplayArticle
  handlers: ArticleHandlers
  source: SignalSource
  value: "aime" | "pertinent" | "pas_interesse"
  label: string
  icon: typeof Heart
}) {
  const active = article.reaction === value
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={() => handlers.onReact(article, active ? null : value, source)}
      className={cn(
        "flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-m-line px-3.5 text-[13px] font-semibold [&_svg]:size-[17px]",
        active ? "border-pri bg-pri text-surpri" : "hover:bg-champ"
      )}
    >
      <Icon className={cn(active && value === "aime" && "fill-current")} />
      <span className="max-sm:hidden">{label}</span>
    </button>
  )
}
