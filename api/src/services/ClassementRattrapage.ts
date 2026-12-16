/**
 * Rattrapage du classement : les articles collectés pendant que le modèle de classement n'était pas
 * prêt (démarrage, rechargement, panne) restent sans catégorie et échappent aux revues et aux notes
 * filtrées par catégorie. On les classe ici, par lots, au démarrage puis toutes les 30 minutes.
 */
import type { CategorieArticle } from "@prisma/client";
import { db } from "../config/db";
import { mlInferenceService } from "./MLInferenceService";
import { genererResumeExtractif } from "../utils/resume";

const LOT = 400;
let enCours = false;

export async function rattraperClassement(): Promise<number> {
    if (enCours || !mlInferenceService.isReady()) return 0;
    enCours = true;
    let classes = 0;
    try {
        const depuis = new Date(Date.now() - 45 * 86_400_000);
        const articles = await db.article.findMany({
            where: { categorie: null, createdAt: { gte: depuis } },
            orderBy: { createdAt: "desc" },
            take: LOT,
            select: { id_article: true, titre: true, description: true, resume: true },
        });
        for (const a of articles) {
            const r = await mlInferenceService.classify(`${a.titre} ${a.description ?? ""}`.trim()).catch(() => null);
            if (!r?.categorie) continue;
            await db.article.update({
                where: { id_article: a.id_article },
                data: {
                    categorie: r.categorie as CategorieArticle,
                    ...(a.resume ? {} : { resume: genererResumeExtractif(a.description, a.titre) }),
                },
            });
            classes++;
        }
        if (classes) console.log(`[classement] ${classes} article(s) sans catégorie rattrapé(s)`);
    } catch (e) {
        console.error("[classement] rattrapage interrompu :", e instanceof Error ? e.message : e);
    } finally {
        enCours = false;
    }
    return classes;
}

export function demarrerRattrapageClassement() {
    void rattraperClassement();
    setInterval(() => void rattraperClassement(), 30 * 60_000).unref();
}
