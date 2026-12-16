import { z } from "zod";

export const annonceSchema = z.object({
    titre: z.string().trim().min(3).max(80),
    message: z.string().trim().min(3).max(1000),
    lien: z.string().trim().max(500).nullish(),
    audience: z.string().regex(/^(tous|admins|region:.{2,80})$/, "Audience inconnue").default("tous"),
    dans_app: z.boolean().default(true),
    push: z.boolean().default(true),
    email: z.boolean().default(false),
    test: z.boolean().optional(),
});
