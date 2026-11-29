import { z } from "zod";
import { DdConfiance, DdEntiteType, DdRisque } from "@prisma/client";

const attributs = z.record(z.string().max(80), z.string().max(2000)).refine((o) => Object.keys(o).length <= 60, {
  message: "60 attributs maximum",
});

export const createInvestigationSchema = z.object({
  nom: z.string().trim().min(2, "2 caractères minimum").max(120),
  description: z.string().max(2000).optional(),
  dossier_id: z.string().min(1).nullable().optional(),
});
export type CreateInvestigationInput = z.infer<typeof createInvestigationSchema>;

export const updateInvestigationSchema = createInvestigationSchema.partial();
export type UpdateInvestigationInput = z.infer<typeof updateInvestigationSchema>;

export const createEntiteSchema = z.object({
  type: z.nativeEnum(DdEntiteType),
  label: z.string().trim().min(1, "Nom requis").max(300),
  description: z.string().max(4000).optional(),
  attributs: attributs.optional(),
  risque: z.nativeEnum(DdRisque).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  pos_x: z.number().finite().optional(),
  pos_y: z.number().finite().optional(),
  /** Crée aussi un lien depuis cette entité (ajout depuis l'inspecteur) */
  lier_a: z
    .object({ entite_id: z.string().min(1), type: z.string().trim().min(1).max(80), sens: z.enum(["sortant", "entrant"]).default("sortant") })
    .optional(),
});
export type CreateEntiteInput = z.infer<typeof createEntiteSchema>;

export const updateEntiteSchema = createEntiteSchema.omit({ lier_a: true }).partial().extend({
  description: z.string().max(4000).nullable().optional(),
});
export type UpdateEntiteInput = z.infer<typeof updateEntiteSchema>;

export const positionsSchema = z.object({
  positions: z
    .array(z.object({ id: z.string().min(1), x: z.number().finite(), y: z.number().finite() }))
    .max(2000),
});
export type PositionsInput = z.infer<typeof positionsSchema>;

export const createLienSchema = z.object({
  source_id: z.string().min(1),
  cible_id: z.string().min(1),
  type: z.string().trim().min(1, "Type de lien requis").max(80),
  description: z.string().max(2000).optional(),
  confiance: z.nativeEnum(DdConfiance).optional(),
});
export type CreateLienInput = z.infer<typeof createLienSchema>;

export const updateLienSchema = z.object({
  type: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(2000).nullable().optional(),
  confiance: z.nativeEnum(DdConfiance).optional(),
});
export type UpdateLienInput = z.infer<typeof updateLienSchema>;

export const importerCandidatSchema = z.object({
  candidat_id: z.string().min(1).max(300),
  /** enrichir : complète l'entité sélectionnée ; nouvelle : ajoute une entité liée */
  mode: z.enum(["enrichir", "nouvelle"]),
});
export type ImporterCandidatInput = z.infer<typeof importerCandidatSchema>;
