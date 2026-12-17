import bcrypt from "bcrypt";
import { randomInt } from "crypto";
import { db } from "../config/db";
import { Role } from "@prisma/client";
import UserService from "./UserService";
import { JwtService, type AuthTokens } from "./JwtService";
import { MailService } from "./MailService";
import { TotpService } from "./TotpService";
import TotpAuthService from "./TotpAuthService";
import { generateRawToken, hashToken } from "../utils/crypto";
import { HttpException } from "../utils/HttpExceptions";
import type {
    LoginUserInput,
    RegisterUserInput,
    SignupCompleteInput,
    VerifyTotpLoginInput,
} from "../validations/UserValidations";
import dotenv from "dotenv";
import { AbonnementService } from "./AbonnementService";

const abonnementService = new AbonnementService();

dotenv.config();

const { REFRESH_TOKEN_SECRET, TOTP_PENDING_TOKEN_SECRET, EMAIL_TOKEN_EXPIRY_HOURS } =
    process.env as { [key: string]: string };

const userService = new UserService();
const jwtService = new JwtService();
const mailService = new MailService();
const totpService = new TotpService();
const totpAuthService = new TotpAuthService();

export default class AuthService {
    private readonly userService: UserService;
    private readonly jwtService: JwtService;
    private readonly mailService: MailService;
    private readonly totpService: TotpService;

    constructor() {
        this.userService = userService;
        this.jwtService = jwtService;
        this.mailService = mailService;
        this.totpService = totpService;
    }

    private buildPayload(user: { id_user: string; mail: string; role: Role }) {
        return { id_user: user.id_user, mail: user.mail, role: user.role };
    }

    /* ------------------------------------------------------------------ */
    /* Inscription par code : e-mail → code à 6 chiffres → nom, mot de passe, zone */
    /* ------------------------------------------------------------------ */

    static readonly CODE_TTL_MIN = 15;
    static readonly CODE_RESEND_S = 60;
    static readonly CODE_MAX_ATTEMPTS = 5;

    private hashCode(mail: string, code: string) {
        return hashToken(`${mail}:${code}`);
    }

    /**
     * Envoie un code à 6 chiffres. La réponse est la même que l'adresse ait déjà un compte ou non :
     * dans ce cas, on prévient par e-mail au lieu d'envoyer un code (on ne révèle pas les inscrits).
     * Renvoie le délai d'attente avant un nouvel envoi, en secondes.
     */
    async signupSendCode(mail: string): Promise<{ renvoiDans: number }> {
        const existing = await db.signupCode.findUnique({ where: { mail } });
        if (existing) {
            const attente = AuthService.CODE_RESEND_S - Math.floor((Date.now() - existing.sent_at.getTime()) / 1000);
            if (attente > 0) {
                throw new HttpException(429, `Attends ${attente} seconde${attente > 1 ? "s" : ""} avant de redemander un code.`);
            }
        }

        const user = await this.userService.getByKey("mail", mail);
        const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
        // Pour un compte existant, on enregistre un code inutilisable : même délai, même réponse
        await db.signupCode.upsert({
            where: { mail },
            create: {
                mail,
                code_hash: user ? "compte-existant" : this.hashCode(mail, code),
                expires_at: new Date(Date.now() + AuthService.CODE_TTL_MIN * 60_000),
            },
            update: {
                code_hash: user ? "compte-existant" : this.hashCode(mail, code),
                expires_at: new Date(Date.now() + AuthService.CODE_TTL_MIN * 60_000),
                attempts: 0,
                sent_at: new Date(),
            },
        });

        const envoi = user
            ? this.mailService.sendAccountExistsEmail(mail, user.pseudo)
            : this.mailService.sendSignupCodeEmail(mail, code, AuthService.CODE_TTL_MIN);
        await envoi.catch((err) => {
            console.error("[signup] envoi de l'e-mail impossible :", err instanceof Error ? err.message : err);
            throw new HttpException(502, "L’e-mail n’a pas pu partir. Réessaie dans un instant.");
        });

        return { renvoiDans: AuthService.CODE_RESEND_S };
    }

    /** Vérifie le code ; renvoie un jeton d'inscription valable 30 minutes. */
    async signupVerifyCode(mail: string, code: string): Promise<{ signupToken: string }> {
        const row = await db.signupCode.findUnique({ where: { mail } });
        if (!row || row.expires_at < new Date()) {
            throw new HttpException(400, "Ce code a expiré. Demande un nouveau code.");
        }
        if (row.attempts >= AuthService.CODE_MAX_ATTEMPTS) {
            throw new HttpException(429, "Trop d’essais avec ce code. Demande un nouveau code.");
        }
        if (row.code_hash !== this.hashCode(mail, code)) {
            await db.signupCode.update({ where: { mail }, data: { attempts: { increment: 1 } } });
            const reste = AuthService.CODE_MAX_ATTEMPTS - row.attempts - 1;
            throw new HttpException(
                400,
                reste > 0 ? `Code incorrect. Encore ${reste} essai${reste > 1 ? "s" : ""}.` : "Code incorrect. Demande un nouveau code."
            );
        }

        await db.signupCode.delete({ where: { mail } });
        const signupToken = this.jwtService.sign({ mail, purpose: "signup" }, TOTP_PENDING_TOKEN_SECRET, { expiresIn: "30m" });
        return { signupToken };
    }

    /** Crée le compte (adresse déjà vérifiée) et ouvre la session. */
    async signupComplete(
        data: SignupCompleteInput
    ): Promise<AuthTokens & { user: ReturnType<UserService["sanitize"]> }> {
        let decoded: Record<string, unknown>;
        try {
            decoded = (await this.jwtService.verify(data.signupToken, TOTP_PENDING_TOKEN_SECRET)) as Record<string, unknown>;
        } catch {
            throw new HttpException(400, "Ta vérification a expiré. Recommence l’inscription.");
        }
        if (decoded.purpose !== "signup" || typeof decoded.mail !== "string") throw new HttpException(403, "Forbidden");
        const mail = decoded.mail;

        if (await this.userService.getByKey("mail", mail)) {
            throw new HttpException(409, "Un compte existe déjà avec cette adresse. Connecte-toi.");
        }
        if (await this.userService.getByKey("pseudo", data.pseudo)) {
            throw new HttpException(409, "Ce nom est déjà utilisé. Ajoute une initiale, par exemple.");
        }

        const user = await this.userService.create({
            mail,
            pseudo: data.pseudo,
            password: data.password,
            pays: data.pays,
            region: data.region || null,
            ville: data.ville,
            verified: true,
            ...abonnementService.essaiPourNouveauCompte(),
        });

        const tokens = this.jwtService.genAuthTokens(this.buildPayload(user));
        return { ...tokens, user: this.userService.sanitize(user) };
    }

    async register(data: RegisterUserInput) {
        const rawToken = generateRawToken();
        const expiresAt = new Date(Date.now() + Number(EMAIL_TOKEN_EXPIRY_HOURS) * 60 * 60 * 1000);

        const user = await this.userService.create({
            ...data,
            ...abonnementService.essaiPourNouveauCompte(),
            token_verification: hashToken(rawToken),
            token_expiration: expiresAt,
        });

        await this.mailService.sendVerificationEmail(user.mail, user.pseudo, rawToken);
        return this.userService.sanitize(user);
    }

    async verifyEmail(rawToken: string) {
        const hashed = hashToken(rawToken);
        const user = await this.userService.getByKey("token_verification", hashed);
        if (!user) throw new HttpException(400, "Token invalide");
        if (!user.token_expiration || user.token_expiration < new Date()) {
            throw new HttpException(400, "Token expiré, veuillez redemander un email de vérification");
        }

        return await this.userService.updateRaw(user.id_user, {
            verified: true,
            token_verification: null,
            token_expiration: null,
        });
    }

    async resendVerification(mail: string) {
        const user = await this.userService.getByKey("mail", mail);
        if (!user) throw new HttpException(404, "Utilisateur introuvable");
        if (user.verified) throw new HttpException(400, "Email déjà vérifié");

        const rawToken = generateRawToken();
        const expiresAt = new Date(Date.now() + Number(EMAIL_TOKEN_EXPIRY_HOURS) * 60 * 60 * 1000);

        await this.userService.updateRaw(user.id_user, {
            token_verification: hashToken(rawToken),
            token_expiration: expiresAt,
        });

        await this.mailService.sendVerificationEmail(user.mail, user.pseudo, rawToken);
    }

    async login(
        data: LoginUserInput
        ): Promise<(AuthTokens & { user: ReturnType<UserService["sanitize"]> }) | { requiresTotp: true; tempToken: string }> {
        const user = await this.userService.getByKey("mail", data.mail);
        if (!user || !(await bcrypt.compare(data.password, user.password))) {
            throw new HttpException(400, "Identifiants invalides");
        }
        if (!user.activated) throw new HttpException(403, "Compte désactivé");
        if (!user.verified) throw new HttpException(403, "Veuillez vérifier votre email avant de vous connecter");

        if (user.totp_enabled) {
            const tempToken = this.jwtService.sign(
            { id_user: user.id_user, purpose: "totp-pending" },
            TOTP_PENDING_TOKEN_SECRET,
            { expiresIn: "5m" }
            );
            return { requiresTotp: true, tempToken };
        }

        const tokens = this.jwtService.genAuthTokens(this.buildPayload(user));
        return { ...tokens, user: this.userService.sanitize(user) };
    }

    async verifyTotpLogin(
        data: VerifyTotpLoginInput
        ): Promise<AuthTokens & { user: ReturnType<UserService["sanitize"]> }> {
        const decoded = await this.jwtService.verify(data.tempToken, TOTP_PENDING_TOKEN_SECRET);
        if (decoded.purpose !== "totp-pending") throw new HttpException(403, "Forbidden");

        const user = await this.userService.getById(decoded.id_user as string);
        if (!user.totp_enabled || !user.totp_secret) throw new HttpException(400, "TOTP non activé");

        const isValid = await totpAuthService.verifyCodeOrRecovery(user, data.code);
        if (!isValid) throw new HttpException(400, "Code TOTP invalide");

        const tokens = this.jwtService.genAuthTokens(this.buildPayload(user));
        return { ...tokens, user: this.userService.sanitize(user) };
    }

    async refresh(refreshToken: string): Promise<{ accessToken: string }> {
        if (!refreshToken) throw new HttpException(403, "Forbidden");
        const decoded = await this.jwtService.verify(refreshToken, REFRESH_TOKEN_SECRET);
        const user = await this.userService.getById(decoded.id_user as string);
        if (!user.activated) throw new HttpException(403, "Forbidden");
        // Session ouverte avant une réinitialisation du mot de passe : on la ferme
        const issuedAt = typeof decoded.iat === "number" ? decoded.iat : 0;
        if (user.password_changed_at && issuedAt < Math.floor(user.password_changed_at.getTime() / 1000)) {
            throw new HttpException(403, "Session expirée, reconnecte-toi");
        }

        const { accessToken } = this.jwtService.genAuthTokens(this.buildPayload(user));
        return { accessToken };
    }

    /**
     * Demande de réinitialisation. La réponse est toujours la même, que le compte existe ou non
     * (on ne révèle pas quelles adresses sont inscrites) ; l'e-mail part en arrière-plan.
     */
    async forgotPassword(mail: string) {
    const user = await this.userService.getByKey("mail", mail.trim());

    if (!user || !user.activated) return;

    const rawToken = generateRawToken();
    const hours = Number(process.env.RESET_PASSWORD_TOKEN_EXPIRY_HOURS || 1);
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);

    await this.userService.updateRaw(user.id_user, {
        token_reset_password: hashToken(rawToken),
        token_reset_password_expiration: expiresAt,
    });

    this.mailService.sendResetPasswordEmail(user.mail, user.pseudo, rawToken, hours).catch((err) => {
        console.error("[forgotPassword] envoi de l'e-mail impossible :", err instanceof Error ? err.message : err);
    });
    }

    async resetPassword(rawToken: string, newPassword: string) {
    const hashed = hashToken(rawToken);
    const user = await this.userService.getByKey("token_reset_password", hashed);

    if (!user) throw new HttpException(400, "Token invalide");
    if (!user.token_reset_password_expiration || user.token_reset_password_expiration < new Date()) {
        throw new HttpException(400, "Token expiré, refais une demande de réinitialisation");
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await this.userService.updateRaw(user.id_user, {
        password: hashedPassword,
        token_reset_password: null,
        token_reset_password_expiration: null,
        // Le lien a été reçu dans la boîte mail : l'adresse est vérifiée
        verified: true,
        // Déconnecte les sessions ouvertes avant la réinitialisation
        password_changed_at: new Date(),
    });
    }
}