import { useState } from "react"
import type React from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Cpu, Globe2, HeartPulse, Landmark, Leaf, Palette, Search, Shield, TrendingUp, Trophy, Users } from "lucide-react"
import type { ArticleHandlers } from "@/components/app/articles"
import type { DisplayArticle } from "@/components/app/articleUtils"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { useServerInfinite } from "@/hooks/useInfiniteReveal"
import { CATEGORIES_ARTICLE, getSujets, getTendancesPage, type CategorieArticle, type TendanceArticle } from "@/lib/api/reco"
import type { User } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { CarteUne, FinDeListe, LigneArticle, RangeeUne, SqueletteListe } from "./articles"
import { ListeSources } from "./ListeSources"
import { BarreNav } from "./ui"

const ICONES: Record<CategorieArticle, typeof TrendingUp> = {
  economie: TrendingUp,
  politique: Landmark,
  societe: Users,
  securite: Shield,
  sport: Trophy,
  sante: HeartPulse,
  technologie: Cpu,
  environnement: Leaf,
  culture: Palette,
  international: Globe2,
}

/** Emplacements des bulles (maquette, boîte de 390 × 300), de la plus grande à la plus petite. */
const BULLES = [
  { x: 108, y: 116, d: 184, cls: "bg-pri text-surpri", grand: true },
  { x: -14, y: 16, d: 144, cls: "bg-encre text-fond" },
  { x: 262, y: 22, d: 144, cls: "bg-peche text-[#15151c]" },
  { x: 144, y: 0, d: 108, cls: "bg-sarc text-[#15151c]" },
  { x: 298, y: 186, d: 100, cls: "bg-encre text-fond" },
  { x: 14, y: 182, d: 90, cls: "bg-pri25 text-encre" },
]
const CARTES = ["bg-peche", "bg-sarc", "bg-pri25", "bg-peche25", "bg-sarc25"]

function versDisplay(a: TendanceArticle): DisplayArticle {
  return {
    id_article: a.id_article,
    feedId: a.flux_id,
    feedName: a.flux?.nom ?? "",
    feedLogo: a.flux?.logo ?? null,
    officiel: a.flux?.officiel,
    organisme: a.flux?.organisme ?? null,
    document: a.document,
    scanne: a.scanne,
    title: a.titre,
    excerpt: a.description ?? "",
    imageUrl: a.image,
    url: a.lien,
    publishedAt: a.date_publication ?? "",
    read: a.lu,
    savedForLater: a.favori,
    annotation: a.note ?? null,
    reaction: a.reaction ?? null,
  }
}

/** Explorer (maquette V3) : recherche, sujets tendance en bulles, catégories, presse par zone. */
export function ExplorerV3({
  user,
  handlers,
  enrich,
}: {
  user: User | null
  handlers: ArticleHandlers
  enrich: (a: DisplayArticle) => DisplayArticle
}) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const vue = params.get("vue") === "zones" ? "zones" : "sujets"
  const categorie = (params.get("categorie") as CategorieArticle | null) ?? null
  const [q, setQ] = useState("")

  const { data: sujets, loading } = useCachedFetch("sujets", getSujets, 10 * 60 * 1000)

  const liste = useServerInfinite<DisplayArticle>(
    `categorie:${categorie}`,
    async (page) => {
      const res = await getTendancesPage({ page, limit: 12, categorie: categorie ?? undefined })
      return { ...res, data: res.data.map(versDisplay) }
    },
    Boolean(categorie)
  )

  const changer = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    setParams(p)
    window.scrollTo({ top: 0 })
  }

  function chercher(e: React.FormEvent) {
    e.preventDefault()
    const t = q.trim()
    if (t) navigate(`/recherche?q=${encodeURIComponent(t)}`)
  }

  /* ---------------- Articles d'une catégorie ---------------- */
  if (categorie && CATEGORIES_ARTICLE[categorie]) {
    const items = liste.items.map(enrich)
    const une = items.filter((a) => a.imageUrl).slice(0, 3)
    const ids = new Set(une.map((a) => a.id_article))
    return (
      <div>
        <BarreNav titre={CATEGORIES_ARTICLE[categorie]} onRetour={() => changer({ categorie: null })} />
        <h1 className="mt-4 ty-lt">{CATEGORIES_ARTICLE[categorie]}</h1>
        <p className="mt-1 ty-sub text-encre2">Les articles de tes sources et du catalogue, les plus suivis d’abord.</p>
        <div className="mt-5">
          {liste.initialLoading ? (
            <SqueletteListe />
          ) : items.length === 0 ? (
            <p className="py-10 ty-sub text-encre2">Aucun article dans cette catégorie ces deux dernières semaines.</p>
          ) : (
            <>
              {une.length > 0 && (
                <RangeeUne label="À la une">
                  {une.map((a) => (
                    <CarteUne key={a.id_article} article={a} handlers={handlers} etiquette={CATEGORIES_ARTICLE[categorie]} />
                  ))}
                </RangeeUne>
              )}
              <div className="mt-4">
                {items
                  .filter((a) => !ids.has(a.id_article))
                  .map((a) => (
                    <LigneArticle key={a.id_article} article={a} handlers={handlers} />
                  ))}
              </div>
              {liste.hasMore && <FinDeListe onReveal={liste.loadMore} actif={!liste.loading} />}
            </>
          )}
        </div>
      </div>
    )
  }

  const top = (sujets ?? []).slice(0, BULLES.length)

  return (
    <div>
      <h1 className="pt-1 ty-lt">Explorer</h1>
      <form role="search" onSubmit={chercher} className="mt-3 flex h-11 items-center gap-2 rounded-[12px] bg-groupe px-3">
        <Search className="size-[18px] shrink-0 text-encre2" strokeWidth={2} aria-hidden />
        <label htmlFor="explorer-q" className="sr-only">
          Rechercher
        </label>
        <input
          id="explorer-q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Sujet, entreprise ou mot-clé"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent ty-body text-encre outline-none placeholder:text-encre3"
        />
      </form>

      <div role="tablist" aria-label="Explorer par" className="mt-4 grid grid-cols-2 rounded-[10px] bg-groupe p-0.5">
        {(["sujets", "zones"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={vue === v}
            onClick={() => changer({ vue: v === "zones" ? "zones" : null })}
            className={cn(
              "h-8 cursor-pointer rounded-[8px] ty-sub text-encre",
              vue === v && "bg-fond font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
            )}
          >
            {v === "sujets" ? "Sujets" : "Zones"}
          </button>
        ))}
      </div>

      {vue === "zones" ? (
        <section className="mt-5" aria-labelledby="titre-zones">
          <h2 id="titre-zones" className="ty-t3">
            La presse de ta zone
          </h2>
          <p className="mt-1 ty-sub text-encre2">Suis les médias de ta ville, de ta région et de ton pays.</p>
          {user && <ListeSources user={user} className="mt-3" />}
        </section>
      ) : (
        <>
          <h2 className="mt-5 ty-t3">Sujets tendance</h2>
          <p className="mt-1 ty-foot text-encre2">Les catégories les plus couvertes cette semaine.</p>
          {loading && !sujets ? (
            <div aria-hidden className="mx-auto mt-2 h-[300px] w-full max-w-[390px] animate-pulse rounded-[24px] bg-groupe" />
          ) : top.length === 0 ? (
            <p className="py-8 ty-sub text-encre2">Pas encore assez d’articles classés cette semaine.</p>
          ) : (
            <div className="-mx-5 overflow-hidden lg:mx-0">
              <ul className="relative mx-auto mt-2 h-[300px] w-[390px]">
                {top.map((s, i) => {
                  const b = BULLES[i]
                  return (
                    <li key={s.categorie} style={{ left: b.x, top: b.y, width: b.d, height: b.d }} className="absolute">
                      <button
                        type="button"
                        onClick={() => changer({ categorie: s.categorie })}
                        className={cn(
                          "flex size-full cursor-pointer flex-col items-center justify-center rounded-full px-3 text-center transition-transform hover:scale-[1.03]",
                          b.cls
                        )}
                      >
                        <span className={b.grand ? "ty-t3" : b.d >= 120 ? "ty-hl" : "ty-sub font-semibold"}>
                          {CATEGORIES_ARTICLE[s.categorie]}
                        </span>
                        <span className="mt-0.5 ty-cap font-normal opacity-80">
                          {s.total} article{s.total > 1 ? "s" : ""}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {(sujets ?? []).length > 0 && (
            <>
              <h2 className="mt-4 ty-t3">Explorer par catégorie</h2>
              <div className="-mx-5 mt-3 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
                <ul className="flex snap-x snap-mandatory scroll-px-5 gap-3">
                  {(sujets ?? []).map((s, i) => {
                    const Icone = ICONES[s.categorie] ?? TrendingUp
                    return (
                      <li key={s.categorie} className="snap-start">
                        <button
                          type="button"
                          onClick={() => changer({ categorie: s.categorie })}
                          className={cn(
                            "relative h-[148px] w-[264px] shrink-0 cursor-pointer overflow-hidden rounded-[24px] text-left text-[#15151c]",
                            CARTES[i % CARTES.length],
                            i % CARTES.length >= 2 && "text-encre"
                          )}
                        >
                          <Icone aria-hidden className="absolute top-4 right-5 size-[92px]" strokeWidth={1.1} />
                          <span className="absolute bottom-4 left-5 ty-t1">{CATEGORIES_ARTICLE[s.categorie]}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
