import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";
import type { Request, Response, NextFunction } from "express";
import { HttpException } from "../utils/HttpExceptions";

/**
 * Limites anti-abus des routes d'authentification.
 *
 * Au Cameroun, beaucoup d'abonnés mobiles partagent la même adresse IP publique (NAT des opérateurs),
 * et un proxy (Coolify, Cloudflare…) peut aussi regrouper les visiteurs. Une limite stricte par IP
 * bloquait donc des personnes dès leur première tentative, à cause des essais des autres.
 * On limite désormais surtout PAR COMPTE (adresse e-mail), avec une limite par IP beaucoup plus large
 * qui ne sert qu'à freiner les attaques massives.
 */

const WINDOW_15_MIN = 15 * 60 * 1000;

/** Message avec le délai réel avant de pouvoir réessayer. */
function handler(message: string) {
    return (req: Request, _res: Response, next: NextFunction) => {
        const reset = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
        const minutes = reset ? Math.max(1, Math.ceil((reset.getTime() - Date.now()) / 60000)) : 15;
        next(new HttpException(429, `${message} Réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.`));
    };
}

/** Clé = adresse IP réelle (IPv6 regroupée par sous-réseau, comme le recommande express-rate-limit). */
const byIp = (req: Request) => ipKeyGenerator(req.ip ?? "inconnue");

/** Clé = adresse e-mail du corps de la requête (normalisée), sinon l'IP. */
const byMail = (req: Request) => {
    const mail = typeof req.body?.mail === "string" ? req.body.mail.trim().toLowerCase() : "";
    return mail ? `mail:${mail}` : `ip:${byIp(req)}`;
};

const common: Partial<Options> = {
    windowMs: WINDOW_15_MIN,
    standardHeaders: "draft-8",
    legacyHeaders: false,
};

/* ------------------------------ Connexion ------------------------------ */

/** 5 échecs par compte sur 15 min (les connexions réussies ne comptent pas). */
export const loginAccountLimiter = rateLimit({
    ...common,
    limit: 5,
    skipSuccessfulRequests: true,
    keyGenerator: byMail,
    handler: handler("Trop de tentatives de connexion sur ce compte."),
});

/** Garde-fou par IP, large pour ne pas gêner les réseaux partagés. */
export const loginIpLimiter = rateLimit({
    ...common,
    limit: 60,
    skipSuccessfulRequests: true,
    keyGenerator: byIp,
    handler: handler("Trop de tentatives de connexion depuis ce réseau."),
});

/** Code de double authentification : par connexion en cours (jeton temporaire), sinon par IP. */
export const totpLimiter = rateLimit({
    ...common,
    limit: 8,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
        typeof req.body?.tempToken === "string" && req.body.tempToken
            ? `totp:${req.body.tempToken.slice(-32)}`
            : `ip:${byIp(req)}`,
    handler: handler("Trop de codes incorrects."),
});

/* ------------------------------ Inscription ------------------------------ */

export const registerLimiter = rateLimit({
    ...common,
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: byIp,
    handler: handler("Trop d’inscriptions depuis ce réseau."),
});

/* -------------------------- Mot de passe oublié -------------------------- */

/** 3 demandes par adresse e-mail sur 15 min. */
export const forgotPasswordAccountLimiter = rateLimit({
    ...common,
    limit: 3,
    keyGenerator: byMail,
    handler: handler("Plusieurs liens ont déjà été envoyés à cette adresse."),
});

/** Garde-fou par IP. */
export const forgotPasswordIpLimiter = rateLimit({
    ...common,
    limit: 30,
    keyGenerator: byIp,
    handler: handler("Trop de demandes depuis ce réseau."),
});

/** Choix du nouveau mot de passe : garde-fou par IP. */
export const resetPasswordLimiter = rateLimit({
    ...common,
    limit: 30,
    keyGenerator: byIp,
    handler: handler("Trop de tentatives."),
});

/** Renvoi du mail de vérification : 3 par adresse sur 15 min. */
export const resendVerificationLimiter = rateLimit({
    ...common,
    limit: 3,
    keyGenerator: byMail,
    handler: handler("Plusieurs e-mails ont déjà été envoyés à cette adresse."),
});

/* ------------------------- Inscription par code ------------------------- */

/** Envoi du code : 5 par adresse sur 15 min (le délai de 60 s entre deux envois est géré par le service). */
export const signupCodeLimiter = rateLimit({
    ...common,
    limit: 5,
    keyGenerator: byMail,
    handler: handler("Plusieurs codes ont déjà été envoyés à cette adresse."),
});

/** Envoi du code : 40 par IP et par heure, contre les envois en masse. */
export const signupCodeIpLimiter = rateLimit({
    ...common,
    windowMs: 60 * 60 * 1000,
    limit: 40,
    keyGenerator: byIp,
    handler: handler("Trop de demandes depuis ce réseau."),
});

/** Vérification du code : 15 essais par adresse sur 15 min (5 par code, voir AuthService). */
export const signupVerifyLimiter = rateLimit({
    ...common,
    limit: 15,
    keyGenerator: byMail,
    handler: handler("Trop d’essais."),
});
