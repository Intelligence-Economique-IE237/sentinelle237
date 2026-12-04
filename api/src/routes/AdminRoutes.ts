import { Router, type NextFunction, type Response } from "express";
import { Role } from "@prisma/client";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import AdminStatsService from "../services/AdminStatsService";
import RecoService from "../services/RecoService";

const router = Router();
const authMiddleware = new Auth();
const statsService = new AdminStatsService();
const recoService = new RecoService();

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
