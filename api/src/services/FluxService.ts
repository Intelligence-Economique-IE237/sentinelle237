import { enrichMissing, findSiteLogo, pickDescription, pickImage } from "../utils/articleMedia";
import { lireDocument } from "./DocumentOfficielService";
import { db } from "../config/db";
import { FluxType, type Prisma } from "@prisma/client";
import FluxRepository from "../repositories/FluxRepository";
import ArticleRepository from "../repositories/ArticleRepository";
import UserFluxRepository from "../repositories/UserFluxRepository";
import CategorieFluxRepository from "../repositories/CategorieFluxRepository";
import FluxEpingleRepository from "../repositories/FluxEpingleRepository";
import ArticleInteractionRepository from "../repositories/ArticleInteractionRepository";
import { FeedParserService, type ParsedFeed } from "./FeedParserService";
import { TelegramService } from "./TelegramService";
import { WebPageFeedService } from "./WebPageFeedService";
import { mlInferenceService } from "./MLInferenceService";
import { genererResumeExtractif } from "../utils/resume";
import { extractText, safeDate } from "../utils/sanitize";
import { HttpException } from "../utils/HttpExceptions";
import type {
  CreateFluxInput,
  ListArticlesQuery,
  ListFluxQuery,
  ListSuggestionsQuery,
  ListMyFluxQuery,
  UpdateFluxByAdminInput,
  CreateFluxAdminInput,
} from "../validations/FluxValidations";
import NotificationService from "./NotificationService";

const { FLUX_REFRESH_COOLDOWN_MINUTES } = process.env as { [key: string]: string };

const fluxRepository = new FluxRepository();
const articleRepository = new ArticleRepository();
const userFluxRepository = new UserFluxRepository();
const categorieFluxRepository = new CategorieFluxRepository();
const feedParserService = new FeedParserService();
const telegramService = new TelegramService();
const webPageFeedService = new WebPageFeedService();
const fluxEpingleRepository = new FluxEpingleRepository();
const articleInteractionRepository = new ArticleInteractionRepository();
const notificationService = new NotificationService();

type CrawlData = {
  /** Type réellement retenu (un site « RSS » sans flux devient un flux « web ») */
  type?: FluxType;
  lien_rss: string;
  nom?: string;
  url_site?: string | null;
  logo?: string | null;
  items: ParsedFeed["items"];
};

export default class FluxService {
  private readonly fluxRepository: FluxRepository;
  private readonly articleRepository: ArticleRepository;
  private readonly userFluxRepository: UserFluxRepository;
  private readonly categorieFluxRepository: CategorieFluxRepository;
  private readonly feedParserService: FeedParserService;
  private readonly telegramService: TelegramService;
  private readonly fluxEpingleRepository: FluxEpingleRepository;
  private readonly articleInteractionRepository: ArticleInteractionRepository;

  constructor() {
    this.fluxRepository = fluxRepository;
    this.articleRepository = articleRepository;
    this.userFluxRepository = userFluxRepository;
    this.categorieFluxRepository = categorieFluxRepository;
    this.feedParserService = feedParserService;
    this.telegramService = telegramService;
    this.fluxEpingleRepository = fluxEpingleRepository;
    this.articleInteractionRepository = articleInteractionRepository;
  }

  private normalizeUrl(input: string): string {
    return /^https?:\/\//i.test(input) ? input : `https://${input}`;
  }

  private mapTelegramPosts(posts: Awaited<ReturnType<TelegramService["fetchChannelPosts"]>>["posts"]) {
    return posts.map((p) => ({
      title: p.text ? p.text.slice(0, 80) : "Publication Telegram",
      link: p.link,
      contentSnippet: p.text,
      isoDate: p.date,
      enclosure: p.image ? { url: p.image } : undefined,
    }));
  }

  private async crawlByType(input: CreateFluxInput): Promise<CrawlData> {
    switch (input.type) {
      case FluxType.rss: {
        const url = this.normalizeUrl(input.identifiant);
        let feedUrl: string;
        try {
          feedUrl = await this.feedParserService.discoverFeedUrl(url);
        } catch (rssError) {
          // Pas de flux RSS (cas fréquent des sites gouvernementaux) : on suit la page elle-même
          try {
            return await this.crawlWebPage(url);
          } catch (webError) {
            console.warn(`[flux]: ni RSS ni articles lisibles pour ${url}:`, webError instanceof Error ? webError.message : webError);
            throw rssError instanceof HttpException && webError instanceof HttpException
              ? new HttpException(422, `Aucun flux RSS sur ce site, et la page n'a pas pu être lue : ${webError.message}`)
              : rssError;
          }
        }
        const parsed = await this.feedParserService.parseFeed(feedUrl);
        return {
          lien_rss: feedUrl,
          nom: parsed.title,
          url_site: parsed.link ?? null,
          logo: parsed.image?.url ?? null,
          items: parsed.items,
        };
      }

      case FluxType.web:
        return await this.crawlWebPage(this.normalizeUrl(input.identifiant));

      case FluxType.youtube: {
        const feedUrl = await this.feedParserService.resolveYoutubeFeedUrl(this.normalizeUrl(input.identifiant));
        const parsed = await this.feedParserService.parseFeed(feedUrl);
        return {
          lien_rss: feedUrl,
          nom: parsed.title,
          url_site: parsed.link ?? null,
          logo: parsed.image?.url ?? null,
          items: parsed.items,
        };
      }

      case FluxType.x: {
        const feedUrl = await this.feedParserService.resolveTwitterFeedUrl(input.identifiant);
        const parsed = await this.feedParserService.parseFeed(feedUrl);
        return {
          lien_rss: feedUrl,
          nom: parsed.title,
          url_site: parsed.link ?? null,
          logo: parsed.image?.url ?? null,
          items: parsed.items,
        };
      }

      case FluxType.telegram: {
        const result = await this.telegramService.fetchChannelPosts(input.identifiant);
        return {
          lien_rss: `telegram://${result.channelLink.replace("https://t.me/", "")}`,
          nom: result.channelName,
          url_site: result.channelLink,
          logo: null,
          items: this.mapTelegramPosts(result.posts),
        };
      }

      default:
        throw new HttpException(400, "Type de flux non supporté");
    }
  }

  /**
   * Page sans RSS déclaré. Sur un site WordPress, une rubrique (/category/…, /tag/…) a presque toujours
   * son propre flux, plus fiable que la lecture de la page : on l'essaie d'abord, puis la page,
   * puis le flux « /feed/ » de la page en dernier recours.
   */
  private async crawlWebPage(url: string): Promise<CrawlData> {
    const fluxRubrique = async () => {
      const feedUrl = `${url.replace(/[?#].*$/, "").replace(/\/+$/, "")}/feed/`;
      const parsed = await this.feedParserService.parseFeed(feedUrl);
      if (!parsed.items?.length) throw new HttpException(422, "Flux vide");
      return {
        type: FluxType.rss,
        lien_rss: feedUrl,
        nom: parsed.title,
        url_site: parsed.link ?? null,
        logo: parsed.image?.url ?? null,
        items: parsed.items,
      } satisfies CrawlData;
    };
    if (/\/(category|categorie|tag|rubrique|actualites?|communiques?)\//i.test(new URL(url).pathname)) {
      const r = await fluxRubrique().catch(() => null);
      if (r) return r;
    }
    let page;
    try {
      page = await webPageFeedService.parsePage(url);
    } catch (err) {
      const r = await fluxRubrique().catch(() => null);
      if (r) return r;
      throw err;
    }
    return {
      type: FluxType.web,
      lien_rss: page.finalUrl,
      nom: page.title,
      url_site: page.link ?? null,
      logo: page.image?.url ?? null,
      items: page.items,
    };
  }

  /**
   * Enregistre les nouveaux articles d'un flux. Quand l'image ou la description manque
   * dans le flux, on tente de la récupérer depuis la page de l'article (balises Open Graph).
   * Tous les articles sont enregistrés, complets ou non.
   */
  private async saveArticles(flux_id: string, items: ParsedFeed["items"]): Promise<number> {
    const withLink = items.filter((item) => !!item.link);
    if (withLink.length === 0) return 0;

    const known = new Set(
        (await this.articleRepository.getByLiens(flux_id, withLink.map((i) => i.link as string))).map((a) => a.lien)
    );
    const nouveaux = withLink.filter((item) => !known.has(item.link as string));
    // Les documents (PDF) n'ont ni image ni page à lire : ils sont lus à part, après l'enregistrement
    const prepared = [
        ...(await enrichMissing(
            nouveaux.filter((item) => !item.document).map((item) => ({ item, image: pickImage(item), description: pickDescription(item) }))
        )),
        ...nouveaux.filter((item) => item.document).map((item) => ({ item, image: null, description: null })),
    ];

    const data: Prisma.ArticleCreateManyInput[] = prepared
        .map(({ item, image, description }) => ({
          flux_id,
          titre: extractText(item.title as unknown) ?? "Sans titre",
          lien: item.link as string,
          // Description nettoyée, sinon le texte brut du flux (même court)
          description: description ?? extractText(item.contentSnippet as unknown) ?? extractText(item.content as unknown) ?? null,
          image,
          auteur: extractText(item.creator as unknown) ?? null,
          date_publication: safeDate(item.isoDate) ?? safeDate(item.pubDate),
          document: item.document === true,
        }));

    if (data.length === 0) return 0;

    // count = articles réellement nouveaux (les doublons sont ignorés)
    const { count } = await this.articleRepository.createMany(data);

    // Documents : lecture du PDF d'abord (le texte sert au classement), puis classement
    const documents = data.filter((d) => d.document);
    void this.lireDocumentsEnArrierePlan(flux_id, documents.map((d) => d.lien))
        .catch((err) => console.error("[documents]: erreur non bloquante:", err))
        .finally(() =>
            this.classifierArticlesEnArrierePlan(flux_id, data).catch((err) =>
                console.error("[classification]: erreur non bloquante:", err)
            )
        );
    return count;
  }

  /** Lit les PDF nouvellement collectés, deux à la fois : texte intégral, résumé, ou repérage d'un scan. */
  private async lireDocumentsEnArrierePlan(flux_id: string, liens: string[]) {
    const file = [...liens];
    const lire = async () => {
      for (let lien = file.shift(); lien; lien = file.shift()) {
        try {
          const d = await lireDocument(lien);
          await db.article.updateMany({
            where: { flux_id, lien },
            data: { texte: d.texte, scanne: d.scanne, ...(d.resume ? { description: d.resume } : {}) },
          });
        } catch (e) {
          console.warn(`[documents]: ${lien} non lu :`, e instanceof Error ? e.message : e);
        }
      }
    };
    await Promise.all([lire(), lire()]);
  }

  private async classifierArticlesEnArrierePlan(flux_id: string, articlesData: Prisma.ArticleCreateManyInput[]) {
    if (!mlInferenceService.isReady()) return;

    const articlesCreated = await this.articleRepository.getByLiens(
        flux_id,
        articlesData.map((a) => a.lien)
    );

    for (const article of articlesCreated) {
      const texte = `${article.titre} ${article.description ?? ""}`.trim();
      const resultat = await mlInferenceService.classify(texte);
      const resume = genererResumeExtractif(article.description, article.titre);

      await this.articleRepository.updateCategorieEtResume(article.id_article, {
        categorie: resultat?.categorie ?? null,
        resume,
      });
    }
  }

  private async crawlExistingFlux(flux: { type: FluxType; lien_rss: string }): Promise<ParsedFeed["items"]> {
    if (flux.type === FluxType.telegram) {
      const username = flux.lien_rss.replace("telegram://", "");
      const result = await this.telegramService.fetchChannelPosts(username);
      return this.mapTelegramPosts(result.posts);
    }
    if (flux.type === FluxType.x) {
      const match = flux.lien_rss.match(/\/([^/]+)\/rss$/);
      const username = match?.[1];
      if (!username) {
        throw new HttpException(502, "Impossible d'extraire le nom d'utilisateur X depuis l'URL stockée");
      }
      const feedUrl = await this.feedParserService.resolveTwitterFeedUrl(username);
      const parsed = await this.feedParserService.parseFeed(feedUrl);
      return parsed.items;
    }
    if (flux.type === FluxType.web) {
      const page = await webPageFeedService.parsePage(flux.lien_rss);
      // Article sans date sur le site : on retient le moment où Sentinelle l'a vu apparaître
      const now = new Date().toISOString();
      return page.items.map((item) => (item.isoDate ? item : { ...item, isoDate: now }));
    }
    const parsed = await this.feedParserService.parseFeed(flux.lien_rss);
    return parsed.items;
  }

  private async resolveCategorieId(code: string | undefined): Promise<string | null> {
    if (!code) return null;
    const categorie = await this.categorieFluxRepository.getByCode(code);
    if (!categorie) throw new HttpException(400, `Catégorie "${code}" inconnue`);
    return categorie.id_categorie;
  }

  async create(input: CreateFluxInput, userId: string) {
    const crawlData = await this.crawlByType(input);
    const categorieId = await this.resolveCategorieId(input.categorie);
    const existing = await this.fluxRepository.getByLienRss(crawlData.lien_rss);

    if (existing) {
      const alreadySubscribed = await this.userFluxRepository.exists(userId, existing.id_flux);
      if (alreadySubscribed) throw new HttpException(409, "Vous suivez déjà ce flux");

      await this.userFluxRepository.subscribe(userId, existing.id_flux);
      const { articles, total } = await this.articleRepository.getByFluxId(existing.id_flux);
      return { flux: existing, articles, total, alreadyExisted: true };
    }

    // Logo du flux, sinon logo trouvé sur le site (peut rester vide : l'admin peut l'ajouter)
    const logo = await this.resolveLogo(crawlData.logo, [crawlData.url_site, this.normalizeUrl(input.identifiant), crawlData.lien_rss]);

    const flux = await this.fluxRepository.create({
      nom: input.nom || crawlData.nom || input.identifiant,
      url_site: crawlData.url_site ?? null,
      lien_rss: crawlData.lien_rss,
      logo,
      type: crawlData.type ?? input.type,
      categorie: categorieId ? { connect: { id_categorie: categorieId } } : undefined,
      last_crawled_at: new Date(),
      createdByUser: { connect: { id_user: userId } },
    });

    await this.saveArticles(flux.id_flux, crawlData.items);
    await this.userFluxRepository.subscribe(userId, flux.id_flux);

    const { articles, total } = await this.articleRepository.getByFluxId(flux.id_flux);
    return { flux, articles, total, alreadyExisted: false };
  }

  async getMyFlux(userId: string, query: ListMyFluxQuery) {
    const skip = (query.page - 1) * query.limit;
    const fluxWhere: Prisma.FluxWhereInput = {};
    if (query.zone) fluxWhere.zone = query.zone;
    if (query.type) fluxWhere.type = query.type;
    if (query.categorie) {
      const categorieId = await this.resolveCategorieId(query.categorie);
      fluxWhere.categorie_id = categorieId ?? "__aucune__";
    }

    const [{ flux, total }, pinnedIds] = await Promise.all([
      this.userFluxRepository.getUserFlux({ user_id: userId, skip, take: query.limit, fluxWhere }),
      this.fluxEpingleRepository.getPinnedFluxIds(userId),
    ]);
    const pinnedSet = new Set(pinnedIds);

    return {
      flux: flux.map((f: (typeof flux)[number]) => ({ ...f, isEpingle: pinnedSet.has(f.id_flux) })),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  private async assertUserOwnsFlux(userId: string, id_flux: string) {
    const subscribed = await this.userFluxRepository.exists(userId, id_flux);
    if (!subscribed) throw new HttpException(404, "Flux introuvable");
  }

  async getById(userId: string, id_flux: string) {
    await this.assertUserOwnsFlux(userId, id_flux);
    const flux = await this.fluxRepository.getById(id_flux);
    if (!flux) throw new HttpException(404, "Flux introuvable");
    return flux;
  }

  async getArticles(userId: string, id_flux: string, query: ListArticlesQuery) {
    await this.assertUserOwnsFlux(userId, id_flux);
    const skip = (query.page - 1) * query.limit;
    const { articles, total } = await this.articleRepository.getByFluxId(id_flux, { skip, take: query.limit });

    
    const interactions = await this.articleInteractionRepository.getManyByUserAndArticles(
        userId,
        articles.map((a) => a.id_article)
    );
    const interactionByArticle = new Map(interactions.map((i) => [i.article_id, i]));

    const articlesEnrichis = articles.map((a) => {
      const interaction = interactionByArticle.get(a.id_article);
      return {
        ...a,
        lu: interaction?.lu ?? false,
        favori: interaction?.favori ?? false,
        note: interaction?.note ?? null,
        reaction: interaction?.reaction ?? null,
      };
    });

    return {
      articles: articlesEnrichis,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  /** Logo fourni par le flux s'il est valide, sinon logo trouvé sur le site. */
  private async resolveLogo(feedLogo: string | null | undefined, sites: (string | null | undefined)[]) {
    if (feedLogo && /^https?:\/\//i.test(feedLogo)) return feedLogo;
    return await findSiteLogo(sites);
  }

  /** Complète le logo d'un flux existant qui n'en a pas (sans bloquer la collecte). */
  private async backfillLogo(flux: { id_flux: string; logo: string | null; url_site: string | null; lien_rss: string }) {
    if (flux.logo) return;
    try {
      const logo = await findSiteLogo([flux.url_site, flux.lien_rss.startsWith("telegram://") ? `https://t.me/${flux.lien_rss.slice(11)}` : flux.lien_rss]);
      if (logo) await this.fluxRepository.update(flux.id_flux, { logo });
    } catch {
      // non bloquant
    }
  }

  async refresh(userId: string, id_flux: string) {
    await this.assertUserOwnsFlux(userId, id_flux);
    const flux = await this.fluxRepository.getById(id_flux);
    if (!flux) throw new HttpException(404, "Flux introuvable");

    const cooldownMs = Number(FLUX_REFRESH_COOLDOWN_MINUTES) * 60 * 1000;
    if (flux.last_crawled_at && Date.now() - flux.last_crawled_at.getTime() < cooldownMs) {
      throw new HttpException(
          429,
          `Ce flux a déjà été actualisé récemment, réessayez dans ${FLUX_REFRESH_COOLDOWN_MINUTES} minutes`
      );
    }

    await this.backfillLogo(flux);
    const items = await this.crawlExistingFlux(flux);
    await this.saveArticles(flux.id_flux, items);
    await this.fluxRepository.update(flux.id_flux, { last_crawled_at: new Date() });

    const { articles, total } = await this.articleRepository.getByFluxId(flux.id_flux);
    return { articles, total };
  }

  async refreshDueFlux() {
    const cooldownMs = Number(FLUX_REFRESH_COOLDOWN_MINUTES) * 60 * 1000;
    const cutoff = new Date(Date.now() - cooldownMs);
    const dueFlux = await this.fluxRepository.getDueForRefresh(cutoff);

    const result = {
      total: dueFlux.length,
      refreshed: 0,
      failed: [] as { id_flux: string; nom: string; error: string }[],
    };

    const nouveauxParFlux = new Map<string, number>();

    for (const flux of dueFlux) {
      try {
        await this.backfillLogo(flux);
        const items = await this.crawlExistingFlux(flux);
        const nouveaux = await this.saveArticles(flux.id_flux, items);
        // Première collecte d'un flux : tout l'historique arrive d'un coup, on ne notifie pas
        if (nouveaux > 0 && flux.last_crawled_at) nouveauxParFlux.set(flux.id_flux, nouveaux);
        await this.fluxRepository.update(flux.id_flux, { last_crawled_at: new Date(), derniere_erreur: null, derniere_erreur_at: null });
        result.refreshed++;
      } catch (err) {
        await db.flux
          .update({
            where: { id_flux: flux.id_flux },
            // last_crawled_at avancé aussi : une source en panne n'est pas réessayée à chaque tournée
            data: { derniere_erreur: (err instanceof Error ? err.message : "erreur inconnue").slice(0, 500), derniere_erreur_at: new Date(), last_crawled_at: new Date() },
          })
          .catch(() => undefined);
        result.failed.push({
          id_flux: flux.id_flux,
          nom: flux.nom,
          error: err instanceof Error ? err.message : "erreur inconnue",
        });
      }
    }

    // Une notification par dossier d'enquête concerné, en fin de tournée
    await notificationService.dossiersNouveauxArticles(nouveauxParFlux);

    return result;
  }

  async unsubscribe(userId: string, id_flux: string) {
    await this.assertUserOwnsFlux(userId, id_flux);
    await this.userFluxRepository.unsubscribe(userId, id_flux);
    // Le flux n'est plus supprimé quand son dernier abonné part : tous les flux
    // enregistrés font partie du catalogue de suggestions.
  }

  async getSuggestions(userId: string, query: ListSuggestionsQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.FluxWhereInput = {};
    if (query.zone) where.zone = query.zone;
    if (query.categorie) {
      const categorieId = await this.resolveCategorieId(query.categorie);
      where.categorie_id = categorieId ?? "__aucune__";
    }

    const [{ flux, total }, subscribedIds] = await Promise.all([
      this.fluxRepository.getSuggestions({ skip, take: query.limit, where }),
      this.userFluxRepository.getSubscribedFluxIds(userId),
    ]);
    const subscribedSet = new Set(subscribedIds);

    return {
      flux: flux.map((f) => ({ ...f, isSubscribed: subscribedSet.has(f.id_flux) })),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  async quickSubscribe(userId: string, id_flux: string) {
    const flux = await this.fluxRepository.getById(id_flux);
    if (!flux) throw new HttpException(404, "Flux introuvable");

    const alreadySubscribed = await this.userFluxRepository.exists(userId, id_flux);
    if (alreadySubscribed) throw new HttpException(409, "Vous suivez déjà ce flux");

    await this.userFluxRepository.subscribe(userId, id_flux);
    const { articles, total } = await this.articleRepository.getByFluxId(id_flux);
    return { flux, articles, total };
  }

  async getAllForAdmin(query: ListFluxQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.FluxWhereInput = {};
    if (query.type) where.type = query.type;
    if (query.categorie) {
      const categorieId = await this.resolveCategorieId(query.categorie);
      where.categorie_id = categorieId ?? "__aucune__";
    }
    if (query.q) {
      where.OR = [
        { nom: { contains: query.q, mode: "insensitive" } },
        { lien_rss: { contains: query.q, mode: "insensitive" } },
        { url_site: { contains: query.q, mode: "insensitive" } },
        { organisme: { contains: query.q, mode: "insensitive" } },
      ];
    }
    if (query.officiel) where.officiel = query.officiel === "oui";
    if (query.actif) where.actif = query.actif === "oui";
    if (query.catalogue) where.is_suggestion = query.catalogue === "oui";
    if (query.erreur === "oui") where.derniere_erreur = { not: null };
    if (query.erreur === "non") where.derniere_erreur = null;

    const orderBy: Prisma.FluxOrderByWithRelationInput =
      query.tri === "nom"
        ? { nom: "asc" }
        : query.tri === "articles"
          ? { articles: { _count: "desc" } }
          : query.tri === "abonnes"
            ? { subscribers: { _count: "desc" } }
            : query.tri === "collecte"
              ? { last_crawled_at: { sort: "asc", nulls: "first" } }
              : { createdAt: "desc" };

    const [flux, total, resume] = await Promise.all([
      db.flux.findMany({
        where,
        skip,
        take: query.limit,
        orderBy,
        include: { _count: { select: { articles: true, subscribers: true } } },
      }),
      db.flux.count({ where }),
      // Vue d'ensemble, quels que soient les filtres
      Promise.all([
        db.flux.count(),
        db.flux.count({ where: { actif: false } }),
        db.flux.count({ where: { derniere_erreur: { not: null }, actif: true } }),
        db.flux.count({ where: { officiel: true } }),
      ]),
    ]);
    return {
      flux: flux.map(({ _count, ...f }) => ({ ...f, nb_articles: _count.articles, nb_abonnes: _count.subscribers })),
      resume: { total: resume[0], suspendus: resume[1], enErreur: resume[2], officiels: resume[3] },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  /** Ajout d'une source par l'admin : même détection que pour un utilisateur (RSS, sinon page web). */
  async createByAdmin(input: CreateFluxAdminInput, adminId: string) {
    const r = await this.create({ identifiant: input.identifiant, nom: input.nom, categorie: input.categorie, type: FluxType.rss } as CreateFluxInput, adminId).catch(
      async (e) => {
        // Déjà suivie par l'admin : la source existe, on applique seulement les réglages
        if (e instanceof HttpException && e._statusCode === 409) {
          const crawl = await this.crawlByType({ identifiant: input.identifiant, type: FluxType.rss } as CreateFluxInput);
          const existant = await this.fluxRepository.getByLienRss(crawl.lien_rss);
          if (existant) return { flux: existant, alreadyExisted: true, total: 0 };
        }
        throw e;
      }
    );
    const flux = await db.flux.update({
      where: { id_flux: r.flux.id_flux },
      data: {
        is_suggestion: input.catalogue,
        officiel: input.officiel,
        organisme: input.officiel ? input.organisme || null : null,
      },
    });
    if (!input.suivre) await this.userFluxRepository.unsubscribe(adminId, flux.id_flux).catch(() => undefined);
    return { flux, articles: r.total ?? 0, existait: r.alreadyExisted };
  }

  /** Collecte immédiate par l'admin, sans délai minimum ni abonnement. */
  async refreshByAdmin(id_flux: string) {
    const flux = await this.fluxRepository.getById(id_flux);
    if (!flux) throw new HttpException(404, "Flux introuvable");
    try {
      await this.backfillLogo(flux);
      const items = await this.crawlExistingFlux(flux);
      const nouveaux = await this.saveArticles(flux.id_flux, items);
      await db.flux.update({ where: { id_flux }, data: { last_crawled_at: new Date(), derniere_erreur: null, derniere_erreur_at: null } });
      return { nouveaux, lus: items.length };
    } catch (err) {
      const message = err instanceof Error ? err.message : "erreur inconnue";
      await db.flux.update({ where: { id_flux }, data: { derniere_erreur: message.slice(0, 500), derniere_erreur_at: new Date() } });
      throw new HttpException(422, `Collecte impossible : ${message}`);
    }
  }

  /** Suppression définitive : la source, ses articles et les abonnements. */
  async deleteByAdmin(id_flux: string) {
    const flux = await db.flux.findUnique({
      where: { id_flux },
      include: { _count: { select: { articles: true, subscribers: true } } },
    });
    if (!flux) throw new HttpException(404, "Flux introuvable");
    await db.flux.delete({ where: { id_flux } });
    return { nom: flux.nom, articles: flux._count.articles, abonnes: flux._count.subscribers };
  }

  async updateByAdmin(id_flux: string, data: UpdateFluxByAdminInput) {
    const flux = await this.fluxRepository.getById(id_flux);
    if (!flux) throw new HttpException(404, "Flux introuvable");

    const update: Prisma.FluxUpdateInput = {};
    if (data.zone !== undefined) update.zone = data.zone;
    if (data.logo !== undefined) update.logo = data.logo;
    for (const k of ["pays", "region", "ville", "organisme"] as const) {
      if (data[k] !== undefined) update[k] = data[k] || null;
    }
    if (data.officiel !== undefined) update.officiel = data.officiel;
    if (data.nom !== undefined) update.nom = data.nom;
    if (data.url_site !== undefined) update.url_site = data.url_site || null;
    if (data.is_suggestion !== undefined) update.is_suggestion = data.is_suggestion;
    if (data.actif !== undefined) update.actif = data.actif;
    if (data.lien_rss !== undefined && data.lien_rss !== flux.lien_rss) {
      const autre = await this.fluxRepository.getByLienRss(data.lien_rss);
      if (autre && autre.id_flux !== id_flux) throw new HttpException(409, `Cette adresse est déjà la source « ${autre.nom} »`);
      update.lien_rss = data.lien_rss;
      // Nouvelle adresse : on repart de zéro côté erreurs, la prochaine collecte dira si elle marche
      update.derniere_erreur = null;
      update.derniere_erreur_at = null;
    }
    if (data.categorie_id === null) {
      update.categorie = { disconnect: true };
    } else if (data.categorie_id !== undefined) {
      const categorie = await this.categorieFluxRepository.getById(data.categorie_id);
      if (!categorie) throw new HttpException(400, "Catégorie introuvable");
      update.categorie = { connect: { id_categorie: categorie.id_categorie } };
    }
    return await this.fluxRepository.update(id_flux, update);
  }

  async setEpingle(userId: string, id_flux: string, epingle: boolean) {
    await this.assertUserOwnsFlux(userId, id_flux); // ne peut épingler qu'un flux qu'on suit déjà
    if (epingle) {
      await this.fluxEpingleRepository.pin(userId, id_flux);
    } else {
      await this.fluxEpingleRepository.unpin(userId, id_flux);
    }
  }
}