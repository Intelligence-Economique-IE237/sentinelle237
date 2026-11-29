import { Router } from "express";
import rateLimit from "express-rate-limit";
import DueDiligenceController from "../controllers/DueDiligenceController";
import ValidateRequest from "../middlewares/ValidateRequest";
import {
  createEntiteSchema,
  createInvestigationSchema,
  createLienSchema,
  importerCandidatSchema,
  positionsSchema,
  updateEntiteSchema,
  updateInvestigationSchema,
  updateLienSchema,
} from "../validations/DueDiligenceValidations";

const router = Router();
const c = new DueDiligenceController();

// Les transformations interrogent des services externes payants : on limite les rafales
const limiteTransformations = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { errors: ["Trop de transformations en une minute, patiente un instant"] },
});

router
  .get("/disponibilites", c.disponibilites)
  .get("/investigations", c.listInvestigations)
  .post("/investigations", ValidateRequest(createInvestigationSchema), c.createInvestigation)
  .get("/investigations/:id", c.getInvestigation)
  .patch("/investigations/:id", ValidateRequest(updateInvestigationSchema), c.updateInvestigation)
  .delete("/investigations/:id", c.deleteInvestigation)
  .post("/investigations/:id/entites", ValidateRequest(createEntiteSchema), c.createEntite)
  .put("/investigations/:id/positions", ValidateRequest(positionsSchema), c.savePositions)
  .post("/investigations/:id/liens", ValidateRequest(createLienSchema), c.createLien)
  .patch("/entites/:id", ValidateRequest(updateEntiteSchema), c.updateEntite)
  .delete("/entites/:id", c.deleteEntite)
  .patch("/liens/:id", ValidateRequest(updateLienSchema), c.updateLien)
  .delete("/liens/:id", c.deleteLien);

router.use("/entites/:id/transformations", limiteTransformations);
router
  .post("/entites/:id/transformations/veille", c.veille)
  .post("/entites/:id/transformations/opensanctions/recherche", c.opensanctionsRecherche)
  .post("/entites/:id/transformations/opensanctions/importer", ValidateRequest(importerCandidatSchema), c.opensanctionsImporter)
  .post("/entites/:id/transformations/opensanctions/relations", c.opensanctionsRelations)
  .post("/entites/:id/transformations/opencorporates/recherche", c.opencorporatesRecherche)
  .post("/entites/:id/transformations/opencorporates/importer", ValidateRequest(importerCandidatSchema), c.opencorporatesImporter)
  .post("/entites/:id/transformations/opencorporates/dirigeants", c.opencorporatesDirigeants);

export { router as DueDiligenceRoutes };
