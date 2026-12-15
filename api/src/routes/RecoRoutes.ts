import { Router, type NextFunction, type Response } from "express";
import { z } from "zod";
import type { AuthRequest } from "../middlewares/Auth";
import RecoService from "../services/RecoService";
import { HttpException, HttpValidationExceptions } from "../utils/HttpExceptions";

const router = Router();
const recoService = new RecoService();

const pageSchema = z.object({
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
});

/** Fil « Pour toi » personnalisé (repli chronologique automatique). */
router.get("/", async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        if (!req.user) throw new HttpException(401, "Unauthorized");
        const parsed = pageSchema.safeParse(req.query);
        if (!parsed.success) throw new HttpValidationExceptions(parsed.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`));
        res.status(200).json(await recoService.getPourToi(req.user.id_user, parsed.data.page, parsed.data.limit));
    } catch (err) {
        next(err);
    }
});

const CATEGORIES = [
    "politique", "economie", "societe", "securite", "sport", "sante", "technologie", "environnement", "culture", "international",
] as const;
const tendancesSchema = pageSchema.extend({ categorie: z.enum(CATEGORIES).optional() });

/** Tendances : articles qui font le plus réagir ces derniers jours (onglet Tendances, catégories d'Explorer). */
router.get("/tendances", async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        if (!req.user) throw new HttpException(401, "Unauthorized");
        const parsed = tendancesSchema.safeParse(req.query);
        if (!parsed.success) throw new HttpValidationExceptions(parsed.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`));
        const { page, limit, categorie } = parsed.data;
        res.status(200).json(await recoService.tendances(req.user.id_user, page, limit, categorie, categorie ? 14 : 3));
    } catch (err) {
        next(err);
    }
});

/** Sujets les plus couverts sur 7 jours (bulles de l'écran Explorer). */
router.get("/sujets", async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        if (!req.user) throw new HttpException(401, "Unauthorized");
        res.status(200).json({ sujets: await recoService.sujets(req.user.id_user) });
    } catch (err) {
        next(err);
    }
});

/** « Réinitialiser mes préférences » : le fil repart de zéro. */
router.post("/reinitialiser", async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        if (!req.user) throw new HttpException(401, "Unauthorized");
        res.status(200).json(await recoService.resetPreferences(req.user.id_user));
    } catch (err) {
        next(err);
    }
});

export { router as RecoRoutes };
