import { Router } from "express";
import { Role } from "@prisma/client";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import Auth from "../middlewares/Auth";
import CauriController from "../controllers/CauriController";
import ValidateRequest from "../middlewares/ValidateRequest";
import { demanderNoteSchema } from "../validations/CauriValidations";
import { exigerPremium } from "../services/AbonnementService";

const router = Router();
const cauri = new CauriController();
const auth = new Auth();

/** 20 demandes par heure et par compte : chaque note occupe le serveur plusieurs minutes. */
const limiteDemandes = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req as { user?: { id_user: string } }).user?.id_user ?? ipKeyGenerator(req.ip ?? ""),
    message: { message: "Trop de notes demandées en une heure. Réessaie un peu plus tard." },
});

router
    .get("/etat", cauri.etat)
    .get("/admin/etat", auth.verifyRoles([Role.admin]), cauri.etatAdmin)
    .post("/notes", exigerPremium, limiteDemandes, ValidateRequest(demanderNoteSchema), cauri.demander)
    .get("/notes", cauri.lister)
    .get("/notes/:id", cauri.une)
    .get("/notes/:id/telecharger", cauri.telecharger)
    .delete("/notes/:id", cauri.supprimer);

export { router as CauriRoutes };
