import type { Prisma } from "@prisma/client";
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

/** Catégories des sources (CategorieFlux.code) qui valent une catégorie d'article. */
const PAR_SOURCE: Record<string, Categorie[]> = {
    economie: ["economie"],
    energie: ["economie", "environnement"],
    politique: ["politique"],
    tech: ["technologie"],
};

/** Mots qui signalent une catégorie quand l'article n'a pas encore été classé. */
const MOTS: Partial<Record<Categorie, string[]>> = {
    economie: ["économ", "econom", "banque", "bancaire", "finance", "budget", "fiscal", "impôt", "douane", "inflation", "croissance", "investiss", "bourse", "dette", "beac", "cobac", "bvmac", "fmi", "pétrole", "cacao", "export", "commerce", "entreprise", "taux", "marché", "fcfa", "milliard"],
    politique: ["gouvernement", "ministre", "président", "assemblée", "sénat", "élection", "parti", "décret", "politique"],
    securite: ["sécurité", "armée", "attaque", "terror", "police", "gendarmerie", "boko haram", "séparatist"],
    technologie: ["numérique", "digital", "technolog", "internet", "télécom", "fintech", "intelligence artificielle", "startup", "mobile money"],
    environnement: ["climat", "environnement", "forêt", "énergie", "électricité", "inondation", "pollution"],
    sante: ["santé", "hôpital", "épidémie", "choléra", "paludisme", "vaccin", "médic"],
    international: ["onu", "union européenne", "états-unis", "chine", "france", "diplomat", "sommet"],
    societe: ["éducation", "école", "université", "social", "jeunesse", "femme", "emploi"],
    culture: ["culture", "musique", "cinéma", "festival", "livre", "art "],
    sport: ["football", "lions indomptables", "can ", "match", "championnat", "sport"],
};

/**
 * Filtre « catégories » des revues et des notes. Un article compte s'il a été classé dans l'une
 * d'elles ; s'il n'est pas encore classé, sa source ou ses mots-clés suffisent. Sans ce repli, un
 * article non classé (modèle de classement indisponible au moment de la collecte) n'apparaît jamais.
 */
export function filtreCategories(cats: Categorie[]): Prisma.ArticleWhereInput {
    const codesSource = Object.entries(PAR_SOURCE)
        .filter(([, c]) => c.some((x) => cats.includes(x)))
        .map(([code]) => code);
    const mots = [...new Set(cats.flatMap((c) => MOTS[c] ?? []))];
    return {
        OR: [
            { categorie: { in: cats } },
            ...(codesSource.length ? [{ categorie: null, flux: { categorie: { code: { in: codesSource } } } }] : []),
            ...(mots.length
                ? [
                      {
                          categorie: null,
                          OR: mots.flatMap((m) => [
                              { titre: { contains: m, mode: "insensitive" as const } },
                              { description: { contains: m, mode: "insensitive" as const } },
                          ]),
                      },
                  ]
                : []),
        ],
    };
}
