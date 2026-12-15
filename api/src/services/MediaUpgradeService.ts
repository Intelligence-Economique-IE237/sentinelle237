import { db } from "../config/db";
import { findSiteLogo, meilleureImage } from "../utils/articleMedia";

/**
 * Rattrapage des images floues déjà enregistrées : remplace les miniatures des articles
 * récents par une version plus grande et recherche de meilleurs logos pour les sources.
 * Tourne en arrière-plan ; une seule exécution à la fois.
 */
export class MediaUpgradeService {
    private static enCours: { debut: Date; articles: number; logos: number; termine: boolean } | null = null;

    etat() {
        return MediaUpgradeService.enCours;
    }

    lancer(jours = 14, maxArticles = 600) {
        if (MediaUpgradeService.enCours && !MediaUpgradeService.enCours.termine) return MediaUpgradeService.enCours;
        const etat = { debut: new Date(), articles: 0, logos: 0, termine: false };
        MediaUpgradeService.enCours = etat;
        void this.executer(etat, jours, maxArticles).finally(() => (etat.termine = true));
        return etat;
    }

    private async executer(etat: { articles: number; logos: number }, jours: number, maxArticles: number) {
        // Logos : on ne touche pas à ceux envoyés par un administrateur (data URL)
        const flux = await db.flux.findMany({ select: { id_flux: true, logo: true, url_site: true, lien_rss: true } });
        for (const f of flux) {
            if (f.logo?.startsWith("data:")) continue;
            try {
                const logo = await findSiteLogo([f.url_site, f.lien_rss.startsWith("telegram://") ? null : f.lien_rss]);
                if (logo && logo !== f.logo) {
                    await db.flux.update({ where: { id_flux: f.id_flux }, data: { logo } });
                    etat.logos++;
                }
            } catch {
                // site injoignable : on passe au suivant
            }
        }

        const depuis = new Date(Date.now() - jours * 86_400_000);
        const articles = await db.article.findMany({
            where: { image: { not: null }, createdAt: { gte: depuis } },
            orderBy: { createdAt: "desc" },
            take: maxArticles,
            select: { id_article: true, image: true, lien: true },
        });
        let i = 0;
        const worker = async () => {
            while (i < articles.length) {
                const a = articles[i++];
                try {
                    const mieux = await meilleureImage(a.image, a.lien);
                    if (mieux && mieux !== a.image) {
                        await db.article.update({ where: { id_article: a.id_article }, data: { image: mieux } });
                        etat.articles++;
                    }
                } catch {
                    // image injoignable : inchangée
                }
            }
        };
        await Promise.all(Array.from({ length: 4 }, worker));
    }
}
