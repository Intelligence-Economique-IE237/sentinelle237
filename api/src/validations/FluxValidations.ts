import { FluxType, Zone } from "@prisma/client";
import { z } from "zod";

export const createFluxSchema = z.object({
  identifiant: z.string().min(1, "Requis : domaine, URL du site, identifiant du compte, ou nom du canal"),
  type: z.nativeEnum(FluxType).default(FluxType.rss),
  nom: z.string().min(1).optional(),
  categorie: z.string().min(1).optional(),
});
export type CreateFluxInput = z.infer<typeof createFluxSchema>;

export const listArticlesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
export type ListArticlesQuery = z.infer<typeof listArticlesQuerySchema>;

const oui = z.enum(["oui", "non"]).optional();
export const listFluxQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  type: z.nativeEnum(FluxType).optional(),
  categorie: z.string().min(1).optional(),
  // Admin : recherche (nom ou adresse) et filtres
  q: z.string().trim().max(120).optional(),
  officiel: oui,
  actif: oui,
  catalogue: oui,
  erreur: oui,
  tri: z.enum(["recent", "nom", "articles", "abonnes", "collecte"]).optional(),
});
export type ListFluxQuery = z.infer<typeof listFluxQuerySchema>;

export const listSuggestionsQuerySchema = z.object({
  zone: z.nativeEnum(Zone).optional(),
  categorie: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
export type ListSuggestionsQuery = z.infer<typeof listSuggestionsQuerySchema>;

export const listMyFluxQuerySchema = z.object({
  zone: z.nativeEnum(Zone).optional(),
  type: z.nativeEnum(FluxType).optional(),
  categorie: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
export type ListMyFluxQuery = z.infer<typeof listMyFluxQuerySchema>;

// Mise à jour d'un flux par un administrateur : zone géographique et/ou catégorie
// (categorie_id: null retire la catégorie)
export const updateFluxByAdminSchema = z
  .object({
    zone: z.nativeEnum(Zone).optional(),
    categorie_id: z.string().min(1).nullable().optional(),
    // URL du logo (http/https)
    logo: z.string().url().max(1000).regex(/^https?:\/\//i, "Lien http(s) attendu").optional(),
    // Couverture géographique du média (null ou "" retire la valeur)
    pays: z.string().trim().max(80).nullable().optional(),
    region: z.string().trim().max(80).nullable().optional(),
    ville: z.string().trim().max(80).nullable().optional(),
    officiel: z.boolean().optional(),
    organisme: z.string().trim().max(80).nullable().optional(),
    nom: z.string().trim().min(2).max(120).optional(),
    url_site: z.string().trim().url().max(500).nullable().optional(),
    lien_rss: z.string().trim().min(3).max(1000).optional(),
    is_suggestion: z.boolean().optional(),
    actif: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.zone !== undefined ||
      d.categorie_id !== undefined ||
      d.logo !== undefined ||
      d.pays !== undefined ||
      d.region !== undefined ||
      d.ville !== undefined ||
      d.officiel !== undefined ||
      d.organisme !== undefined ||
      d.nom !== undefined ||
      d.url_site !== undefined ||
      d.lien_rss !== undefined ||
      d.is_suggestion !== undefined ||
      d.actif !== undefined,
    { message: "Rien à modifier" }
  );
export type UpdateFluxByAdminInput = z.infer<typeof updateFluxByAdminSchema>;

export const epingleSchema = z.object({
  epingle: z.boolean(),
});
export type EpingleInput = z.infer<typeof epingleSchema>;
export const createFluxAdminSchema = z.object({
  identifiant: z.string().trim().min(3).max(1000),
  nom: z.string().trim().max(120).optional(),
  categorie: z.string().min(1).optional(),
  /** Ajoutée au catalogue proposé aux utilisateurs */
  catalogue: z.boolean().optional().default(true),
  officiel: z.boolean().optional().default(false),
  organisme: z.string().trim().max(80).optional(),
  /** L'admin suit aussi la source dans son propre fil */
  suivre: z.boolean().optional().default(false),
});
export type CreateFluxAdminInput = z.infer<typeof createFluxAdminSchema>;
