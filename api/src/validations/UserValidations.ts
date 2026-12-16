import { Role, Offre } from "@prisma/client";
import { isRecoveryCodeFormat } from "../utils/recoveryCodes";
import { z } from "zod";

/** Règles de mot de passe, identiques à celles affichées dans l'app. */
export const passwordSchema = z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(200, "Mot de passe trop long")
    .regex(/[a-z]/, "Le mot de passe doit contenir au moins une minuscule")
    .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une majuscule")
    .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre");

export const registerUserSchema = z.object({
    pseudo: z.string().min(3, "Doit contenir au moins 3 caractères"),
    mail: z.string().email("Email invalide"),
    password: z.string().min(8, "8 caractères minimum"),
    pays: z.string().min(1, "Le pays est requis"),
    ville: z.string().min(1, "La ville est requise"),
});
export type RegisterUserInput = z.infer<typeof registerUserSchema>;

/* ---------------- Inscription en 3 temps : e-mail → code → compte ---------------- */

const mailSchema = z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(254);

export const signupCodeSchema = z.object({ mail: mailSchema });
export type SignupCodeInput = z.infer<typeof signupCodeSchema>;

export const signupVerifySchema = z.object({
    mail: mailSchema,
    code: z.string().regex(/^\d{6}$/, "Le code contient 6 chiffres"),
});
export type SignupVerifyInput = z.infer<typeof signupVerifySchema>;

export const signupCompleteSchema = z.object({
    signupToken: z.string().min(1),
    pseudo: z.string().trim().min(3, "3 caractères minimum").max(40, "40 caractères maximum"),
    password: passwordSchema,
    pays: z.string().trim().min(1, "Le pays est requis").max(80),
    region: z.string().trim().max(80).optional(),
    ville: z.string().trim().min(1, "La ville est requise").max(80),
});
export type SignupCompleteInput = z.infer<typeof signupCompleteSchema>;

export const loginUserSchema = z.object({
    mail: z.string().email("Email invalide"),
    password: z.string().min(1, "Mot de passe requis"),
});
export type LoginUserInput = z.infer<typeof loginUserSchema>;

const codeOuRecuperationSchema = z
  .string()
  .refine((v) => /^\d{6}$/.test(v) || isRecoveryCodeFormat(v), {
    message: "Code TOTP à 6 chiffres ou code de récupération au format XXXX-XXXX",
  });

export const verifyTotpLoginSchema = z.object({
  tempToken: z.string().min(1),
  code: codeOuRecuperationSchema,
});
export type VerifyTotpLoginInput = z.infer<typeof verifyTotpLoginSchema>;


export const verifyEmailSchema = z.object({
    token: z.string().min(1, "Token requis"),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({
    mail: z.string().email("Email invalide"),
});
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

export const updateProfileSchema = z
    .object({
        pseudo: z.string().min(3).optional(),
        pays: z.string().min(1).optional(),
        region: z.string().max(80).nullable().optional(),
        ville: z.string().min(1).optional(),
        fonction: z.string().trim().max(80).nullable().optional(),
        organisation: z.string().trim().max(120).nullable().optional(),
        // Typographie des revues et notes (clés de services/modeles/polices.ts)
        police_titres: z.enum(["tangerine", "eb-garamond", "outfit", "source-sans-3"]).optional(),
        police_texte: z.enum(["eb-garamond", "outfit", "source-sans-3"]).optional(),
        currentPassword: z.string().min(1).optional(),
        newPassword: passwordSchema.optional(),
    })
    .refine((data) => !data.newPassword || !!data.currentPassword, {
        message: "Le mot de passe actuel est requis pour changer le mot de passe",
        path: ["currentPassword"],
    });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

// Parcours d'accueil / visite guidée : true = terminé, false = à refaire
export const updateOnboardingSchema = z
    .object({
        onboarding: z.boolean().optional(),
        tutoriel: z.boolean().optional(),
    })
    .refine((d) => d.onboarding !== undefined || d.tutoriel !== undefined, {
        message: "Indique onboarding et/ou tutoriel",
    });
export type UpdateOnboardingInput = z.infer<typeof updateOnboardingSchema>;

export const updateUserByAdminSchema = z.object({
    pseudo: z.string().min(3).optional(),
    pays: z.string().min(1).optional(),
    ville: z.string().min(1).optional(),
    role: z.nativeEnum(Role).optional(),
    activated: z.boolean().optional(),
    verified: z.boolean().optional(),
    offre: z.nativeEnum(Offre).optional(),
});
export type UpdateUserByAdminInput = z.infer<typeof updateUserByAdminSchema>;

export const enableTotpConfirmSchema = z.object({
    code: z.string().length(6, "Le code doit contenir 6 chiffres"),
});

export const disableTotpSchema = z.object({
    code: z.string().length(6, "Le code doit contenir 6 chiffres"),
});

export const forgotPasswordSchema = z.object({
  mail: z.string().email("Email invalide"),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token requis"),
  newPassword: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

const booleanQueryParam = z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional();

export const listUsersQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    role: z.nativeEnum(Role).optional(),
    offre: z.nativeEnum(Offre).optional(),
    activated: booleanQueryParam,
    verified: booleanQueryParam,
    search: z.string().min(1).optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;