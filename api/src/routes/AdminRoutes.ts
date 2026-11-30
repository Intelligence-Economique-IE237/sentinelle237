import { Router, type NextFunction, type Response } from "express";
import { Role } from "@prisma/client";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import AdminStatsService from "../services/AdminStatsService";

const router = Router();
const authMiddleware = new Auth();
const statsService = new AdminStatsService();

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

export { router as AdminRoutes };
