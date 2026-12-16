import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Bell, Compass, Plus, Search } from "lucide-react"
import type { ArticleHandlers } from "@/components/app/articles"
import type { DisplayArticle } from "@/components/app/articleUtils"
import { AddFluxDialog } from "@/components/app/AddFluxDialog"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { useServerInfinite } from "@/hooks/useInfiniteReveal"
import { getAllFluxSuggestions, getCategoriesFlux, subscribeToFlux } from "@/lib/api/feeds"
import { CATEGORIES_ARTICLE, getSujets, getTendancesPage, type TendanceArticle } from "@/lib/api/reco"
import type { CategorieFlux, Flux, FluxSuggestion, User } from "@/lib/api/types"
import { codePays, porteeFlux, regionDeVille, type Zone } from "@/lib/zones"
import { cn } from "@/lib/utils"
import { CarteUne, FinDeListe, LigneArticle, PastilleSource, RangeeUne, SqueletteListe } from "./articles"
import { Bouton, BoutonRond, Spinner } from "./ui"
import { BandeauAnnonce } from "./BandeauAnnonce"
import { timeAgo } from "@/components/app/articleUtils"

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
  const navigate = useNavigate()
  const [q, setQ] = useState("")
  const { data: sujets } = useCachedFetch("sujets", getSujets, 10 * 60 * 1000)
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
  // Sur ordinateur, seules les deux premières cartes sont « à la une » : les suivantes restent dans la liste
  const [large, setLarge] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches)
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)")
    const f = () => setLarge(m.matches)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [])
  const idsUne = new Set((large ? une.slice(0, 2) : une).map((a) => a.id_article))
  const reste = liste.items.filter((a) => !idsUne.has(a.id_article))
  const uneZone = onglet === "pour-toi" ? articlesZone.slice(0, 2) : []

  const vide =
    feeds.length === 0
      ? "Tu ne suis encore aucune source. Ajoute-en une avec le bouton +, ou découvre la presse de ta zone."
      : onglet === "zone"
        ? "Aucune de tes sources ne couvre encore ta zone. Découvre la presse de ta ville et de ta région."
        : "Aucun article pour l’instant. Reviens un peu plus tard."

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="flex min-w-0 flex-col">
      {/* En-tête (ordinateur) : recherche, alertes, sujets en hashtags */}
      <div className="hidden lg:block">
        <div className="flex items-center gap-3">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              if (q.trim()) navigate(`/recherche?q=${encodeURIComponent(q.trim())}`)
            }}
            className="flex h-11 flex-1 items-center gap-2 rounded-[12px] bg-groupe px-3"
          >
            <Search className="size-[18px] shrink-0 text-encre2" aria-hidden />
            <label htmlFor="accueil-q" className="sr-only">
              Rechercher
            </label>
            <input
              id="accueil-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher un sujet, une source, une zone"
              className="min-w-0 flex-1 bg-transparent ty-call text-encre outline-none placeholder:text-encre3"
            />
          </form>
          <BoutonRond aria-label="Ajouter une source" data-tour="add-flux-bureau" onClick={() => setAjout(true)}>
            <Plus className="size-5" strokeWidth={2} />
          </BoutonRond>
          <BoutonRond aria-label="Alertes" onClick={onAlertes}>
            <Bell className="size-5" strokeWidth={1.8} />
          </BoutonRond>
        </div>
        {(sujets ?? []).length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(sujets ?? []).slice(0, 6).map((s) => (
              <Link
                key={s.categorie}
                to={`/explorer?categorie=${s.categorie}`}
                className="flex h-9 items-center rounded-full border border-ligne px-3.5 ty-sub text-encre hover:bg-groupe"
              >
                <span className="mr-1 text-pri">#</span>
                {CATEGORIES_ARTICLE[s.categorie]}
              </Link>
            ))}
          </div>
        )}
      </div>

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

      {/* Annonce de l'équipe : sous l'en-tête, avant le fil */}
      <BandeauAnnonce className="mt-4 lg:mt-6" />

      {/* Sources suivies (mobile) */}
      <div className="-mx-5 mt-4 overflow-x-auto px-5 [scrollbar-width:none] lg:hidden">
        <ul className="flex gap-3" aria-label="Tes sources" data-tour="sources-suivies">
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
      <div role="tablist" aria-label="Fils d’articles" data-tour="onglets-fil" className="-mx-5 mt-4 flex gap-6 overflow-x-auto border-b border-ligne px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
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
              <div className="hidden gap-4 lg:grid lg:grid-cols-2" data-tour="une-bureau">
                {une.slice(0, 2).map((a, i) => (
                  <CarteUne
                    key={a.id_article}
                    article={a}
                    handlers={handlers}
                    large
                    etiquette={onglet === "tendances" ? `Tendance n°${i + 1}` : onglet === "zone" ? "Ma zone" : undefined}
                  />
                ))}
              </div>
            )}
            {une.length > 0 && (
              <RangeeUne label="À la une" className="lg:hidden" tour="carte-une">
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

    </div>

      {/* Colonne de droite (ordinateur) */}
      <ColonneDroite
        user={user}
        pourToi={pourToi.items}
        handlers={handlers}
        followed={feeds}
        sujets={sujets ?? []}
        onFeedsChanged={onFeedsChanged}
      />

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

/* ------------------------------------------------------------------ */
/* Colonne de droite (ordinateur) : sélection, catégories, sources     */
/* ------------------------------------------------------------------ */

function ColonneDroite({
  user,
  pourToi,
  handlers,
  followed,
  sujets,
  onFeedsChanged,
}: {
  user: User | null
  pourToi: DisplayArticle[]
  handlers: ArticleHandlers
  followed: Flux[]
  sujets: { categorie: keyof typeof CATEGORIES_ARTICLE; total: number }[]
  onFeedsChanged: () => Promise<unknown> | void
}) {
  const { data: catalogue, refresh } = useCachedFetch<FluxSuggestion[]>("catalogue", () => getAllFluxSuggestions(), 10 * 60 * 1000)
  const [enCours, setEnCours] = useState<string | null>(null)
  const suivis = useMemo(() => new Set(followed.map((f) => f.id_flux)), [followed])
  const zone: Zone = useMemo(() => {
    const cp = codePays(user?.pays)
    return { pays: user?.pays ?? "", codePays: cp, region: user?.region || regionDeVille(cp, user?.ville), ville: user?.ville ?? "" }
  }, [user?.pays, user?.region, user?.ville])
  // Sources recommandées : celles de la zone d'abord, non suivies
  const recos = useMemo(() => {
    const rang = { ville: 0, region: 1, pays: 2 } as const
    return (catalogue ?? [])
      .filter((f) => !f.isSubscribed && !suivis.has(f.id_flux))
      .map((f) => ({ f, r: (() => { const p = porteeFlux(f, zone); return p ? rang[p] : 3 })() }))
      .sort((a, b) => a.r - b.r || a.f.nom.localeCompare(b.f.nom, "fr"))
      .slice(0, 4)
      .map((x) => x.f)
  }, [catalogue, suivis, zone])
  const selection = pourToi.slice(0, 3)

  async function suivre(f: FluxSuggestion) {
    setEnCours(f.id_flux)
    try {
      await subscribeToFlux(f.id_flux)
      await Promise.all([refresh(), onFeedsChanged()])
    } finally {
      setEnCours(null)
    }
  }

  return (
    <aside className="hidden self-start border-l border-ligne pl-8 lg:sticky lg:top-8 lg:block" aria-label="Suggestions" data-tour="colonne-droite">
      {selection.length > 0 && (
        <section aria-labelledby="titre-selection">
          <h2 id="titre-selection" className="ty-t3">
            Sélection pour toi
          </h2>
          <ul className="mt-3">
            {selection.map((a) => (
              <li key={a.id_article} className="border-b border-ligne py-3">
                <p className="truncate ty-cap font-normal text-encre2">
                  {a.feedName}
                  {a.reco?.raison?.texte ? <span className="text-encre3"> · {a.reco.raison.texte}</span> : null}
                </p>
                <button type="button" onClick={() => handlers.onOpen(a)} className="mt-1 line-clamp-3 cursor-pointer text-left ty-hl hover:text-pri">
                  {a.title}
                </button>
                <p className="mt-1 ty-cap font-normal text-encre3">{timeAgo(a.publishedAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sujets.length > 0 && (
        <section aria-labelledby="titre-categories" className="mt-8">
          <h2 id="titre-categories" className="ty-t3">
            Catégories
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {sujets.map((s) => (
              <Link
                key={s.categorie}
                to={`/explorer?categorie=${s.categorie}`}
                className="flex h-9 items-center rounded-full bg-groupe px-3.5 ty-sub text-encre hover:bg-pri12"
              >
                {CATEGORIES_ARTICLE[s.categorie]}
              </Link>
            ))}
          </div>
        </section>
      )}

      {recos.length > 0 && (
        <section aria-labelledby="titre-recos" className="mt-8">
          <h2 id="titre-recos" className="ty-t3">
            Sources recommandées
          </h2>
          <ul className="mt-2">
            {recos.map((f) => (
              <li key={f.id_flux} className="flex min-h-14 items-center gap-3 border-b border-ligne py-2">
                <PastilleSource nom={f.nom} logo={f.logo} className="size-9 text-[12px]" />
                <span className="min-w-0 flex-1 truncate ty-sub font-medium">{f.nom}</span>
                <button
                  type="button"
                  onClick={() => void suivre(f)}
                  disabled={enCours === f.id_flux}
                  aria-label={`Suivre ${f.nom}`}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-full bg-pri px-3 ty-foot font-semibold text-surpri disabled:opacity-60"
                >
                  {enCours === f.id_flux ? <Spinner className="size-3" /> : "Suivre +"}
                </button>
              </li>
            ))}
          </ul>
          <Link to="/explorer?vue=zones" className="mt-2 inline-flex min-h-11 items-center ty-sub font-medium text-pri">
            Toutes les sources de ta zone
          </Link>
        </section>
      )}
    </aside>
  )
}
