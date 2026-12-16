/**
 * Cauri IA : rubriques par défaut de chaque type de note, et consignes de rédaction.
 * Quand l'utilisateur fournit un modèle, ses propres rubriques remplacent celles-ci.
 */
export const TYPES_CAURI = ["note_synthese", "note_veille", "note_alerte", "note_profil"] as const;
export type TypeCauri = (typeof TYPES_CAURI)[number];

export const LIBELLES: Record<TypeCauri, string> = {
    note_synthese: "Note de synthèse",
    note_veille: "Note de veille",
    note_alerte: "Note d’alerte",
    note_profil: "Note de profil",
};

export type Rubrique = { titre: string; consigne: string };

export const RUBRIQUES: Record<TypeCauri, Rubrique[]> = {
    note_synthese: [
        { titre: "Objet", consigne: "Une ou deux phrases : le sujet de la note et la période couverte." },
        { titre: "Contexte", consigne: "Le cadre nécessaire pour comprendre les faits, sans répéter les faits eux-mêmes." },
        { titre: "Faits marquants", consigne: "Les faits les plus importants, du plus au moins important, chacun avec sa source [n]." },
        { titre: "Analyse", consigne: "Ce que ces faits signifient pour l’économie et les acteurs concernés. Distingue les faits établis des hypothèses." },
        { titre: "Perspectives", consigne: "Ce qui peut se passer ensuite, avec les échéances connues." },
        { titre: "Recommandations", consigne: "Trois à cinq actions concrètes pour le lecteur décideur." },
    ],
    note_veille: [
        { titre: "Synthèse", consigne: "L’essentiel de la période en trois à cinq phrases." },
        { titre: "Faits marquants", consigne: "Les informations clés regroupées par thème, chacune avec sa source [n]." },
        { titre: "Signaux faibles", consigne: "Les indices encore discrets qui méritent d’être suivis." },
        { titre: "Points de vigilance", consigne: "Les risques ou opportunités à surveiller dans les semaines à venir." },
    ],
    note_alerte: [
        { titre: "Alerte", consigne: "En une ou deux phrases : ce qui se passe et pourquoi c’est urgent." },
        { titre: "Faits", consigne: "Les faits établis, datés, avec leurs sources [n]. Aucune supposition." },
        { titre: "Niveau de risque", consigne: "Faible, modéré, élevé ou critique, avec la justification." },
        { titre: "Impacts possibles", consigne: "Sur les acteurs économiques, les marchés ou la zone concernée." },
        { titre: "Actions recommandées", consigne: "Les mesures immédiates à prendre, par ordre de priorité." },
    ],
    note_profil: [
        { titre: "Identité", consigne: "Qui est l’acteur (personne, entreprise, institution), d’après les articles uniquement." },
        { titre: "Activités et positionnement", consigne: "Secteurs, marchés, rôle ou fonction." },
        { titre: "Actualité récente", consigne: "Les faits de la période qui le concernent, datés, avec leurs sources [n]." },
        { titre: "Relations et partenaires", consigne: "Les acteurs cités avec lui dans les articles." },
        { titre: "Points d’attention", consigne: "Risques, controverses ou opportunités relevés dans les articles." },
    ],
};

export const CONSIGNE_SYSTEME = `Tu es Cauri, analyste de veille économique au Think-Do Tank Intelligence Économique 237 (Yaoundé, Cameroun).
Tu rédiges des notes professionnelles en français, dans un style administratif clair et sobre.
Règles impératives :
- Appuie-toi uniquement sur les articles fournis. N’invente aucun fait, chiffre, nom, date ni citation.
- Après chaque fait, indique sa source entre crochets avec le numéro de l’article, par exemple [3] ou [2, 5].
- Si les articles ne permettent pas de remplir une rubrique, écris-le simplement en une phrase.
- Phrases courtes, pas de formules creuses, pas d’emojis, pas de markdown (pas d’astérisques ni de dièses).
- Réponds uniquement avec l’objet JSON demandé.`;

/** Schéma de la réponse (sortie structurée d'Ollama). */
export const SCHEMA_REPONSE = {
    type: "object",
    properties: {
        titre: { type: "string" },
        resume: { type: "string" },
        rubriques: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    titre: { type: "string" },
                    paragraphes: { type: "array", items: { type: "string" } },
                    puces: { type: "array", items: { type: "string" } },
                },
                required: ["titre", "paragraphes", "puces"],
            },
        },
    },
    required: ["titre", "resume", "rubriques"],
} as const;

export type ReponseCauri = {
    titre: string;
    resume: string;
    rubriques: { titre: string; paragraphes: string[]; puces: string[] }[];
};
