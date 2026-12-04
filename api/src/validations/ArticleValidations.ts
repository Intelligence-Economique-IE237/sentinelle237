import { z } from "zod";

export const annotationSchema = z.object({
    note: z.string().max(1000, "1000 caractères maximum").nullable(),
});
export type AnnotationInput = z.infer<typeof annotationSchema>;

export const favoriSchema = z.object({
    favori: z.boolean(),
});
export type FavoriInput = z.infer<typeof favoriSchema>;

export const listFavorisQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
export type ListFavorisQuery = z.infer<typeof listFavorisQuerySchema>;

export const reactionSchema = z.object({
    reaction: z.enum(["aime", "pertinent", "pas_interesse"]).nullable(),
    source: z.enum(["fil", "defilement", "lecture"]).optional(),
    classement: z.enum(["reco", "reco_decouverte", "chrono"]).optional(),
});
export type ReactionInput = z.infer<typeof reactionSchema>;

export const signauxSchema = z.object({
    signaux: z
        .array(
            z.object({
                article_id: z.string().min(1).max(64),
                type: z.enum(["ouverture", "lecture", "passe", "partage"]),
                duree_ms: z.number().int().min(0).max(6 * 60 * 60 * 1000).optional(),
                source: z.enum(["fil", "defilement", "lecture"]).optional(),
                classement: z.enum(["reco", "reco_decouverte", "chrono"]).optional(),
            })
        )
        .min(1)
        .max(50),
});
export type SignauxInput = z.infer<typeof signauxSchema>;

export const luSchema = z.object({
    lu: z.boolean(),
});
export type LuInput = z.infer<typeof luSchema>;