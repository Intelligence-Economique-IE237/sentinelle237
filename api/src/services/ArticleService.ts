import ArticleRepository from "../repositories/ArticleRepository";
import ArticleInteractionRepository from "../repositories/ArticleInteractionRepository";
import UserFluxRepository from "../repositories/UserFluxRepository";
import { HttpException } from "../utils/HttpExceptions";
import { type AnnotationInput, type FavoriInput, type LuInput, type ListFavorisQuery, type ReactionInput, type SignauxInput } from "../validations/ArticleValidations";

const articleRepository = new ArticleRepository();
const articleInteractionRepository = new ArticleInteractionRepository();
const userFluxRepository = new UserFluxRepository();

export default class ArticleService {
    private readonly articleRepository: ArticleRepository;
    private readonly articleInteractionRepository: ArticleInteractionRepository;
    private readonly userFluxRepository: UserFluxRepository;

    constructor() {
        this.articleRepository = articleRepository;
        this.articleInteractionRepository = articleInteractionRepository;
        this.userFluxRepository = userFluxRepository;
    }

    private async assertUserCanAccessArticle(userId: string, id_article: string) {
        const article = await this.articleRepository.getById(id_article);
        if (!article) throw new HttpException(404, "Article introuvable");

        // Accessible si le flux est suivi, ou s'il fait partie du catalogue public (découvertes « Pour toi »)
        const subscribed = await this.userFluxRepository.exists(userId, article.flux_id);
        if (!subscribed && !(await this.articleRepository.isFromCatalogue(id_article))) {
            throw new HttpException(404, "Article introuvable");
        }

        return article;
    }

    async getArticle(userId: string, id_article: string) {
        const article = await this.assertUserCanAccessArticle(userId, id_article);
        const interaction = await this.articleInteractionRepository.getByUserAndArticle(userId, id_article);

        return {
            ...article,
            note: interaction?.note ?? null,
            favori: interaction?.favori ?? false,
            lu: interaction?.lu ?? false,
            reaction: interaction?.reaction ?? null,
        };
    }

    /** Pose ou retire la réaction du lecteur, et la journalise pour la recommandation. */
    async setReaction(userId: string, id_article: string, input: ReactionInput) {
        await this.assertUserCanAccessArticle(userId, id_article);
        const interaction = await this.articleInteractionRepository.upsertReaction(userId, id_article, input.reaction);
        await this.articleInteractionRepository.createSignals([
            {
                user_id: userId,
                article_id: id_article,
                type: "reaction",
                valeur: input.reaction ?? "retiree",
                source: input.source ?? null,
                classement: input.classement ?? null,
            },
        ]);
        return interaction;
    }

    /** Enregistre un lot de signaux implicites ; ignore les articles hors des flux suivis et du catalogue. */
    async addSignaux(userId: string, input: SignauxInput) {
        const ids = [...new Set(input.signaux.map((s) => s.article_id))];
        const allowed = new Set(await this.articleInteractionRepository.filterAccessibleArticleIds(userId, ids));
        const rows = input.signaux
            .filter((s) => allowed.has(s.article_id))
            .map((s) => ({
                user_id: userId,
                article_id: s.article_id,
                type: s.type,
                duree_ms: s.duree_ms ?? null,
                source: s.source ?? null,
                classement: s.classement ?? null,
            }));
        const { count } = await this.articleInteractionRepository.createSignals(rows);
        return { enregistres: count };
    }

    async setAnnotation(userId: string, id_article: string, input: AnnotationInput) {
        await this.assertUserCanAccessArticle(userId, id_article);
        return await this.articleInteractionRepository.upsertNote(userId, id_article, input.note);
    }

    async setFavori(userId: string, id_article: string, input: FavoriInput) {
        await this.assertUserCanAccessArticle(userId, id_article);
        return await this.articleInteractionRepository.upsertFavori(userId, id_article, input.favori);
    }

    async getFavoris(userId: string, query: ListFavorisQuery) {
        const skip = (query.page - 1) * query.limit;
        const { interactions, total } = await this.articleInteractionRepository.getFavoris(userId, {
            skip,
            take: query.limit,
        });

        return {
            articles: interactions.map((i) => ({ ...i.article, note: i.note, favori: i.favori, lu: i.lu, reaction: i.reaction })),
            pagination: {
                total,
                page: query.page,
                limit: query.limit,
                totalPages: Math.max(Math.ceil(total / query.limit), 1),
            },
        };
    }

    async getAnnotes(userId: string, query: ListFavorisQuery) {
        const skip = (query.page - 1) * query.limit;
        const { interactions, total } = await this.articleInteractionRepository.getAnnotes(userId, {
            skip,
            take: query.limit,
        });

        return {
            articles: interactions.map((i) => ({ ...i.article, note: i.note, favori: i.favori, lu: i.lu, reaction: i.reaction })),
            pagination: {
                total,
                page: query.page,
                limit: query.limit,
                totalPages: Math.max(Math.ceil(total / query.limit), 1),
            },
        };
    }

    async setLu(userId: string, id_article: string, input: LuInput) {
        await this.assertUserCanAccessArticle(userId, id_article);
        return await this.articleInteractionRepository.upsertLu(userId, id_article, input.lu);
    }

    async getNonLus(userId: string, query: ListFavorisQuery) {
        const fluxIds = await this.userFluxRepository.getSubscribedFluxIds(userId);
        const skip = (query.page - 1) * query.limit;
        const { articles, total } = await this.articleRepository.getNonLus(fluxIds, userId, {
            skip,
            take: query.limit,
        });

        return {
            articles,
            pagination: {
                total,
                page: query.page,
                limit: query.limit,
                totalPages: Math.max(Math.ceil(total / query.limit), 1),
            },
        };
    }
}