import { useCallback, useEffect, useRef, useState } from "react"
import { Ban, Bookmark, Heart, Lightbulb, Share2, X } from "lucide-react"
import { MIconButton } from "@/components/mira/mira"
import { trackSignal } from "@/lib/signals"
import type { ReactionArticle } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { RecoBadge, SourceAvatar, type ArticleHandlers } from "./articles"
import { timeAgo, type DisplayArticle } from "./articleUtils"

/** En dessous de ce temps, on considère que l'article a été « passé ». */
const SKIP_MS = 2500

/**
 * Mode défilement vertical (principe TikTok) : un article par écran,
 * on glisse vers le haut pour passer au suivant. Les réactions sont dans une colonne à droite.
 * Le temps passé sur chaque article est envoyé comme signal (lecture / passé).
 */
export function VerticalScroller({
  articles,
  handlers,
  onClose,
  onSeen,
  onNearEnd,
}: {
  articles: DisplayArticle[]
  handlers: ArticleHandlers
  onClose: () => void
  /** Appelé quand un article est resté affiché assez longtemps pour être considéré comme lu. */
  onSeen: (article: DisplayArticle) => void
  /** Appelé à l'approche de la fin de la liste, pour charger la suite (fil « Pour toi »). */
  onNearEnd?: () => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const current = useRef<{ id: string; since: number } | null>(null)
  const listRef = useRef(articles)
  const seenRef = useRef(onSeen)
  const nearEndRef = useRef(onNearEnd)
  useEffect(() => {
    listRef.current = articles
    seenRef.current = onSeen
    nearEndRef.current = onNearEnd
  })

  const closeSlide = useCallback(() => {
    const c = current.current
    if (!c) return
    const duree = Date.now() - c.since
    trackSignal({ article_id: c.id, type: duree < SKIP_MS ? "passe" : "lecture", duree_ms: duree, source: "defilement" })
    if (duree >= SKIP_MS) {
      const a = listRef.current.find((x) => x.id_article === c.id)
      if (a && !a.read) seenRef.current(a)
    }
    current.current = null
  }, [])

  // Article actif = celui qui occupe la majorité de l'écran
  useEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const i = Number((entry.target as HTMLElement).dataset.index)
          const a = listRef.current[i]
          if (!a || current.current?.id === a.id_article) continue
          closeSlide()
          current.current = { id: a.id_article, since: Date.now() }
          setIndex(i)
          if (i >= listRef.current.length - 4) nearEndRef.current?.()
        }
      },
      { root, threshold: 0.6 }
    )
    root.querySelectorAll("[data-index]").forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [articles.length, closeSlide])

  // Fermeture : on enregistre le dernier article vu
  useEffect(() => () => closeSlide(), [closeSlide])

  useEffect(() => {
    const go = (delta: number) => {
      const root = scrollRef.current
      if (root) root.scrollBy({ top: delta * root.clientHeight, behavior: "smooth" })
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault()
        go(1)
      }
      if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault()
        go(-1)
      }
    }
    window.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-[#0f1612] font-sans" role="dialog" aria-modal="true" aria-label="Mode défilement">
      <div ref={scrollRef} className="v2-snap relative h-[100dvh] w-full overflow-y-auto sm:max-w-[460px]">
        {articles.length === 0 && (
          <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 px-8 text-center text-white">
            <p className="text-[18px] font-semibold">Rien de neuf pour l’instant</p>
            <p className="text-[14px] text-white/70">Reviens plus tard, tes flux sont surveillés en continu.</p>
          </div>
        )}
        {articles.map((article, i) => (
          <Slide
            key={article.id_article}
            index={i}
            total={articles.length}
            article={article}
            handlers={handlers}
            near={Math.abs(i - index) <= 2}
          />
        ))}
      </div>

      {/* Barre du haut (fixe) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex justify-center">
        <div className="pointer-events-auto flex w-full items-center justify-between px-4 pt-[max(env(safe-area-inset-top),16px)] sm:max-w-[460px]">
          <MIconButton label="Fermer le mode défilement" tone="glass" onClick={onClose}>
            <X />
          </MIconButton>
          <span className="border-b-2 border-white pb-1 text-[15px] font-semibold text-white drop-shadow">Pour toi</span>
          <span className="rounded-full bg-white/25 px-3 py-1.5 text-[12px] font-semibold text-white tabular-nums backdrop-blur-md">
            {articles.length ? `${index + 1}/${articles.length}` : "0"}
          </span>
        </div>
      </div>
    </div>
  )
}

const RAIL: { value: ReactionArticle; label: string; short: string; icon: typeof Heart }[] = [
  { value: "aime", label: "J’aime", short: "J’aime", icon: Heart },
  { value: "pertinent", label: "Pertinent", short: "Pertinent", icon: Lightbulb },
  { value: "pas_interesse", label: "Pas intéressé", short: "Bof", icon: Ban },
]

function Slide({
  article,
  handlers,
  index,
  total,
  near,
}: {
  article: DisplayArticle
  handlers: ArticleHandlers
  index: number
  total: number
  near: boolean
}) {
  return (
    <section
      data-index={index}
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden"
      aria-label={`Article ${index + 1} sur ${total}`}
    >
      {/* Image plein cadre + colonne de réactions */}
      <div className="relative min-h-0 flex-1 bg-[#2b3a31]">
        {article.imageUrl && near ? (
          <img src={article.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center pb-8">
            <SourceAvatar name={article.feedName} logo={article.feedLogo} className="size-20 text-[22px]" />
          </div>
        )}

        {/* Réactions : seulement les trois réactions, posées juste au-dessus du volet */}
        <div className="absolute right-3 bottom-[42px] flex flex-col items-center gap-2.5">
          {RAIL.map(({ value, label, short, icon: Icon }) => {
            const active = article.reaction === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                aria-label={label}
                onClick={() => handlers.onReact(article, active ? null : value, "defilement")}
                className="flex cursor-pointer flex-col items-center gap-1 text-[10px] font-semibold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.5)]"
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.2)] transition-[background-color,transform] active:scale-90",
                    active ? "bg-[#111] text-white" : "bg-white text-[#111]"
                  )}
                >
                  <Icon className={cn("size-5", active && value === "aime" && "fill-[#ff4d6d] text-[#ff4d6d]")} />
                </span>
                {short}
              </button>
            )
          })}
        </div>
      </div>

      {/* Volet (suit le mode jour / nuit) */}
      <article className="m-scroll-reveal relative -mt-[30px] flex max-h-[52dvh] shrink-0 flex-col rounded-t-[30px] bg-m-surface px-5 pt-5 pb-[max(env(safe-area-inset-bottom),14px)] text-m-ink">
        <div className="flex items-center gap-2.5">
          <SourceAvatar name={article.feedName} logo={article.feedLogo} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{article.feedName}</p>
            <p className="flex items-center gap-1.5 text-[12px] text-m-soft">
              {timeAgo(article.publishedAt)}
              <RecoBadge reco={article.reco} />
            </p>
          </div>
        </div>
        <h2 className="mt-3.5 line-clamp-3 text-[21px] leading-[1.25] font-semibold tracking-[-0.01em] text-pretty">{article.title}</h2>
        {article.excerpt && <p className="mt-2 line-clamp-4 text-[14px] leading-[1.55] text-m-body">{article.excerpt}</p>}
        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handlers.onOpen(article)}
            className="inline-flex h-11 cursor-pointer items-center rounded-full bg-m-shiraz px-5 text-[14px] font-semibold text-white"
          >
            Lire l’article
          </button>
          <span className="flex-1" />
          <button
            type="button"
            aria-pressed={article.savedForLater}
            aria-label="À lire plus tard"
            title="À lire plus tard"
            onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
            className={cn(
              "flex size-11 cursor-pointer items-center justify-center rounded-full shadow-[inset_0_0_0_1px_var(--color-m-line)]",
              article.savedForLater ? "bg-m-ink text-m-bg" : "bg-m-surface-2 text-m-ink"
            )}
          >
            <Bookmark className={cn("size-[18px]", article.savedForLater && "fill-current")} />
          </button>
          <button
            type="button"
            aria-label="Partager"
            title="Partager"
            onClick={() => handlers.onShare(article, "defilement")}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-m-surface-2 text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)]"
          >
            <Share2 className="size-[18px]" />
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-m-soft">
          {index < total - 1 ? "Glisse vers le haut pour l’article suivant" : "Tu as tout vu pour l’instant"}
        </p>
      </article>
    </section>
  )
}
