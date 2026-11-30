import { Router } from "express";
import ArticleController from "../controllers/ArticleController";
import ValidateRequest from "../middlewares/ValidateRequest";
import { annotationSchema, favoriSchema, luSchema, reactionSchema, signauxSchema } from "../validations/ArticleValidations";

const router = Router();
const articleController = new ArticleController();

router
    .get("/favoris", articleController.getFavoris.bind(articleController))
    .get("/annotes", articleController.getAnnotes.bind(articleController))
    .post("/signaux", ValidateRequest(signauxSchema), articleController.addSignaux.bind(articleController))
    .get("/:id", articleController.getById.bind(articleController))
    .patch("/:id/reaction", ValidateRequest(reactionSchema), articleController.setReaction.bind(articleController))
    .patch("/:id/annotation", ValidateRequest(annotationSchema), articleController.setAnnotation.bind(articleController))
    .patch("/:id/favori", ValidateRequest(favoriSchema), articleController.setFavori.bind(articleController))
    .patch("/:id/lu", ValidateRequest(luSchema), articleController.setLu.bind(articleController));

export { router as ArticleRoutes };