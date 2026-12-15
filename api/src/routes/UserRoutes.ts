import { Router } from "express";
import { Role } from "@prisma/client";
import UserController from "../controllers/UserController";
import ValidateRequest from "../middlewares/ValidateRequest";
import { updateOnboardingSchema, updateProfileSchema, updateUserByAdminSchema } from "../validations/UserValidations";
import Auth from "../middlewares/Auth";
import { uploadAvatar } from "../middlewares/upload";
import { HttpException } from "../utils/HttpExceptions";
import type { NextFunction, Request, Response } from "express";

const userController = new UserController();
const authMiddleware = new Auth();
const router = Router();


router
    .get("/me", userController.getMe.bind(userController))
    .patch(
        "/me",
        ValidateRequest(updateProfileSchema),
        userController.updateMe.bind(userController)
    )
    .patch(
        "/me/onboarding",
        ValidateRequest(updateOnboardingSchema),
        userController.updateOnboarding.bind(userController)
    )
    .post(
        "/me/avatar",
        (req: Request, res: Response, next: NextFunction) =>
            uploadAvatar.single("photo")(req, res, (err?: unknown) => {
                if (!err) return next();
                const code = (err as { code?: string }).code;
                next(
                    new HttpException(
                        400,
                        code === "LIMIT_FILE_SIZE" ? "La photo dépasse 10 Mo." : err instanceof Error ? err.message : "Photo refusée"
                    )
                );
            }),
        userController.setAvatar.bind(userController)
    )
    .delete("/me/avatar", userController.deleteAvatar.bind(userController))
    .delete("/me", userController.deleteMe.bind(userController));

router
    .get("/", authMiddleware.verifyRoles([Role.admin]), userController.getAll.bind(userController))
    .get("/:id", authMiddleware.verifyRoles([Role.admin]), userController.getById.bind(userController))
    .patch(
        "/:id",
        authMiddleware.verifyRoles([Role.admin]),
        ValidateRequest(updateUserByAdminSchema),
        userController.updateByAdmin.bind(userController)
    )
    .delete("/:id", authMiddleware.verifyRoles([Role.admin]), userController.delete.bind(userController));

export { router as UserRoutes };