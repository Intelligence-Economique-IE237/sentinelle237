import { Router } from "express";
import AuthController from "../controllers/AuthController";
import ValidateRequest from "../middlewares/ValidateRequest";
import {
    forgotPasswordAccountLimiter,
    forgotPasswordIpLimiter,
    loginAccountLimiter,
    loginIpLimiter,
    registerLimiter,
    resendVerificationLimiter,
    resetPasswordLimiter,
    signupCodeIpLimiter,
    signupCodeLimiter,
    signupVerifyLimiter,
    totpLimiter,
} from "../middlewares/RateLimiter";
import {
    forgotPasswordSchema,
    resetPasswordSchema,
    signupCodeSchema,
    signupCompleteSchema,
    signupVerifySchema,
} from "../validations/UserValidations";
import {
    loginUserSchema,
    registerUserSchema,
    verifyTotpLoginSchema,
    resendVerificationSchema,
} from "../validations/UserValidations";

const router = Router();
const authController = new AuthController();

router
    // Inscription V3 : code à 6 chiffres par e-mail
    .post(
        "/signup/code",
        signupCodeIpLimiter,
        ValidateRequest(signupCodeSchema),
        signupCodeLimiter,
        authController.signupSendCode.bind(authController)
    )
    .post(
        "/signup/verifier",
        ValidateRequest(signupVerifySchema),
        signupVerifyLimiter,
        authController.signupVerifyCode.bind(authController)
    )
    .post(
        "/signup/terminer",
        registerLimiter,
        ValidateRequest(signupCompleteSchema),
        authController.signupComplete.bind(authController)
    )
    .post(
        "/register",
        registerLimiter,
        ValidateRequest(registerUserSchema),
        authController.register.bind(authController)
    )
    .get("/verify-email", authController.verifyEmail.bind(authController))
    .post(
        "/resend-verification",
        resendVerificationLimiter,
        ValidateRequest(resendVerificationSchema),
        authController.resendVerification.bind(authController)
    )
    .post(
        "/login",
        loginIpLimiter,
        loginAccountLimiter,
        ValidateRequest(loginUserSchema),
        authController.login.bind(authController)
    )
    .post(
        "/login/totp",
        totpLimiter,
        ValidateRequest(verifyTotpLoginSchema),
        authController.verifyTotpLogin.bind(authController)
    )
    .post("/refresh", authController.refresh.bind(authController))
    .post(
        "/forgot-password",
        forgotPasswordIpLimiter,
        forgotPasswordAccountLimiter,
        ValidateRequest(forgotPasswordSchema),
        authController.forgotPassword.bind(authController)
    )
    .post(
        "/reset-password",
        resetPasswordLimiter,
        ValidateRequest(resetPasswordSchema),
        authController.resetPassword.bind(authController)
    )
    .post("/logout", authController.logout.bind(authController));

export { router as AuthRoutes };