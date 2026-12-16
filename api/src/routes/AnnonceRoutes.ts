import { Router, type NextFunction, type Response } from "express";
import { Role } from "@prisma/client";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import ValidateRequest from "../middlewares/ValidateRequest";
import { annonceSchema } from "../validations/AnnonceValidations";
import { AnnonceService } from "../services/AnnonceService";

const router = Router();
const auth = new Auth();
const annonces = new AnnonceService();
const admin = auth.verifyRoles([Role.admin]);

const route =
    (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            await fn(req, res);
        } catch (err) {
            next(err);
        }
    };

router
    // Utilisateur : annonces à afficher, et fermeture
    .get("/", route(async (req, res) => res.json({ annonces: await annonces.pourUtilisateur(req.user!.id_user) })))
    .post("/:id/lue", route(async (req, res) => {
        await annonces.marquerLue(req.user!.id_user, req.params.id as string);
        res.status(204).end();
    }))
    // Admin : envoi, aperçu du nombre de destinataires, historique
    .get("/admin", admin, route(async (_req, res) => res.json({ annonces: await annonces.historique() })))
    .get("/admin/apercu", admin, route(async (req, res) => res.json(await annonces.apercu(String(req.query.audience ?? "tous")))))
    .post("/admin", admin, ValidateRequest(annonceSchema), route(async (req, res) => res.status(201).json(await annonces.envoyer(req.user!.id_user, req.body))))
    .delete("/admin/:id", admin, route(async (req, res) => {
        await annonces.supprimer(req.params.id as string);
        res.status(204).end();
    }));

export { router as AnnonceRoutes };
