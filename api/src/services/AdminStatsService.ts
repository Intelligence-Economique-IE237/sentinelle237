import { db } from "../config/db";

const DAY = 24 * 60 * 60 * 1000;

type DayRow = { jour: Date; total: bigint };

function serie(rows: DayRow[], days: number) {
    const map = new Map(rows.map((r) => [new Date(r.jour).toISOString().slice(0, 10), Number(r.total)]));
    const out: { date: string; total: number }[] = [];
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(start.getTime() - i * DAY).toISOString().slice(0, 10);
        out.push({ date: d, total: map.get(d) ?? 0 });
    }
    return out;
}

/** Indicateurs agrégés pour la vue d'ensemble du panneau admin. */
export default class AdminStatsService {
    async getStats() {
        const now = Date.now();
        const since = (ms: number) => new Date(now - ms);

        const [
            articlesJour,
            reactionsJour,
            articles24h,
            articlesVeille,
            usersTotal,
            usersNouveaux30j,
            usersNouveauxPrec30j,
            fluxTotal,
            fluxAJour,
            fluxEnRetard,
            fluxEnPanne,
            reactions7j,
            signaux7j,
            fluxEnErreur,
            fluxParTypeRows,
        ] = await Promise.all([
            db.$queryRaw<DayRow[]>`SELECT date_trunc('day', "createdAt") AS jour, COUNT(*) AS total FROM articles WHERE "createdAt" >= ${since(30 * DAY)} GROUP BY 1`,
            db.$queryRaw<DayRow[]>`SELECT date_trunc('day', "createdAt") AS jour, COUNT(*) AS total FROM article_signals WHERE type = 'reaction' AND "createdAt" >= ${since(30 * DAY)} GROUP BY 1`,
            db.article.count({ where: { createdAt: { gte: since(DAY) } } }),
            db.article.count({ where: { createdAt: { gte: since(2 * DAY), lt: since(DAY) } } }),
            db.user.count(),
            db.user.count({ where: { createdAt: { gte: since(30 * DAY) } } }),
            db.user.count({ where: { createdAt: { gte: since(60 * DAY), lt: since(30 * DAY) } } }),
            db.flux.count(),
            db.flux.count({ where: { last_crawled_at: { gte: since(DAY) } } }),
            db.flux.count({ where: { last_crawled_at: { gte: since(3 * DAY), lt: since(DAY) } } }),
            db.flux.count({ where: { OR: [{ last_crawled_at: null }, { last_crawled_at: { lt: since(3 * DAY) } }] } }),
            db.articleInteraction.groupBy({
                by: ["reaction"],
                where: { reaction: { not: null }, reaction_at: { gte: since(7 * DAY) } },
                _count: { _all: true },
            }),
            db.articleSignal.count({ where: { createdAt: { gte: since(7 * DAY) } } }),
            db.flux.findMany({
                where: { OR: [{ last_crawled_at: null }, { last_crawled_at: { lt: since(3 * DAY) } }] },
                orderBy: { last_crawled_at: { sort: "asc", nulls: "first" } },
                take: 4,
                select: { id_flux: true, nom: true, type: true, last_crawled_at: true, lien_rss: true },
            }),
            db.flux.groupBy({ by: ["type"], _count: { _all: true } }),
        ]);

        const reactions = { aime: 0, pertinent: 0, pas_interesse: 0 };
        for (const r of reactions7j) if (r.reaction) reactions[r.reaction] = r._count._all;

        return {
            articlesParJour: serie(articlesJour, 30),
            reactionsParJour: serie(reactionsJour, 30),
            articles24h,
            articlesVeille,
            users: { total: usersTotal, nouveaux30j: usersNouveaux30j, nouveauxPrec30j: usersNouveauxPrec30j },
            flux: { total: fluxTotal, aJour: fluxAJour, enRetard: fluxEnRetard, enPanne: fluxEnPanne },
            reactions7j: reactions,
            signaux7j,
            fluxEnErreur,
            fluxParType: fluxParTypeRows.map((r) => ({ type: r.type, total: r._count._all })),
        };
    }
}
