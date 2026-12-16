import { Router } from "express";
import { Role } from "@prisma/client";
import FluxController from "../controllers/FluxController";
import ValidateRequest from "../middlewares/ValidateRequest";
import { createFluxAdminSchema, createFluxSchema, epingleSchema, updateFluxByAdminSchema } from "../validations/FluxValidations";
import Auth from "../middlewares/Auth";
import { uploadLogo } from "../middlewares/upload";
import { HttpException } from "../utils/HttpExceptions";

const router = Router();
const fluxController = new FluxController();
const authMiddleware = new Auth();

router
  .get("/admin/all", authMiddleware.verifyRoles([Role.admin]), fluxController.getAllForAdmin.bind(fluxController))
  .post(
    "/admin",
    authMiddleware.verifyRoles([Role.admin]),
    ValidateRequest(createFluxAdminSchema),
    fluxController.createByAdmin.bind(fluxController)
  )
  .post("/admin/:id/refresh", authMiddleware.verifyRoles([Role.admin]), fluxController.refreshByAdmin.bind(fluxController))
  .delete("/admin/:id", authMiddleware.verifyRoles([Role.admin]), fluxController.deleteByAdmin.bind(fluxController))
  .patch(
    "/admin/:id",
    authMiddleware.verifyRoles([Role.admin]),
    ValidateRequest(updateFluxByAdminSchema),
    fluxController.updateByAdmin.bind(fluxController)
  )
  .post(
    "/admin/:id/logo",
    authMiddleware.verifyRoles([Role.admin]),
    (req, res, next) =>
      uploadLogo.single("logo")(req, res, (err: unknown) => {
        if (!err) return next();
        const code = (err as { code?: string }).code;
        next(new HttpException(400, code === "LIMIT_FILE_SIZE" ? "Logo trop lourd (1 Mo maximum)" : (err as Error).message));
      }),
    fluxController.uploadLogo.bind(fluxController)
  )
  .get("/suggestions", fluxController.getSuggestions.bind(fluxController))
  .post("/", ValidateRequest(createFluxSchema), fluxController.create.bind(fluxController))
  .get("/", fluxController.getMine.bind(fluxController))
  .post("/:id/subscribe", fluxController.quickSubscribe.bind(fluxController))
  .post("/:id/refresh", fluxController.refresh.bind(fluxController))
  .get("/:id/articles", fluxController.getArticles.bind(fluxController))
  .get("/:id", fluxController.getById.bind(fluxController))
  .delete("/:id", fluxController.unsubscribe.bind(fluxController))
  .patch("/:id/epingle", ValidateRequest(epingleSchema), fluxController.setEpingle.bind(fluxController));

export { router as FluxRoutes };