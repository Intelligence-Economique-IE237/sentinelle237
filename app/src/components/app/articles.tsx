import { useEffect, useRef, useState } from "react"
import type React from "react"
import { Ban, Bookmark, Clapperboard, Eye, EyeOff, ExternalLink, Heart, Lightbulb, MoreVertical, PenLine, Rss, Share2 } from "lucide-react"
import { MMenu, MMenuContent, MMenuItem, MMenuTrigger } from "@/components/mira/menu"
import { MButton, MSkeleton, MTextarea } from "@/components/mira/mira"
import { colorFor, initials } from "@/components/mira/mira-styles"
import type { ReactionArticle } from "@/lib/api/types"
import type { SignalSource } from "@/lib/api/articles"
import { cn } from "@/lib/utils"
import { groupByDateSection, timeAgo, type DisplayArticle } from "./articleUtils"

export interface ArticleHandlers {
  onOpen: (article: DisplayArticle) => void
  onToggleRead: (id: string, currentRead: boolean, e?: React.MouseEvent) => void
  onToggleSaved: (id: string, e?: React.MouseEvent) => void
  onReact: (article: DisplayArticle, reaction: ReactionArticle | null, source: SignalSource) => void
  onShare: (article: DisplayArticle, source: SignalSource) => void
  openNoteId: string | null
  onOpenNoteChange: (id: string | null) => void
  noteDraft: string
  onNoteDraftChange: (value: string) => void
  onSaveAnnotation: (id: string) => void
}

/* ------------------------------------------------------------------ */
/* Pastille de source                                                  */
/* ------------------------------------------------------------------ */

export function SourceAvatar({ name, logo, className }: { name: string; logo?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (logo && !failed) {
    return (
      <span
        aria-hidden
        className={cn("flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]", className)}
      >
        <img src={logo} alt="" className="size-[70%] object-contain" onError={() => setFailed(true)} />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white", className)}
      style={{ backgroundColor: colorFor(name) }}
    >
      {initials(name)}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Réactions                                                           */
/* ------------------------------------------------------------------ */

const REACTIONS: { value: ReactionArticle; label: string; icon: typeof Heart }[] = [
  { value: "aime", label: "J’aime", icon: Heart },
  { value: "pertinent", label: "Pertinent", icon: Lightbulb },
  { value: "pas_interesse", label: "Pas intéressé", icon: Ban },
]

const PILL_BTN =
  "flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-m-line bg-m-surface px-2.5 text-[12px] font-medium text-m-ink transition-colors outline-none hover:bg-m-surface-2 focus-visible:ring-2 focus-visible:ring-m-ink/30 [&_svg]:size-4"

export function ReactionBar({
  article,
  handlers,
  source,
}: {
  article: DisplayArticle
  handlers: ArticleHandlers
  source: SignalSource
}) {
  return (
    <div className="flex items-center gap-1.5">
      {REACTIONS.map(({ value, label, icon: Icon }) => {
        const active = article.reaction === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            onClick={() => handlers.onReact(article, active ? null : value, source)}
            className={cn(PILL_BTN, active && "border-m-ink bg-m-ink text-white hover:bg-m-ink")}
          >
            <Icon className={cn(active && value === "aime" && "fill-m-love text-m-love")} />
          </button>
        )
      })}
      <span className="flex-1" />
      <button
        type="button"
        aria-pressed={article.savedForLater}
        aria-label={article.savedForLater ? "Retirer de « À lire plus tard »" : "À lire plus tard"}
        title={article.savedForLater ? "Retirer de « À lire plus tard »" : "À lire plus tard"}
        onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
        className={cn(PILL_BTN, article.savedForLater && "border-m-ink bg-m-ink text-white hover:bg-m-ink")}
      >
        <Bookmark className={cn(article.savedForLater && "fill-current")} />
      </button>
      <button type="button" aria-label="Partager" title="Partager" onClick={() => handlers.onShare(article, source)} className={PILL_BTN}>
        <Share2 />
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Carte d'article (modèle « News Hub »)                               */
/* ------------------------------------------------------------------ */

export function ArticleCard({
  article,
  handlers,
  revealDelay = 0,
  className,
}: {
  article: DisplayArticle
  handlers: ArticleHandlers
  revealDelay?: number
  className?: string
}) {
  const { onOpen, onToggleRead, openNoteId, onOpenNoteChange, noteDraft, onNoteDraftChange, onSaveAnnotation } = handlers
  const noteOpen = openNoteId === article.id_article

  if (article.reaction === "pas_interesse") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[24px] bg-m-surface/70 px-5 py-4 text-[13px] text-m-soft">
        <span className="min-w-0">Article masqué : on t’en proposera moins de ce genre.</span>
        <button
          type="button"
          className="shrink-0 cursor-pointer font-semibold text-m-ink hover:opacity-70"
          onClick={() => handlers.onReact(article, null, "fil")}
        >
          Annuler
        </button>
      </div>
    )
  }

  return (
    <article
      className={cn("m-reveal flex min-w-0 flex-col rounded-[24px] bg-m-surface p-3.5 shadow-[var(--m-card-shadow)] sm:p-4", className)}
      style={{ animationDelay: `${revealDelay}ms` }}
    >
      <header className="flex items-center gap-2.5">
        <SourceAvatar name={article.feedName || "Source"} logo={article.feedLogo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{article.feedName || "Source"}</p>
          <p className="mt-px flex items-center gap-1.5 text-[12px] text-m-soft">
            {timeAgo(article.publishedAt)}
            {!article.read && (
              <>
                <span aria-hidden>·</span>
                <span className="font-medium text-m-green">Nouveau</span>
              </>
            )}
          </p>
        </div>
        <MMenu>
          <MMenuTrigger
            render={
              <button
                type="button"
                aria-label="Plus d’options"
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-m-line bg-m-surface text-m-ink hover:bg-m-surface-2"
              >
                <MoreVertical className="size-4" />
              </button>
            }
          />
          <MMenuContent align="end" sideOffset={6} className="w-56">
            <MMenuItem onClick={() => onToggleRead(article.id_article, article.read)}>
              {article.read ? <EyeOff /> : <Eye />} {article.read ? "Marquer comme non lu" : "Marquer comme lu"}
            </MMenuItem>
            <MMenuItem
              onClick={() => {
                onNoteDraftChange(article.annotation ?? "")
                onOpenNoteChange(article.id_article)
              }}
            >
              <PenLine /> {article.annotation ? "Modifier ma note" : "Annoter"}
            </MMenuItem>
            {article.url && (
              <MMenuItem onClick={() => window.open(article.url, "_blank", "noopener,noreferrer")}>
                <ExternalLink /> Ouvrir la source
              </MMenuItem>
            )}
          </MMenuContent>
        </MMenu>
      </header>

      <button
        type="button"
        onClick={() => onOpen(article)}
        className="mt-3 cursor-pointer text-left outline-none focus-visible:underline"
        aria-label={`Lire : ${article.title}`}
      >
        <h3 className={cn("line-clamp-3 text-[17px] leading-[1.3] font-semibold text-pretty", article.read && "text-m-strong")}>
          {article.title}
        </h3>
        {article.imageUrl ? (
          <span className="mt-3 block aspect-[16/10] w-full overflow-hidden rounded-[16px] bg-m-surface-4">
            <img
              src={article.imageUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
              onError={(e) => {
                const parent = e.currentTarget.parentElement
                if (parent) parent.style.display = "none"
              }}
            />
          </span>
        ) : (
          article.excerpt && <p className="mt-2 line-clamp-3 text-[14px] leading-[1.55] text-m-body">{article.excerpt}</p>
        )}
      </button>

      {article.annotation && !noteOpen && (
        <p className="mt-3 line-clamp-2 rounded-[12px] bg-m-surface-2 px-3 py-2 text-[13px] leading-snug text-m-strong">
          <PenLine className="mr-1.5 inline size-3.5 text-m-soft" />
          {article.annotation}
        </p>
      )}
      {noteOpen && (
        <div className="mt-3 flex flex-col gap-2">
          <MTextarea
            autoFocus
            placeholder="Ta note sur cet article…"
            value={noteDraft}
            onChange={(e) => onNoteDraftChange(e.target.value)}
            rows={3}
            className="min-h-20"
          />
          <div className="flex justify-end gap-2">
            <MButton variant="white" size="sm" onClick={() => onOpenNoteChange(null)}>
              Annuler
            </MButton>
            <MButton size="sm" onClick={() => onSaveAnnotation(article.id_article)}>
              Enregistrer
            </MButton>
          </div>
        </div>
      )}

      <div className="mt-3">
        <ReactionBar article={article} handlers={handlers} source="fil" />
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Pile « À la une » : la carte principale avec deux sources en retrait */
/* ------------------------------------------------------------------ */

function Deck({
  articles,
  handlers,
  onOpenScroller,
}: {
  articles: DisplayArticle[]
  handlers: ArticleHandlers
  onOpenScroller?: () => void
}) {
  const [first, second, third] = articles
  if (!first) return null
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-bold">À la une</h2>
        {onOpenScroller && (
          <button
            type="button"
            onClick={onOpenScroller}
            className="flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-m-ink hover:opacity-70"
          >
            <Clapperboard className="size-4" /> Mode défilement
          </button>
        )}
      </div>
      <div className="relative">
        {third && (
          <div aria-hidden className="mx-9 flex h-[56px] items-start gap-2 rounded-t-[22px] bg-m-surface/55 px-3.5 pt-2.5 text-[13px] text-m-muted">
            <SourceAvatar name={third.feedName} logo={third.feedLogo} className="size-7 text-[9px] opacity-50" />
            <span className="truncate pt-1">{third.feedName}</span>
          </div>
        )}
        {second && (
          <div
            aria-hidden
            className={cn(
              "mx-[18px] flex h-[56px] items-start gap-2 rounded-t-[22px] bg-m-surface/80 px-3.5 pt-2.5 text-[13px] text-m-soft",
              third && "-mt-7"
            )}
          >
            <SourceAvatar name={second.feedName} logo={second.feedLogo} className="size-7 text-[9px] opacity-70" />
            <span className="truncate pt-1">{second.feedName}</span>
          </div>
        )}
        <div className={cn("relative", second && "-mt-6")}>
          <ArticleCard article={first} handlers={handlers} className="shadow-[0_12px_30px_rgba(40,70,50,0.12)]" />
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Fil (une colonne centrée) + défilement infini                       */
/* ------------------------------------------------------------------ */

const COLUMN = "mx-auto flex w-full max-w-[600px] flex-col gap-4"

/** Déclenche `onReveal` quand le bas de la liste approche du viewport. */
function RevealSentinel({ onReveal, active }: { onReveal: () => void; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cb = useRef(onReveal)
  useEffect(() => {
    cb.current = onReveal
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !active) return
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && cb.current(), {
      rootMargin: "0px 0px 900px 0px",
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [active])
  return <div ref={ref} aria-hidden className="h-px w-full" />
}

export function ArticleGrid({
  articles,
  handlers,
  loading,
  hasMore,
  onReveal,
  groupByDate = false,
  step = 12,
  empty,
  toolbar,
  deck = false,
  onOpenScroller,
}: {
  articles: DisplayArticle[]
  handlers: ArticleHandlers
  loading: boolean
  hasMore: boolean
  onReveal: () => void
  groupByDate?: boolean
  step?: number
  empty: React.ReactNode
  /** Filtres affichés au-dessus du fil (pastilles de catégories). */
  toolbar?: React.ReactNode
  /** Affiche la première carte en pile « À la une ». */
  deck?: boolean
  onOpenScroller?: () => void
}) {
  const delay = (i: number) => (i % step) * 40

  let body: React.ReactNode
  if (loading && articles.length === 0) {
    body = Array.from({ length: 3 }, (_, i) => (
      <div key={i} className="flex flex-col gap-3 rounded-[24px] bg-m-surface p-4">
        <div className="flex items-center gap-2.5">
          <MSkeleton className="size-10 rounded-full" />
          <MSkeleton className="h-4 w-1/3" />
        </div>
        <MSkeleton className="h-5 w-11/12" />
        <MSkeleton className="aspect-[16/10] w-full rounded-[16px]" />
      </div>
    ))
  } else if (articles.length === 0) {
    body = empty
  } else if (groupByDate) {
    body = groupByDateSection(articles).map((group, gi, all) => {
      const offset = all.slice(0, gi).reduce((n, g) => n + g.items.length, 0)
      return (
        <section key={group.label} className="flex flex-col gap-4">
          <h2 className="pt-2 text-[18px] font-bold first-letter:uppercase">{group.label}</h2>
          {group.items.map((a, i) => (
            <ArticleCard key={a.id_article} article={a} handlers={handlers} revealDelay={delay(offset + i)} />
          ))}
        </section>
      )
    })
  } else if (deck) {
    body = (
      <>
        <Deck articles={articles.slice(0, 3)} handlers={handlers} onOpenScroller={onOpenScroller} />
        {articles.length > 1 && <h2 className="pt-4 text-[18px] font-bold">Tous les articles</h2>}
        {articles.slice(1).map((a, i) => (
          <ArticleCard key={a.id_article} article={a} handlers={handlers} revealDelay={delay(i)} />
        ))}
      </>
    )
  } else {
    body = articles.map((a, i) => <ArticleCard key={a.id_article} article={a} handlers={handlers} revealDelay={delay(i)} />)
  }

  return (
    <div className={COLUMN}>
      {toolbar}
      {body}
      {articles.length > 0 && (
        <>
          <RevealSentinel onReveal={onReveal} active={hasMore} />
          <p className="flex items-center justify-center gap-2 pb-4 text-[12px] text-m-soft">
            {hasMore ? (
              "Chargement de la suite…"
            ) : (
              <>
                <Rss className="size-3.5" />
                Tu es à jour · {articles.length} article{articles.length > 1 ? "s" : ""}
              </>
            )}
          </p>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pastilles de filtre (catégories)                                    */
/* ------------------------------------------------------------------ */

export function FilterChips<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T
  onChange: (v: T) => void
  items: { value: T; label: string }[]
}) {
  return (
    <div role="tablist" aria-label="Filtrer" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "h-[38px] shrink-0 cursor-pointer rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/30",
              active ? "bg-m-ink text-white" : "bg-m-surface text-m-strong shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:text-m-ink"
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
