import { Router, type NextFunction, type Request, type Response } from "express";
import RevueController from "../controllers/RevueController";
import ValidateRequest from "../middlewares/ValidateRequest";
import { uploadModele } from "../middlewares/upload";
import { genererRevueSchema } from "../validations/RevueValidations";
import { HttpException } from "../utils/HttpExceptions";
import { exigerPremium } from "../services/AbonnementService";

const router = Router();
const revueController = new RevueController();

/** Envoi d'un modèle : erreurs de multer traduites (taille, format). */
const recevoirModele = (req: Request, res: Response, next: NextFunction) =>
    uploadModele.single("fichier")(req, res, (err?: unknown) => {
        if (!err) return next();
        const code = (err as { code?: string }).code;
        next(
            new HttpException(
                400,
                code === "LIMIT_FILE_SIZE" ? "Le fichier dépasse 10 Mo." : err instanceof Error ? err.message : "Fichier refusé"
            )
        );
    });

router
    .post("/templates", exigerPremium, recevoirModele, revueController.uploadTemplate.bind(revueController))
    .get("/templates", revueController.getMesTemplates.bind(revueController))
    .delete("/templates/:id", revueController.supprimerTemplate.bind(revueController))
    .post("/generer", exigerPremium, ValidateRequest(genererRevueSchema), revueController.genererRevue.bind(revueController))
    .get("/", revueController.getMesRevues.bind(revueController))
    .get("/:id/telecharger", revueController.telecharger.bind(revueController));

export { router as RevueRoutes };
