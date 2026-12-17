import { z } from "zod";

/** Lien d'un bouton ou d'une image : chemin de l'app (/cauri) ou adresse https. */
const lienBloc = z
    .string()
    .trim()
    .max(500)
    .regex(/^(\/|https:\/\/)/, "Le lien doit être un chemin de l'app (/cauri) ou une adresse https.");

export const blocSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("texte"), texte: z.string().trim().min(1, "Un bloc de texte est vide.").max(3000) }),
    z.object({
        type: z.literal("image"),
        url: z.string().trim().max(500).regex(/^https?:\/\//, "Adresse d'image invalide"),
        alt: z.string().trim().max(200).default(""),
        lien: lienBloc.nullish(),
    }),
    z.object({ type: z.literal("bouton"), texte: z.string().trim().min(1, "Le texte du bouton est vide.").max(60), lien: lienBloc }),
    z.object({ type: z.literal("separateur") }),
]);

export const annonceSchema = z.object({
    titre: z.string().trim().min(3).max(80),
    message: z.string().trim().min(3).max(1000),
    lien: z.string().trim().max(500).nullish(),
    audience: z.string().regex(/^(tous|admins|region:.{2,80})$/, "Audience inconnue").default("tous"),
    dans_app: z.boolean().default(true),
    push: z.boolean().default(true),
    email: z.boolean().default(false),
    blocs: z.array(blocSchema).max(30, "30 blocs au plus").nullish(),
    test: z.boolean().optional(),
});

/** Aperçu de l'e-mail : mêmes champs, sans contrainte de longueur minimale (on prévisualise un brouillon). */
export const apercuEmailSchema = z.object({
    titre: z.string().trim().max(80).default(""),
    message: z.string().trim().max(1000).default(""),
    lien: z.string().trim().max(500).nullish(),
    blocs: z.array(z.any()).max(30).nullish(),
});
