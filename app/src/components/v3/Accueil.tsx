import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Bell, Compass, Plus } from "lucide-react"
import type { ArticleHandlers } from "@/components/app/articles"
import type { DisplayArticle } from "@/components/app/articleUtils"
import { AddFluxDialog } from "@/components/app/AddFluxDialog"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { useServerInfinite } from "@/hooks/useInfiniteReveal"
import { getCategoriesFlux } from "@/lib/api/feeds"
import { getTendancesPage, type TendanceArticle } from "@/lib/api/reco"
import type { CategorieFlux, Flux, User } from "@/lib/api/types"
import { codePays, porteeFlux, regionDeVille, type Zone } from "@/lib/zones"
import { cn } from "@/lib/utils"
import { CarteUne, FinDeListe, LigneArticle, PastilleSource, RangeeUne, SqueletteListe } from "./articles"
import { Bouton, BoutonRond } from "./ui"

export type Onglet = "pour-toi" | "zone" | "suivis" | "tendances"
const ONGLETS: { id: Onglet; label: string }[] = [
  { id: "pour-toi", label: "Pour toi" },
  { id: "zone", label: "Ma zone" },
  { id: "suivis", label: "Suivis" },
  { id: "tendances", label: "Tendances" },
]

type Liste = { items: DisplayArticle[]; loading: boolean; hasMore: boolean; loadMore: () => void }

/**
 * Accueil V3 (maquette « Accueil ») : en-tête, sources suivies en pastilles, onglets
 * Pour toi / Ma zone / Suivis / Tendances, cartes à la une puis liste.
 */
export function AccueilV3({
  user,
  feeds,
  handlers,
  enrich,
  pourToi,
  suivis,
  onOpenScroller,
  onSelectFeed,
  onAlertes,
  onFeedsChanged,
  nbAlertes,
}: {
  user: User | null
  feeds: Flux[]
  handlers: ArticleHandlers
  enrich: (a: DisplayArticle) => DisplayArticle
  pourToi: Liste
  suivis: Liste
  onOpenScroller: () => void
  onSelectFeed: (feed: Flux) => void
  onAlertes: () => void
  onFeedsChanged: () => Promise<unknown> | void
  nbAlertes: number
}) {
  const [onglet, setOnglet] = useState<Onglet>("pour-toi")
  const [ajout, setAjout] = useState(false)
  const { data: categories } = useCachedFetch<CategorieFlux[]>("categories-flux", getCategoriesFlux, 30 * 60 * 1000)
  const categoriesById = useMemo(() => Object.fromEntries((categories ?? []).map((c) => [c.id_categorie, c])), [categories])

  // --- Ma zone : flux suivis qui couvrent la ville, la région ou le pays de l'utilisateur ---
  const zone: Zone = useMemo(() => {
    const cp = codePays(user?.pays)
    return { pays: user?.pays ?? "", codePays: cp, region: user?.region || regionDeVille(cp, user?.ville), ville: user?.ville ?? "" }
  }, [user?.pays, user?.region, user?.ville])
  const rangZone = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of feeds) {
      const p = porteeFlux(f, zone)
      if (p) m.set(f.id_flux, p === "ville" ? 0 : p === "region" ? 1 : 2)
    }
    return m
  }, [feeds, zone])
  const articlesZone = useMemo(
    () =>
      suivis.items
        .filter((a) => rangZone.has(a.feedId))
        .sort((a, b) => (rangZone.get(a.feedId)! - rangZone.get(b.feedId)!) || b.publishedAt.localeCompare(a.publishedAt)),
    [suivis.items, rangZone]
  )
  const [zoneVisible, setZoneVisible] = useState(20)

  // --- Tendances (chargées à la demande) ---
  const tendances = useServerInfinite<DisplayArticle>(
    "tendances",
    async (page) => {
      const res = await getTendancesPage({ page, limit: 12 })
      return { ...res, data: res.data.map(versDisplay) }
    },
    onglet === "tendances"
  )

  const liste: Liste =
    onglet === "pour-toi"
      ? pourToi
      : onglet === "suivis"
        ? suivis
        : onglet === "tendances"
          ? { items: tendances.items.map(enrich), loading: tendances.initialLoading, hasMore: tendances.hasMore, loadMore: tendances.loadMore }
          : {
              items: articlesZone.slice(0, zoneVisible),
              loading: suivis.loading,
              hasMore: zoneVisible < articlesZone.length,
              loadMore: () => setZoneVisible((n) => n + 20),
            }

  // Cartes à la une : les premiers articles illustrés, le reste en liste
  const une = liste.items.filter((a) => a.imageUrl).slice(0, 5)
  const idsUne = new Set(une.map((a) => a.id_article))
  const reste = liste.items.filter((a) => !idsUne.has(a.id_article))
  const uneZone = onglet === "pour-toi" ? articlesZone.slice(0, 2) : []

  const vide =
    feeds.length === 0
      ? "Tu ne suis encore aucune source. Ajoute-en une avec le bouton +, ou découvre la presse de ta zone."
      : onglet === "zone"
        ? "Aucune de tes sources ne couvre encore ta zone. Découvre la presse de ta ville et de ta région."
        : "Aucun article pour l’instant. Reviens un peu plus tard."

  return (
    <div className="flex flex-col">
      {/* En-tête (mobile) */}
      <div className="flex h-11 items-center gap-3 lg:hidden">
        <span className="flex size-8 items-center justify-center rounded-[9px] bg-white ring-1 ring-ligne">
          <img src="/icons/logo-mark.png" alt="" className="h-5" />
        </span>
        <p className="flex-1 ty-hl text-[19px]">
          Sentinelle<span className="font-light">237</span>
        </p>
        <BoutonRond aria-label="Ajouter une source" data-tour="add-flux" onClick={() => setAjout(true)}>
          <Plus className="size-5" strokeWidth={2} />
        </BoutonRond>
        <BoutonRond aria-label={nbAlertes ? `Alertes, ${nbAlertes} actives` : "Alertes"} onClick={onAlertes} className="relative">
          <Bell className="size-5" strokeWidth={1.8} />
        </BoutonRond>
      </div>

      {/* Sources suivies */}
      <div className="-mx-5 mt-4 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:mt-0 lg:px-0">
        <ul className="flex gap-3" aria-label="Tes sources">
          <li>
            <Link to="/explorer?vue=zones" className="flex w-16 flex-col items-center gap-1.5">
              <span className="flex size-16 items-center justify-center rounded-full bg-pri text-surpri">
                <Compass className="size-6" strokeWidth={2} aria-hidden />
              </span>
              <span className="ty-cap text-encre">Découvrir</span>
            </Link>
          </li>
          {feeds.slice(0, 20).map((f) => (
            <li key={f.id_flux}>
              <button type="button" onClick={() => onSelectFeed(f)} className="flex w-16 cursor-pointer flex-col items-center gap-1.5">
                <span className="flex size-16 items-center justify-center rounded-full border-[3px] border-fond ring-2 ring-pri">
                  <PastilleSource nom={f.nom} logo={f.logo} className="size-full text-[15px]" />
                </span>
                <span className="w-full truncate text-center ty-cap font-normal text-encre2">{f.nom}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Onglets */}
      <div role="tablist" aria-label="Fils d’articles" className="-mx-5 mt-4 flex gap-6 overflow-x-auto border-b border-ligne px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={onglet === o.id}
            data-tour={`onglet-${o.id}`}
            onClick={() => setOnglet(o.id)}
            className={cn(
              "min-h-11 shrink-0 cursor-pointer pb-2.5 ty-body whitespace-nowrap",
              onglet === o.id ? "font-semibold text-pri shadow-[inset_0_-2px_0_var(--color-pri)]" : "text-encre2"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-5">
        {liste.loading && liste.items.length === 0 ? (
          <>
            <div className="flex gap-3 overflow-hidden" aria-hidden>
              <div className="h-[340px] w-[310px] shrink-0 animate-pulse rounded-[24px] bg-groupe" />
              <div className="h-[340px] w-[310px] shrink-0 animate-pulse rounded-[24px] bg-groupe" />
            </div>
            <SqueletteListe n={3} />
          </>
        ) : liste.items.length === 0 ? (
          <div className="py-10">
            <p className="max-w-[340px] ty-sub text-encre2">{vide}</p>
            <div className="mt-5 flex max-w-[340px] flex-col gap-3">
              <Bouton onClick={() => setAjout(true)}>Ajouter une source</Bouton>
              <Link to="/explorer?vue=zones" className="inline-flex min-h-11 items-center justify-center ty-hl text-pri">
                Découvrir la presse de ma zone
              </Link>
            </div>
          </div>
        ) : (
          <>
            {une.length > 0 && (
              <RangeeUne label="À la une">
                {une.map((a) => (
                  <CarteUne
                    key={a.id_article}
                    article={a}
                    handlers={handlers}
                    etiquette={onglet === "tendances" ? "Tendance" : onglet === "zone" ? "Ma zone" : undefined}
                  />
                ))}
              </RangeeUne>
            )}

            {uneZone.length > 0 && (
              <section className="mt-6" aria-labelledby="une-zone">
                <div className="flex items-baseline">
                  <h2 id="une-zone" className="flex-1 ty-t3">
                    À la une dans ta zone
                  </h2>
                  <button type="button" onClick={() => setOnglet("zone")} className="min-h-11 cursor-pointer ty-sub font-medium text-pri">
                    Tout voir
                  </button>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-3">
                  {uneZone.map((a, i) => (
                    <button
                      key={a.id_article}
                      type="button"
                      onClick={() => handlers.onOpen(a)}
                      className={cn(
                        "flex min-h-24 cursor-pointer flex-col justify-between rounded-[16px] p-3 text-left text-encre",
                        i === 0 ? "bg-peche25" : "bg-sarc25"
                      )}
                    >
                      <span className="line-clamp-3 ty-sub font-semibold">{a.title}</span>
                      <span className="mt-2 truncate ty-cap font-normal text-encre2">{a.feedName}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {reste.length > 0 && (
              <section className="mt-6" aria-labelledby="tous-articles">
                <div className="flex items-baseline">
                  <h2 id="tous-articles" className="flex-1 ty-t3">
                    {onglet === "tendances" ? "Ce qui fait réagir" : "Tous les articles"}
                  </h2>
                  <button type="button" onClick={onOpenScroller} className="min-h-11 cursor-pointer ty-sub font-medium text-pri">
                    Mode défilement
                  </button>
                </div>
                <div>
                  {reste.map((a) => (
                    <LigneArticle key={a.id_article} article={a} handlers={handlers} />
                  ))}
                </div>
              </section>
            )}
            {liste.hasMore && (
              <>
                <FinDeListe onReveal={liste.loadMore} actif={!liste.loading} />
                {liste.loading && <SqueletteListe n={2} />}
              </>
            )}
          </>
        )}
      </div>

      <AddFluxDialog
        open={ajout}
        onOpenChange={setAjout}
        categories={categories ?? []}
        categoriesById={categoriesById}
        onAdded={onFeedsChanged}
      />
    </div>
  )
}

/** Article de tendance → forme d'affichage. */
function versDisplay(a: TendanceArticle): DisplayArticle {
  return {
    id_article: a.id_article,
    feedId: a.flux_id,
    feedName: a.flux?.nom ?? "",
    feedLogo: a.flux?.logo ?? null,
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
