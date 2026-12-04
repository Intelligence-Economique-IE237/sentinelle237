import type { ReactionArticle, TypeSignalArticle } from "@prisma/client";
import { db } from "../config/db";

export default class ArticleInteractionRepository {
    private readonly db;
    constructor() {
        this.db = db;
    }

    async getByUserAndArticle(user_id: string, article_id: string) {
        return await this.db.articleInteraction.findUnique({
            where: { user_id_article_id: { user_id, article_id } },
        });
    }

    async upsertNote(user_id: string, article_id: string, note: string | null) {
        return await this.db.articleInteraction.upsert({
            where: { user_id_article_id: { user_id, article_id } },
            create: { user_id, article_id, note },
            update: { note },
        });
    }

    async upsertFavori(user_id: string, article_id: string, favori: boolean) {
        return await this.db.articleInteraction.upsert({
            where: { user_id_article_id: { user_id, article_id } },
            create: { user_id, article_id, favori },
            update: { favori },
        });
    }

    async getFavoris(user_id: string, params: { skip: number; take: number }) {
        const where = { user_id, favori: true };
        const [interactions, total] = await Promise.all([
            this.db.articleInteraction.findMany({
                where,
                include: { article: { include: { flux: { select: { nom: true, id_flux: true } } } } },
                orderBy: { updatedAt: "desc" },
                skip: params.skip,
                take: params.take,
            }),
            this.db.articleInteraction.count({ where }),
        ]);
        return { interactions, total };
    }
    async getAnnotes(user_id: string, params: { skip: number; take: number }) {
        const where = { user_id, note: { not: null } };
        const [interactions, total] = await Promise.all([
            this.db.articleInteraction.findMany({
            where,
            include: { article: { include: { flux: { select: { nom: true, id_flux: true } } } } },
            orderBy: { updatedAt: "desc" },
            skip: params.skip,
            take: params.take,
            }),
            this.db.articleInteraction.count({ where }),
        ]);
        return { interactions, total };
    }
    async upsertLu(user_id: string, article_id: string, lu: boolean) {
        return await this.db.articleInteraction.upsert({
            where: { user_id_article_id: { user_id, article_id } },
            create: { user_id, article_id, lu },
            update: { lu },
        });
    }
    async upsertReaction(user_id: string, article_id: string, reaction: ReactionArticle | null) {
        const reaction_at = reaction ? new Date() : null;
        return await this.db.articleInteraction.upsert({
            where: { user_id_article_id: { user_id, article_id } },
            create: { user_id, article_id, reaction, reaction_at },
            update: { reaction, reaction_at },
        });
    }

    async createSignals(
        rows: { user_id: string; article_id: string; type: TypeSignalArticle; duree_ms?: number | null; valeur?: string | null; source?: string | null; classement?: string | null }[]
    ) {
        if (rows.length === 0) return { count: 0 };
        return await this.db.articleSignal.createMany({ data: rows });
    }

    /** Parmi `article_ids`, ceux d'un flux suivi par l'utilisateur ou du catalogue public. */
    async filterAccessibleArticleIds(user_id: string, article_ids: string[]) {
        if (article_ids.length === 0) return [];
        const rows = await this.db.article.findMany({
            where: {
                id_article: { in: article_ids },
                OR: [{ flux: { subscribers: { some: { user_id } } } }, { flux: { is_suggestion: true } }],
            },
            select: { id_article: true },
        });
        return rows.map((r) => r.id_article);
    }

    async getManyByUserAndArticles(user_id: string, article_ids: string[]) {
        if (article_ids.length === 0) return [];
        return await this.db.articleInteraction.findMany({
            where: { user_id, article_id: { in: article_ids } },
        });
    }
}