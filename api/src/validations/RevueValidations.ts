import { z } from "zod";
import { CATEGORIES } from "../services/modeles/categories";

export const genererRevueSchema = z
    .object({
        modele_id: z.string().min(1),
        titre: z.string().trim().min(1).max(160),
        dossier_id: z.string().optional(),
        flux_ids: z.array(z.string()).max(200).optional(),
        jours: z.coerce.number().int().min(1).max(31).optional(),
        categories: z.array(z.enum(CATEGORIES)).max(10).optional(),
    })
    .refine((data) => !!data.dossier_id || (data.flux_ids && data.flux_ids.length > 0), {
        message: "Fournir soit dossier_id, soit flux_ids",
        path: ["dossier_id"],
    });
export type GenererRevueInput = z.infer<typeof genererRevueSchema>;