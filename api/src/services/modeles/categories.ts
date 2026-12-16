/** Catégories d'articles (enum CategorieArticle) et leurs libellés, dans l'ordre des sommaires. */
export const CATEGORIES = ["economie", "politique", "securite", "societe", "international", "technologie", "environnement", "sante", "culture", "sport"] as const;
export type Categorie = (typeof CATEGORIES)[number];

export const LIBELLES_CATEGORIES: Record<string, string> = {
    economie: "Économie",
    politique: "Politique",
    securite: "Sécurité",
    societe: "Société",
    international: "International",
    technologie: "Technologie",
    environnement: "Environnement",
    sante: "Santé",
    culture: "Culture",
    sport: "Sport",
};

/** Une même dépêche reprise par plusieurs médias, ou en double dans un flux : on n'en garde qu'une. */
export function sansDoublons<T extends { titre: string }>(articles: T[]): T[] {
    const vus = new Set<string>();
    return articles.filter((a) => {
        const k = a.titre
            .toLowerCase()
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/[^a-z0-9 ]/g, " ")
            .split(/\s+/)
            .filter((m) => m.length > 3)
            .slice(0, 8)
            .join(" ");
        if (!k || vus.has(k)) return !k;
        vus.add(k);
        return true;
    });
}
