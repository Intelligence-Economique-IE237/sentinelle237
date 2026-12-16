import { z } from "zod";
import { TYPES_CAURI } from "../services/cauri/structures";
import { CATEGORIES } from "../services/modeles/categories";

export const demanderNoteSchema = z.object({
    type_note: z.enum(TYPES_CAURI),
    titre: z.string().trim().max(160).optional(),
    modele_id: z.string().min(1).nullish(),
    jours: z.coerce.number().int().min(1).max(31).default(7),
    categories: z.array(z.enum(CATEGORIES)).max(10).nullish(),
    categorie: z.enum(CATEGORIES).nullish(),
    region: z.string().trim().max(80).nullish(),
    pays: z.string().trim().max(80).nullish(),
    dossier_id: z.string().min(1).nullish(),
    sujet: z.string().trim().max(120).nullish(),
});
export type DemanderNoteInput = z.infer<typeof demanderNoteSchema>;
