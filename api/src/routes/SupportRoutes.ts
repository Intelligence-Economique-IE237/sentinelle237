import { Router, type NextFunction, type Response } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import ValidateRequest from "../middlewares/ValidateRequest";
import { SupportService } from "../services/SupportService";

const router = Router();
const auth = new Auth();
const support = new SupportService();
const admin = auth.verifyRoles([Role.admin]);
const messageSchema = z.object({ texte: z.string().trim().min(1, "Écris ton message").max(4000) });
const statutSchema = z.object({ statut: z.enum(["ouvert", "resolu"]) });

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
    .get("/", route(async (req, res) => res.json(await support.monFil(req.user!.id_user))))
    .get("/non-lus", route(async (req, res) => res.json({ nonLus: await support.nonLusClient(req.user!.id_user) })))
    .post("/messages", ValidateRequest(messageSchema), route(async (req, res) => res.status(201).json({ message: await support.ecrire(req.user!.id_user, req.body.texte) })))
    // Équipe
    .get("/admin/fils", admin, route(async (req, res) => res.json(await support.fils(req.query.statut as string | undefined, (req.query.q as string | undefined)?.trim() || undefined))))
    .get("/admin/fils/:id", admin, route(async (req, res) => res.json({ fil: await support.filAdmin(req.params.id as string) })))
    .post("/admin/fils/:id/messages", admin, ValidateRequest(messageSchema), route(async (req, res) => res.status(201).json({ message: await support.repondre(req.user!.id_user, req.params.id as string, req.body.texte) })))
    .patch("/admin/fils/:id", admin, ValidateRequest(statutSchema), route(async (req, res) => res.json({ fil: await support.changerStatut(req.params.id as string, req.body.statut) })));

export { router as SupportRoutes };
