import { Router, type NextFunction, type Response } from "express";
import { Role } from "@prisma/client";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import AdminStatsService from "../services/AdminStatsService";
import RecoService from "../services/RecoService";
import { MediaUpgradeService } from "../services/MediaUpgradeService";

const router = Router();
const authMiddleware = new Auth();
const statsService = new AdminStatsService();
const recoService = new RecoService();
const mediaService = new MediaUpgradeService();

router.get(
    "/stats",
    authMiddleware.verifyRoles([Role.admin]),
    async (_req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            res.status(200).json(await statsService.getStats());
        } catch (err) {
            next(err);
        }
    }
);

/** Images floues : rattrapage des images d'articles récents et des logos des sources (en arrière-plan). */
router.post(
    "/medias/ameliorer",
    authMiddleware.verifyRoles([Role.admin]),
    (_req: AuthRequest, res: Response) => {
        res.status(202).json(mediaService.lancer());
    }
);
router.get(
    "/medias/ameliorer",
    authMiddleware.verifyRoles([Role.admin]),
    (_req: AuthRequest, res: Response) => {
        res.status(200).json(mediaService.etat());
    }
);

/** Recommandation : statistiques de pilotage et entraînement à la demande. */
router.get(
    "/recommandation/stats",
    authMiddleware.verifyRoles([Role.admin]),
    async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            const jours = Math.min(90, Math.max(1, Number(req.query.jours) || 14));
            res.status(200).json(await recoService.adminStats(jours));
        } catch (err) {
            next(err);
        }
    }
);

router.post(
    "/recommandation/entrainer",
    authMiddleware.verifyRoles([Role.admin]),
    async (_req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            res.status(200).json(await recoService.adminTrain());
        } catch (err) {
            next(err);
        }
    }
);

export { router as AdminRoutes };
