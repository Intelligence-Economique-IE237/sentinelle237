/**
 * Articles V3 : carte « à la une » (photo pleine), ligne de liste, pastille de source.
 * Les réactions (J'aime, Pertinent, Pas intéressé) restent accessibles depuis le menu « … »
 * de chaque ligne : elles nourrissent le fil « Pour toi ».
 */
import { useEffect, useRef, useState } from "react"
import type React from "react"
import { Ban, Bookmark, Check, Heart, Landmark, Lightbulb, MoreHorizontal, Share2 } from "lucide-react"
import { MMenu, MMenuContent, MMenuItem, MMenuSeparator, MMenuTrigger } from "@/components/mira/menu"
import type { ArticleHandlers } from "@/components/app/articles"
import { RecoBadge } from "@/components/app/articles"
import { timeAgo, type DisplayArticle } from "@/components/app/articleUtils"
import { cn } from "@/lib/utils"
import { initiales, teinte } from "./teintes"

/** Logo d'une source, ou ses initiales sur une des trois teintes. */
export function PastilleSource({ nom, logo, className }: { nom: string; logo?: string | null; className?: string }) {
  const [casse, setCasse] = useState(false)
  if (logo && !casse) {
    return (
      <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-ligne", className)}>
        <img src={logo} alt="" className="size-[86%] object-contain" referrerPolicy="no-referrer" onError={() => setCasse(true)} />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold", teinte(nom), className)}
    >
      {initiales(nom)}
    </span>
  )
}

/** Image d'article : se replie sur un aplat si l'image manque ou ne se charge pas. */
export function ImageArticle({ src, className, teinteNom }: { src: string | null; className?: string; teinteNom: string }) {
  const [casse, setCasse] = useState(false)
  if (!src || casse) return <span aria-hidden className={cn(teinte(teinteNom), "opacity-60", className)} />
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setCasse(true)}
      className={cn("object-cover", className)}
    />
  )
}

/** « Officiel · COBAC », et « PDF » quand le lien est le document original. */
export function BadgeOfficiel({ article, surImage }: { article: DisplayArticle; surImage?: boolean }) {
  if (!article.officiel && !article.document) return null
  return (
    <span className="flex shrink-0 items-center gap-1">
      {article.officiel && (
        <span
          className={cn(
            "inline-flex h-5 items-center gap-1 rounded-full px-2 ty-cap font-semibold",
            surImage ? "bg-white text-[#4b4ba4]" : "bg-pri12 text-pri"
          )}
        >
          <Landmark className="size-3" strokeWidth={2.2} aria-hidden />
          Officiel{article.organisme ? ` · ${article.organisme}` : ""}
        </span>
      )}
      {article.document && (
        <span className={cn("inline-flex h-5 items-center rounded-full px-2 ty-cap font-semibold", surImage ? "bg-white/90 text-encre" : "bg-groupe text-encre2")}>
          PDF
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Carte « à la une » : photo pleine, titre en blanc                   */
/* ------------------------------------------------------------------ */

export function CarteUne({
  article,
  handlers,
  etiquette,
  large,
}: {
  article: DisplayArticle
  handlers: ArticleHandlers
  etiquette?: string
  /** Carte de la grille « à la une » sur ordinateur (pleine largeur de sa colonne). */
  large?: boolean
}) {
  return (
    <article
      className={cn(
        "relative shrink-0 snap-start overflow-hidden rounded-[24px] bg-[#34343f]",
        large ? "h-[320px] w-full" : "h-[340px] w-[min(310px,82vw)] md:w-[360px]"
      )}
    >
      <button
        type="button"
        onClick={() => handlers.onOpen(article)}
        className="absolute inset-0 cursor-pointer text-left"
        aria-label={`Lire : ${article.title}`}
      >
        <ImageArticle src={article.imageUrl} teinteNom={article.feedName} className="absolute inset-0 size-full" />
        {/* Voile uni pour la lisibilité du titre (pas de dégradé) */}
        <span aria-hidden className="absolute inset-0 bg-[#101016]/45" />
      </button>
      {(etiquette || article.reco) && (
        <span className="pointer-events-none absolute top-4 left-4 flex h-7 items-center rounded-full bg-white px-3 ty-cap font-semibold text-[#4b4ba4]">
          {etiquette ?? (article.reco?.decouverte ? "Découverte" : "Pour toi")}
        </span>
      )}
      <button
        type="button"
        onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
        aria-pressed={article.savedForLater}
        aria-label={article.savedForLater ? "Retirer de « À lire plus tard »" : "Lire plus tard"}
        className="absolute top-2.5 right-3 flex size-11 cursor-pointer items-center justify-center rounded-full bg-[#4b4ba4] text-white"
      >
        <Bookmark className="size-[18px]" strokeWidth={2} fill={article.savedForLater ? "currentColor" : "none"} />
      </button>
      <div className="pointer-events-none absolute inset-x-5 bottom-5 text-white">
        <h3 className="line-clamp-3 ty-t2">{article.title}</h3>
        <div className="mt-3 flex items-center gap-2 ty-foot">
          <PastilleSource nom={article.feedName} logo={article.feedLogo} />
          <span className="truncate font-medium">{article.feedName}</span>
          <BadgeOfficiel article={article} surImage />
          <span className="ml-auto shrink-0 opacity-85">{timeAgo(article.publishedAt)}</span>
        </div>
      </div>
    </article>
  )
}

/** Rangée horizontale de cartes à la une, avec accroche au défilement. */
export function RangeeUne({ children, label, className, tour }: { children: React.ReactNode; label: string; className?: string; tour?: string }) {
  return (
    <section aria-label={label} data-tour={tour} className={cn("-mx-5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0", className)}>
      <div className="flex snap-x snap-mandatory scroll-px-5 gap-3">{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Ligne d'article (liste)                                             */
/* ------------------------------------------------------------------ */

export function LigneArticle({ article, handlers }: { article: DisplayArticle; handlers: ArticleHandlers }) {
  const react = (v: "aime" | "pertinent" | "pas_interesse") => handlers.onReact(article, article.reaction === v ? null : v, "fil")
  return (
    <article className={cn("relative flex gap-3 border-b border-ligne py-4 lg:flex-row-reverse lg:gap-5 lg:py-5", article.read && "opacity-75")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 ty-foot text-encre2">
          <PastilleSource nom={article.feedName} logo={article.feedLogo} className="size-5 text-[9px]" />
          <span className="truncate font-medium text-encre">{article.feedName}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{timeAgo(article.publishedAt)}</span>
          {!article.read && <span className="size-2 shrink-0 rounded-full bg-pri" aria-label="Non lu" role="img" />}
          <BadgeOfficiel article={article} />
        </div>
        <h3 className="mt-1.5 line-clamp-3 ty-hl lg:ty-t3">
          <button type="button" onClick={() => handlers.onOpen(article)} className="cursor-pointer text-left after:absolute after:inset-0">
            {article.title}
          </button>
        </h3>
        {article.scanne ? (
          <p className="mt-1.5 ty-sub text-encre2">Document scanné : son texte n’est pas lu. Ouvre le texte original.</p>
        ) : (
          article.excerpt && <p className="mt-1.5 hidden line-clamp-2 ty-sub text-encre2 lg:block">{article.excerpt}</p>
        )}
        <div className="relative z-10 mt-2 flex items-center gap-1">
          {article.reco && <RecoBadge reco={article.reco} />}
          {article.reaction === "aime" && <Heart className="size-4 text-pri" fill="currentColor" aria-label="Tu aimes" />}
          {article.reaction === "pertinent" && <Lightbulb className="size-4 text-pri" aria-label="Marqué pertinent" />}
          <div className="flex-1" />
          <button
            type="button"
            onClick={(e) => handlers.onToggleSaved(article.id_article, e)}
            aria-pressed={article.savedForLater}
            aria-label={article.savedForLater ? "Retirer de « À lire plus tard »" : "Lire plus tard"}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-champ hover:text-encre"
          >
            <Bookmark className={cn("size-[18px]", article.savedForLater && "text-pri")} fill={article.savedForLater ? "currentColor" : "none"} />
          </button>
          <MMenu>
            <MMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Plus d’actions"
                  className="flex size-11 cursor-pointer items-center justify-center rounded-full text-encre2 hover:bg-champ hover:text-encre"
                >
                  <MoreHorizontal className="size-5" />
                </button>
              }
            />
            <MMenuContent align="end">
              <MMenuItem onClick={() => react("aime")}>
                <Heart /> {article.reaction === "aime" ? "Je n’aime plus" : "J’aime"}
              </MMenuItem>
              <MMenuItem onClick={() => react("pertinent")}>
                <Lightbulb /> {article.reaction === "pertinent" ? "Plus pertinent" : "Pertinent"}
              </MMenuItem>
              <MMenuItem onClick={() => react("pas_interesse")}>
                <Ban /> {article.reaction === "pas_interesse" ? "Ça m’intéresse finalement" : "Pas intéressé"}
              </MMenuItem>
              <MMenuSeparator />
              <MMenuItem onClick={() => handlers.onShare(article, "fil")}>
                <Share2 /> Partager
              </MMenuItem>
              <MMenuItem onClick={() => handlers.onToggleRead(article.id_article, article.read)}>
                <Check /> {article.read ? "Marquer comme non lu" : "Marquer comme lu"}
              </MMenuItem>
            </MMenuContent>
          </MMenu>
        </div>
      </div>
      {article.imageUrl && (
        <ImageArticle
          src={article.imageUrl}
          teinteNom={article.feedName}
          className="size-[88px] shrink-0 rounded-[12px] bg-champ lg:h-[132px] lg:w-[200px] lg:rounded-[16px]"
        />
      )}
    </article>
  )
}

/** Déclenche `onReveal` quand la fin de liste approche (défilement infini). */
export function FinDeListe({ onReveal, actif }: { onReveal: () => void; actif: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cb = useRef(onReveal)
  useEffect(() => {
    cb.current = onReveal
  }, [onReveal])
  useEffect(() => {
    if (!actif || !ref.current) return
    const obs = new IntersectionObserver((e) => e[0]?.isIntersecting && cb.current(), { rootMargin: "600px 0px" })
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [actif])
  return <div ref={ref} aria-hidden className="h-px" />
}

/** Squelettes de chargement d'une liste d'articles. */
export function SqueletteListe({ n = 4 }: { n?: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex gap-3 border-b border-ligne py-4">
          <div className="flex-1">
            <div className="h-3 w-32 animate-pulse rounded bg-groupe" />
            <div className="mt-3 h-4 w-full animate-pulse rounded bg-groupe" />
            <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-groupe" />
          </div>
          <div className="size-[88px] animate-pulse rounded-[12px] bg-groupe" />
        </div>
      ))}
    </div>
  )
}

/** Liste d'articles V3 (vues d'une source, À lire plus tard, Annotées). */
export function ListeArticlesV3({
  articles,
  handlers,
  loading,
  hasMore,
  onReveal,
  empty,
}: {
  articles: DisplayArticle[]
  handlers: ArticleHandlers
  loading?: boolean
  hasMore?: boolean
  onReveal?: () => void
  empty?: React.ReactNode
  groupByDate?: boolean
  step?: number
}) {
  if (loading && articles.length === 0) return <SqueletteListe />
  if (articles.length === 0) return <div className="py-6">{empty}</div>
  return (
    <div>
      {articles.map((a) => (
        <div key={a.id_article}>
          <LigneArticle article={a} handlers={handlers} />
          {a.annotation && (
            <p className="-mt-2 mb-3 border-l-2 border-pri pl-3 ty-sub text-encre2 italic">{a.annotation}</p>
          )}
        </div>
      ))}
      {hasMore && onReveal && <FinDeListe onReveal={onReveal} actif={!loading} />}
      {loading && <SqueletteListe n={2} />}
    </div>
  )
}
