import { useCallback, useEffect, useRef, useState } from "react"
import { Ban, Bookmark, Heart, Lightbulb, Share2, X } from "lucide-react"
import { trackSignal } from "@/lib/signals"
import { useAccessibilite } from "@/lib/accessibilite"
import { PastilleSource } from "@/components/v3/articles"
import type { ReactionArticle } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { type ArticleHandlers } from "./articles"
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

  // Réglage d'accessibilité « Avancer seul » : article suivant toutes les 10 secondes
  const { avanceAuto } = useAccessibilite()
  useEffect(() => {
    if (!avanceAuto || index >= articles.length - 1) return
    const t = window.setTimeout(() => {
      const root = scrollRef.current
      if (root) root.scrollBy({ top: root.clientHeight, behavior: "smooth" })
    }, 10_000)
    return () => window.clearTimeout(t)
  }, [avanceAuto, index, articles.length])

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
    <div className="fixed inset-0 z-50 flex justify-center bg-[#101016] text-white" role="dialog" aria-modal="true" aria-label="Mode défilement">
      <div ref={scrollRef} className="v2-snap relative h-[100dvh] w-full overflow-y-auto sm:max-w-[460px]">
        {articles.length === 0 && (
          <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 px-8 text-center">
            <p className="ty-t3">Rien de neuf pour l’instant</p>
            <p className="ty-sub text-white/75">Reviens plus tard, tes sources sont surveillées en continu.</p>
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
        <div className="pointer-events-auto flex h-11 w-full items-center gap-3 px-4 mt-[max(env(safe-area-inset-top),12px)] sm:max-w-[460px]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le mode défilement"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-[#101016]/55"
          >
            <X className="size-[18px]" strokeWidth={2} />
          </button>
          <p className="flex-1 ty-hl">Pour toi</p>
          <span className="flex h-7 items-center rounded-full bg-[#101016]/55 px-3 ty-foot tabular-nums" aria-live="polite">
            {articles.length ? `${index + 1} / ${articles.length}` : "0"}
          </span>
        </div>
      </div>
    </div>
  )
}

const VERRE = "bg-[#101016]/55"
const RAIL: { value: ReactionArticle; label: string; icon: typeof Heart }[] = [
  { value: "aime", label: "J’aime", icon: Heart },
  { value: "pertinent", label: "Pertinent", icon: Lightbulb },
  { value: "pas_interesse", label: "Pas intéressé", icon: Ban },
]

/** Durée de lecture estimée à partir du résumé (200 mots/min, 2 min minimum pour un article complet). */
function dureeLecture(a: DisplayArticle) {
  const mots = (a.excerpt ?? "").split(/\s+/).filter(Boolean).length
  return Math.max(2, Math.round((mots * 6) / 200))
}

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
  const raison = article.reco
    ? article.reco.decouverte
      ? article.reco.raison.texte.replace(/^Découverte · /, "Découverte · ")
      : article.reco.raison.texte
    : null
  return (
    <section data-index={index} className="relative h-[100dvh] w-full overflow-hidden bg-[#2e2e38]" aria-label={`Article ${index + 1} sur ${total}`}>
      {article.imageUrl && near ? (
        <img src={article.imageUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center pb-40">
          <PastilleSource nom={article.feedName} logo={article.feedLogo} className="size-20 text-[22px]" />
        </div>
      )}
      {/* Voile uni : lisibilité du texte blanc (pas de dégradé) */}
      <span aria-hidden className="absolute inset-0 bg-[#101016]/40" />

      {/* Actions */}
      <div className="absolute top-[calc(max(env(safe-area-inset-top),12px)+64px)] right-3 bottom-[214px] flex flex-col items-center justify-end gap-[clamp(4px,1.6dvh,16px)]">
        {RAIL.map(({ value, label, icon: Icon }) => {
          const actif = article.reaction === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={actif}
              onClick={() => handlers.onReact(article, actif ? null : value, "defilement")}
              className="flex w-[72px] cursor-pointer flex-col items-center gap-1 text-[11px] leading-[13px] font-medium"
            >
              <span className={cn("flex size-[clamp(40px,6dvh,48px)] items-center justify-center rounded-full", actif ? "bg-[#4b4ba4]" : VERRE)}>
                <Icon className="size-[22px]" strokeWidth={2} fill={actif && value === "aime" ? "currentColor" : "none"} />
              </span>
              {label}
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={article.savedForLater}
          onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
          className="flex w-[72px] cursor-pointer flex-col items-center gap-1 text-[11px] leading-[13px] font-medium"
        >
          <span className={cn("flex size-[clamp(40px,6dvh,48px)] items-center justify-center rounded-full", article.savedForLater ? "bg-[#4b4ba4]" : VERRE)}>
            <Bookmark className="size-[22px]" strokeWidth={2} fill={article.savedForLater ? "currentColor" : "none"} />
          </span>
          Plus tard
        </button>
        <button
          type="button"
          onClick={() => handlers.onShare(article, "defilement")}
          className="flex w-[72px] cursor-pointer flex-col items-center gap-1 text-[11px] leading-[13px] font-medium"
        >
          <span className={cn("flex size-[clamp(40px,6dvh,48px)] items-center justify-center rounded-full", VERRE)}>
            <Share2 className="size-[22px]" strokeWidth={2} />
          </span>
          Partager
        </button>
      </div>

      {/* Texte */}
      <div className="absolute right-[92px] bottom-[max(34px,env(safe-area-inset-bottom))] left-5">
        {raison && (
          <span className="inline-flex min-h-7 max-w-full items-center rounded-full bg-white px-3 py-1 ty-cap font-semibold text-[#4b4ba4]">
            <span className="line-clamp-2">{raison}</span>
          </span>
        )}
        <h2 className="mt-3 line-clamp-3 text-[calc(24px*var(--ts,1))] [@media(min-height:740px)]:line-clamp-4 leading-[calc(30px*var(--ts,1))] font-semibold text-pretty">
          {article.title}
        </h2>
        <p className="mt-3 flex items-center gap-2 ty-foot">
          <PastilleSource nom={article.feedName} logo={article.feedLogo} />
          <span className="truncate font-medium">{article.feedName}</span>
          <span className="shrink-0 opacity-85">
            · {timeAgo(article.publishedAt)} · {dureeLecture(article)} min
          </span>
        </p>
        <button
          type="button"
          onClick={() => handlers.onOpen(article)}
          className="mt-4 flex h-[50px] w-full cursor-pointer items-center justify-center rounded-full bg-[#4b4ba4] ty-hl text-white"
        >
          Lire l’article
        </button>
        <p className="sr-only">{index < total - 1 ? "Glisse vers le haut pour l’article suivant." : "Tu as tout vu pour l’instant."}</p>
      </div>
    </section>
  )
}
