import { z } from "zod";
import { TYPES_CAURI } from "../services/cauri/structures";

export const demanderNoteSchema = z.object({
    type_note: z.enum(TYPES_CAURI),
    titre: z.string().trim().max(160).optional(),
    modele_id: z.string().min(1).nullish(),
    jours: z.coerce.number().int().min(1).max(31).default(7),
    categorie: z
        .enum(["politique", "economie", "societe", "securite", "sport", "sante", "technologie", "environnement", "culture", "international"])
        .nullish(),
    region: z.string().trim().max(80).nullish(),
    pays: z.string().trim().max(80).nullish(),
    dossier_id: z.string().min(1).nullish(),
    sujet: z.string().trim().max(120).nullish(),
});
export type DemanderNoteInput = z.infer<typeof demanderNoteSchema>;
