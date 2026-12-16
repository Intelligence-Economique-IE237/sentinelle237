import { db } from "../config/db";
import { HttpException } from "../utils/HttpExceptions";

const { RECO_URL, RECO_TOKEN } = process.env as { [key: string]: string | undefined };

type RecoRaison = { code: string; texte: string };
type RecoItem = { article_id: string; score: number; decouverte: boolean; raison: RecoRaison };
type RecoPage = { mode: "reco"; modele: string; total: number; items: RecoItem[]; profil?: { positifs: number; negatifs: number } };

/** Après un échec, on n'appelle plus le service pendant 30 s : le fil retombe tout de suite en chronologique. */
let indisponibleJusqua = 0;

async function callReco<T>(path: string, init: RequestInit = {}, timeoutMs = 3000): Promise<T> {
    if (!RECO_URL) throw new Error("RECO_URL non configurée");
    const res = await fetch(`${RECO_URL.replace(/\/$/, "")}${path}`, {
        ...init,
        headers: { "X-Reco-Token": RECO_TOKEN ?? "", "Content-Type": "application/json", ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Service de recommandation : HTTP ${res.status}`);
    return (await res.json()) as T;
}

export default class RecoService {
    /** Fil « Pour toi » : classement personnalisé, ou ordre chronologique si le service ne répond pas. */
    async getPourToi(userId: string, page: number, limit: number) {
        const offset = (page - 1) * limit;
        if (RECO_URL && Date.now() > indisponibleJusqua) {
            try {
                const reco = await callReco<RecoPage>(
                    `/recommend?user_id=${encodeURIComponent(userId)}&offset=${offset}&limit=${limit}`
                );
                if (reco.total > 0 || page > 1) {
                    const articles = await this.hydrate(userId, reco.items);
                    return {
                        mode: "reco" as const,
                        modele: reco.modele,
                        articles,
                        pagination: { total: reco.total, page, limit, totalPages: Math.max(Math.ceil(reco.total / limit), 1) },
                    };
                }
            } catch (err) {
                indisponibleJusqua = Date.now() + 30_000;
                console.warn("[reco] repli chronologique :", (err as Error).message);
            }
        }
        return await this.chrono(userId, page, limit);
    }

    private async interactionsOf(userId: string, ids: string[]) {
        const rows = await db.articleInteraction.findMany({ where: { user_id: userId, article_id: { in: ids } } });
        return new Map(rows.map((r) => [r.article_id, r]));
    }

    private async hydrate(userId: string, items: RecoItem[]) {
        const ids = items.map((i) => i.article_id);
        const [articles, interactions, follows] = await Promise.all([
            db.article.findMany({
                where: { id_article: { in: ids } },
                include: { flux: { select: { id_flux: true, nom: true, logo: true, categorie_id: true, officiel: true, organisme: true } } },
            }),
            this.interactionsOf(userId, ids),
            db.userFlux.findMany({ where: { user_id: userId }, select: { flux_id: true } }),
        ]);
        const followed = new Set(follows.map((f) => f.flux_id));
        const byId = new Map(articles.map((a) => [a.id_article, a]));
        return items.flatMap((item) => {
            const a = byId.get(item.article_id);
            if (!a) return [];
            const i = interactions.get(a.id_article);
            return [
                {
                    ...a,
                    // Le logo d'un flux suivi est déjà connu de l'app : on ne le renvoie que pour les découvertes
                    flux: { ...a.flux, logo: followed.has(a.flux_id) ? null : a.flux.logo },
                    lu: i?.lu ?? false,
                    favori: i?.favori ?? false,
                    note: i?.note ?? null,
                    reaction: i?.reaction ?? null,
                    reco: { decouverte: item.decouverte, raison: item.raison, score: item.score },
                },
            ];
        });
    }

    private async chrono(userId: string, page: number, limit: number) {
        const where = { flux: { subscribers: { some: { user_id: userId } } } };
        const [articles, total] = await Promise.all([
            db.article.findMany({
                where,
                orderBy: [{ date_publication: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
                skip: (page - 1) * limit,
                take: limit,
                include: { flux: { select: { id_flux: true, nom: true, categorie_id: true } } },
            }),
            db.article.count({ where }),
        ]);
        const interactions = await this.interactionsOf(userId, articles.map((a) => a.id_article));
        return {
            mode: "chrono" as const,
            modele: null,
            articles: articles.map((a) => {
                const i = interactions.get(a.id_article);
                return {
                    ...a,
                    flux: { ...a.flux, logo: null },
                    lu: i?.lu ?? false,
                    favori: i?.favori ?? false,
                    note: i?.note ?? null,
                    reaction: i?.reaction ?? null,
                    reco: null,
                };
            }),
            pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
        };
    }

    /** Articles visibles par l'utilisateur : flux suivis, ou catalogue (is_suggestion). */
    private visibles(userId: string) {
        return { OR: [{ subscribers: { some: { user_id: userId } } }, { is_suggestion: true }] };
    }

    /**
     * Tendances : articles des derniers jours qui font réagir le plus d'utilisateurs
     * (j'aime, pertinent, partage, lecture longue, ouverture), complétés par les plus récents.
     * Avec `categorie`, se limite à une catégorie d'article (écran Explorer).
     */
    async tendances(userId: string, page: number, limit: number, categorie?: string, jours = 3) {
        const depuis = new Date(Date.now() - jours * 86_400_000);
        const whereArticle = {
            flux: this.visibles(userId),
            ...(categorie ? { categorie: categorie as never } : {}),
        };
        // Score par article : nombre de lecteurs distincts ayant eu une interaction positive
        const signaux = await db.articleSignal.findMany({
            where: {
                createdAt: { gte: depuis },
                article: whereArticle,
                OR: [
                    { type: "partage" },
                    { type: "ouverture" },
                    { type: "lecture", duree_ms: { gte: 15_000 } },
                    { type: "reaction", valeur: { in: ["aime", "pertinent"] } },
                ],
            },
            select: { article_id: true, user_id: true, type: true },
            take: 20_000,
        });
        const poids: Record<string, number> = { partage: 3, reaction: 2, lecture: 2, ouverture: 1 };
        const score = new Map<string, number>();
        const lecteurs = new Map<string, Set<string>>();
        for (const sg of signaux) {
            score.set(sg.article_id, (score.get(sg.article_id) ?? 0) + (poids[sg.type] ?? 1));
            if (!lecteurs.has(sg.article_id)) lecteurs.set(sg.article_id, new Set());
            lecteurs.get(sg.article_id)!.add(sg.user_id);
        }
        const classes = [...score.entries()]
            .map(([id, sc]) => ({ id, sc: sc * (lecteurs.get(id)?.size ?? 1) }))
            .sort((a, b) => b.sc - a.sc)
            .map((x) => x.id);

        // Compléments récents (pour ne jamais rendre un écran vide)
        const MAX = 120;
        const recents = await db.article.findMany({
            where: { ...whereArticle, id_article: { notIn: classes.slice(0, MAX) } },
            orderBy: [{ date_publication: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
            take: Math.max(0, MAX - classes.length),
            select: { id_article: true },
        });
        const ordre = [...classes.slice(0, MAX), ...recents.map((r) => r.id_article)];
        const total = ordre.length;
        const ids = ordre.slice((page - 1) * limit, page * limit);

        const [articles, interactions] = await Promise.all([
            db.article.findMany({
                where: { id_article: { in: ids } },
                include: { flux: { select: { id_flux: true, nom: true, logo: true, categorie_id: true, officiel: true, organisme: true } } },
            }),
            this.interactionsOf(userId, ids),
        ]);
        const byId = new Map(articles.map((a) => [a.id_article, a]));
        return {
            articles: ids.flatMap((id) => {
                const a = byId.get(id);
                if (!a) return [];
                const i = interactions.get(id);
                return [
                    {
                        ...a,
                        lu: i?.lu ?? false,
                        favori: i?.favori ?? false,
                        note: i?.note ?? null,
                        reaction: i?.reaction ?? null,
                        reco: null,
                        lecteurs: lecteurs.get(id)?.size ?? 0,
                    },
                ];
            }),
            pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
        };
    }

    /** Sujets (catégories d'articles) les plus couverts ces derniers jours, pour l'écran Explorer. */
    async sujets(userId: string, jours = 7) {
        const depuis = new Date(Date.now() - jours * 86_400_000);
        const rows = await db.article.groupBy({
            by: ["categorie"],
            where: {
                categorie: { not: null },
                flux: this.visibles(userId),
                OR: [{ date_publication: { gte: depuis } }, { date_publication: null, createdAt: { gte: depuis } }],
            },
            _count: { _all: true },
        });
        return rows
            .map((r) => ({ categorie: r.categorie as string, total: r._count._all }))
            .sort((a, b) => b.total - a.total);
    }

    /** Oublie les préférences apprises : les signaux antérieurs ne comptent plus. */
    async resetPreferences(userId: string) {
        const user = await db.user.update({
            where: { id_user: userId },
            data: { reco_reset_at: new Date() },
            select: { reco_reset_at: true },
        });
        if (RECO_URL) {
            await callReco(`/users/${encodeURIComponent(userId)}/reset`, { method: "POST" }).catch(() => undefined);
        }
        return user;
    }

    async adminStats(jours: number) {
        try {
            return await callReco(`/stats?jours=${jours}`, {}, 10_000);
        } catch (err) {
            throw new HttpException(503, `Service de recommandation injoignable (${(err as Error).message})`);
        }
    }

    async adminTrain() {
        try {
            return await callReco(`/train`, { method: "POST" }, 300_000);
        } catch (err) {
            throw new HttpException(503, `Service de recommandation injoignable (${(err as Error).message})`);
        }
    }
}
