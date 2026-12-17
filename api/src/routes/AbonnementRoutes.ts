import { Router, type NextFunction, type Response } from "express";
import { Offre, Role } from "@prisma/client";
import { z } from "zod";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import ValidateRequest from "../middlewares/ValidateRequest";
import { AbonnementService } from "../services/AbonnementService";

const router = Router();
const auth = new Auth();
const abonnements = new AbonnementService();
const admin = auth.verifyRoles([Role.admin]);

const dateOuNull = z
    .union([z.string().trim().min(1), z.null()])
    .optional()
    .transform((v, ctx) => {
        if (v === undefined) return undefined;
        if (v === null) return null;
        const d = new Date(v);
        if (Number.isNaN(d.getTime())) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Date invalide" });
            return z.NEVER;
        }
        return d;
    });

const demandeSchema = z.object({
    formule: z.enum(["plus", "organisation"]),
    utilisateurs: z.coerce.number().int().min(1).max(100000).optional(),
    message: z.string().trim().max(1000).optional(),
});
const offreCompteSchema = z.object({
    offre: z.nativeEnum(Offre),
    offre_fin: dateOuNull,
    organisation_id: z.string().uuid().nullable().optional(),
});
const organisationSchema = z.object({
    nom: z.string().trim().min(2, "Indique le nom de l’organisation").max(160),
    abonnement_fin: dateOuNull,
    notes: z.string().trim().max(2000).nullable().optional(),
});
const membreSchema = z.object({ mail: z.string().trim().email("Adresse e-mail invalide") });

const route =
    (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            await fn(req, res);
        } catch (err) {
            next(err);
        }
    };

router
    // Abonné
    .get("/", route(async (req, res) => res.json({ abonnement: await abonnements.etat(req.user!.id_user) })))
    .post(
        "/demande",
        ValidateRequest(demandeSchema),
        route(async (req, res) => res.status(201).json(await abonnements.demander(req.user!.id_user, req.body.formule, req.body.utilisateurs, req.body.message)))
    )
    // Équipe
    .patch(
        "/admin/comptes/:id",
        admin,
        ValidateRequest(offreCompteSchema),
        route(async (req, res) =>
            res.json({ abonnement: await abonnements.definirOffreCompte(req.params.id as string, req.body.offre, req.body.offre_fin ?? null, req.body.organisation_id) })
        )
    )
    .get("/admin/organisations", admin, route(async (_req, res) => res.json({ organisations: await abonnements.listerOrganisations() })))
    .post(
        "/admin/organisations",
        admin,
        ValidateRequest(organisationSchema),
        route(async (req, res) => res.status(201).json(await abonnements.creerOrganisation(req.body.nom, req.body.abonnement_fin ?? null, req.body.notes)))
    )
    .patch(
        "/admin/organisations/:id",
        admin,
        ValidateRequest(organisationSchema.partial()),
        route(async (req, res) => res.json(await abonnements.modifierOrganisation(req.params.id as string, req.body)))
    )
    .delete("/admin/organisations/:id", admin, route(async (req, res) => res.json(await abonnements.supprimerOrganisation(req.params.id as string))))
    .post(
        "/admin/organisations/:id/membres",
        admin,
        ValidateRequest(membreSchema),
        route(async (req, res) => res.status(201).json(await abonnements.ajouterMembre(req.params.id as string, req.body.mail)))
    )
    .delete(
        "/admin/organisations/:id/membres/:userId",
        admin,
        route(async (req, res) => res.json(await abonnements.retirerMembre(req.params.id as string, req.params.userId as string)))
    );

export { router as AbonnementRoutes };
