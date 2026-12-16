import nodemailer from "nodemailer";
import { getFrontendUrl } from "../utils/frontendUrl";
import dotenv from "dotenv";

dotenv.config();

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, APP_URL, APP_NAME } =
    process.env as { [key: string]: string };

export class MailService {
    private transporter;

    constructor() {
        if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
            throw new Error("[MailService]: configuration SMTP incomplète — vérifie SMTP_HOST/PORT/USER/PASS");
        }
        this.transporter = nodemailer.createTransport({
            host: SMTP_HOST,
            port: Number(SMTP_PORT),
            secure: Number(SMTP_PORT) === 465,
            auth: { user: SMTP_USER, pass: SMTP_PASS },
            tls: {
                servername: "mail.iecameroun.cm",
            },
        });
    }

    async sendVerificationEmail(to: string, pseudo: string, rawToken: string) {
        const link = `${APP_URL}/api/auth/verify-email?token=${rawToken}`;
        await this.transporter.sendMail({
            from: MAIL_FROM,
            to,
            subject: `${APP_NAME} - Vérification de votre email`,
            html: `
        <!DOCTYPE html>
        <html lang="fr">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Vérifiez votre adresse email</title>
        </head>
        <body style="margin:0;padding:40px 0;background-color:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">

          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="center">

                <table width="560" cellpadding="0" cellspacing="0" border="0"
                  style="background-color:#6C6FF5;border-radius:20px;overflow:hidden;">
                  <tr>
                    <td style="padding: 28px 32px 20px 32px;">
                      <p style="margin:0;font-size:17px;font-weight:700;color:#FFFFFF;letter-spacing:-0.2px;">
                        ✦ &nbsp;Sentinelle 237
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 0 12px;">
                      <table width="100%" cellpadding="0" cellspacing="0" border="0"
                        style="background:#FFFFFF;border-radius:14px;overflow:hidden;">
                        <tr>
                          <td style="padding: 44px 40px 40px 40px;">

                            <h1 style="margin:0 0 20px 0;font-size:46px;font-weight:800;line-height:1.08;color:#0F0F0F;letter-spacing:-1.5px;">
                              Vérifiez votre adresse email.
                            </h1>

                            <hr style="border:none;border-top:1px solid #E5E7EB;margin:0 0 24px 0;">

                            <p style="margin:0 0 28px 0;font-size:15px;line-height:1.65;color:#6B7280;">
                              Bienvenue sur Sentinelle&nbsp;237&nbsp;! Cliquez sur le bouton
                              ci-dessous pour vérifier votre adresse email et activer votre
                              compte. Ce lien expire dans <strong style="color:#374151;">15&nbsp;minutes</strong>.
                            </p>

                            <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:28px;">
                              <tr>
                                <td style="border-radius:100px;background:#6C6FF5;">
                                  <a href="${link}"
                                     style="display:inline-block;padding:15px 36px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:100px;">
                                    Vérifier mon adresse email
                                  </a>
                                </td>
                              </tr>
                            </table>

                            <p style="margin:0 0 6px 0;font-size:13.5px;color:#9CA3AF;">
                              Si le bouton ne fonctionne pas, collez ce lien dans votre navigateur&nbsp;:
                            </p>
                            <p style="margin:0 0 28px 0;font-size:12.5px;word-break:break-all;">
                              <a href="${link}" style="color:#6C6FF5;text-decoration:underline;">${link}</a>
                            </p>

                            <p style="margin:0;font-size:13.5px;line-height:1.65;color:#6B7280;">
                              Si vous n'avez pas créé de compte sur Sentinelle&nbsp;237 ou si vous
                              pensez qu'il y a une erreur, contactez-nous à
                              <a href="mailto:contact@iecameroun.cm"
                                 style="color:#0F0F0F;font-weight:700;text-decoration:underline;">
                                contact@iecameroun.cm
                              </a>.
                              Nous sommes là pour vous aider&nbsp;!
                            </p>

                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 10px 12px 12px 12px;">
                      <table width="100%" cellpadding="0" cellspacing="0" border="0"
                        style="background:#FFFFFF;border-radius:14px;overflow:hidden;">
                        <tr>
                          <td align="center" style="padding: 20px 40px;">
                            <a href="https://sentinelle237.iecameroun.cm"
                               style="font-size:13.5px;color:#6C6FF5;text-decoration:underline;font-weight:600;margin:0 12px;">
                              Sentinelle 237
                            </a>
                            <a href="https://iecameroun.cm"
                               style="font-size:13.5px;color:#6C6FF5;text-decoration:underline;font-weight:600;margin:0 12px;">
                              IE237
                            </a>
                            <a href="mailto:contact@iecameroun.cm"
                               style="font-size:13.5px;color:#6C6FF5;text-decoration:underline;font-weight:600;margin:0 12px;">
                              Contact
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td align="center" style="padding: 18px 32px 24px 32px;">
                      <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.65);">
                        Envoyé avec ❤️ par l'équipe Sentinelle 237
                      </p>
                    </td>
                  </tr>

                </table>

              </td>
            </tr>
          </table>

        </body>
        </html>
      `,
        });
    }

    async sendAlerteDigest(to: string, motCle: string, items: { titre: string; lien: string }[]) {
  const listHtml = items
    .map(
      (item) =>
        `<li style="margin-bottom:12px;"><a href="${item.lien}" style="color:#6C6FF5;text-decoration:none;font-weight:600;">${item.titre}</a></li>`
    )
    .join("");

  const html = `<!DOCTYPE html>
    <html lang="fr">
    <head><meta charset="utf-8"></head>
    <body style="margin:0;padding:32px 0;background-color:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center">
          <table width="560" cellpadding="0" cellspacing="0" border="0" style="background:#FFFFFF;border-radius:14px;overflow:hidden;">
            <tr><td style="padding:28px 32px 8px 32px;">
              <p style="margin:0;font-size:15px;font-weight:700;color:#6C6FF5;">✦ Sentinelle 237 — Alerte</p>
            </td></tr>
            <tr><td style="padding:8px 32px 32px 32px;">
              <h2 style="margin:0 0 16px 0;font-size:22px;color:#0F0F0F;">Nouveaux résultats pour "${motCle}"</h2>
              <ul style="margin:0;padding-left:18px;font-size:14px;color:#374151;">
                ${listHtml}
              </ul>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>`;

  await this.transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject: `Sentinelle 237 - Nouveaux résultats pour "${motCle}"`,
    html,
  });
}
    async sendResetPasswordEmail(to: string, pseudo: string, rawToken: string, hours = 1) {
  // Page de l'app (front), pas de l'API : APP_URL désigne l'API
  const lien = `${getFrontendUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:40px 0;background-color:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" border="0" style="background-color:#6C6FF5;border-radius:20px;overflow:hidden;">
        <tr><td style="padding: 28px 32px 20px 32px;">
          <p style="margin:0;font-size:17px;font-weight:700;color:#FFFFFF;">✦ &nbsp;Sentinelle 237</p>
        </td></tr>
        <tr><td style="padding: 0 12px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFFFFF;border-radius:14px;overflow:hidden;">
            <tr><td style="padding: 44px 40px 40px 40px;">
              <h1 style="margin:0 0 20px 0;font-size:36px;font-weight:800;line-height:1.08;color:#0F0F0F;">
                Réinitialise ton mot de passe.
              </h1>
              <hr style="border:none;border-top:1px solid #E5E7EB;margin:0 0 24px 0;">
              <p style="margin:0 0 28px 0;font-size:15px;line-height:1.65;color:#6B7280;">
                Bonjour ${pseudo}, une demande de réinitialisation de mot de passe a été faite pour ton compte.
                Ce lien expire dans <strong style="color:#374151;">${hours > 1 ? `${hours} heures` : "1 heure"}</strong>.
              </p>
              <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:28px;">
                <tr><td style="border-radius:100px;background:#6C6FF5;">
                  <a href="${lien}" style="display:inline-block;padding:15px 36px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:100px;">
                    Choisir un nouveau mot de passe
                  </a>
                </td></tr>
              </table>
              <p style="margin:0;font-size:13.5px;line-height:1.65;color:#6B7280;">
                Si tu n'es pas à l'origine de cette demande, ignore simplement cet email —
                ton mot de passe actuel reste inchangé.
              </p>
            </td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding: 18px 32px 24px 32px;">
          <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.65);">Envoyé avec ❤️ par l'équipe Sentinelle 237</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await this.transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject: "Sentinelle 237 - Réinitialisation de mot de passe",
    html,
  });
}

    /* ------------------------- Gabarit V3 (sobre) ------------------------- */

    private v3Layout(titre: string, corps: string) {
        return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titre}</title></head>
<body style="margin:0;padding:32px 16px;background:#F3F3F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#15151C">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#FFFFFF;border-radius:16px">
<tr><td style="padding:32px 32px 8px"><p style="margin:0;font-size:17px;font-weight:600;color:#4B4BA4">Sentinelle237</p></td></tr>
<tr><td style="padding:16px 32px 32px">${corps}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;line-height:16px;color:#737377">Think-Do Tank Intelligence Economique 237 · Yaoundé</p>
</td></tr></table></body></html>`;
    }

    /** Code à 6 chiffres de l'inscription. */
    async sendSignupCodeEmail(to: string, code: string, minutes: number) {
        const corps = `
<h1 style="margin:0;font-size:22px;line-height:28px;font-weight:600">Ton code de vérification</h1>
<p style="margin:8px 0 24px;font-size:15px;line-height:20px;color:#505055">Saisis ce code dans Sentinelle237 pour confirmer ton adresse. Il reste valable ${minutes} minutes.</p>
<p style="margin:0;padding:16px 0;border-radius:12px;background:#E9E9F4;text-align:center;font-size:34px;line-height:41px;font-weight:600;letter-spacing:10px;color:#15151C">${code}</p>
<p style="margin:24px 0 0;font-size:13px;line-height:18px;color:#737377">Tu n’as pas demandé ce code ? Ignore cet e-mail : aucun compte ne sera créé.</p>`;
        await this.transporter.sendMail({
            from: MAIL_FROM,
            to,
            subject: `${code} est ton code Sentinelle237`,
            text: `Ton code de vérification Sentinelle237 : ${code}\nIl reste valable ${minutes} minutes.\nTu n'as pas demandé ce code ? Ignore cet e-mail.`,
            html: this.v3Layout("Ton code de vérification", corps),
        });
    }

    /** Quelqu'un a voulu créer un compte avec une adresse déjà inscrite. */
    async sendAccountExistsEmail(to: string, pseudo: string) {
        const lien = `${getFrontendUrl()}/login`;
        const reset = `${getFrontendUrl()}/mot-de-passe-oublie`;
        const corps = `
<h1 style="margin:0;font-size:22px;line-height:28px;font-weight:600">Tu as déjà un compte</h1>
<p style="margin:8px 0 24px;font-size:15px;line-height:20px;color:#505055">Bonjour ${pseudo}, une inscription a été demandée avec cette adresse, mais un compte Sentinelle237 existe déjà.</p>
<p style="margin:0 0 12px"><a href="${lien}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#4B4BA4;color:#FFFFFF;font-size:17px;font-weight:600;text-decoration:none">Se connecter</a></p>
<p style="margin:0;font-size:15px;line-height:20px"><a href="${reset}" style="color:#4B4BA4;text-decoration:none;font-weight:500">Mot de passe oublié ?</a></p>
<p style="margin:24px 0 0;font-size:13px;line-height:18px;color:#737377">Ce n’était pas toi ? Tu peux ignorer cet e-mail, ton compte n’a pas changé.</p>`;
        await this.transporter.sendMail({
            from: MAIL_FROM,
            to,
            subject: "Tu as déjà un compte Sentinelle237",
            text: `Bonjour ${pseudo}, un compte Sentinelle237 existe déjà avec cette adresse. Connecte-toi : ${lien}`,
            html: this.v3Layout("Tu as déjà un compte", corps),
        });
    }

    /** Annonce de l'équipe Sentinelle237 (envoyée depuis l'admin). */
    async sendAnnonceEmail(to: string, pseudo: string, titre: string, message: string, lien: string | null) {
        const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const paragraphes = message
            .split(/\n{2,}/)
            .map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:22px;color:#505055">${echapper(p).replace(/\n/g, "<br>")}</p>`)
            .join("");
        const bouton = lien
            ? `<p style="margin:20px 0 0"><a href="${echapper(lien)}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#4B4BA4;color:#FFFFFF;font-size:15px;font-weight:600;text-decoration:none">Ouvrir Sentinelle237</a></p>`
            : "";
        const corps = `
<p style="margin:0 0 8px;font-size:15px;color:#505055">Bonjour ${echapper(pseudo)},</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:28px;font-weight:600">${echapper(titre)}</h1>
${paragraphes}${bouton}
<p style="margin:24px 0 0;font-size:13px;line-height:18px;color:#737377">Tu reçois ce message parce que tu as un compte Sentinelle237.</p>`;
        await this.transporter.sendMail({
            from: MAIL_FROM,
            to,
            subject: titre,
            text: `Bonjour ${pseudo},\n\n${titre}\n\n${message}${lien ? `\n\n${lien}` : ""}`,
            html: this.v3Layout(titre, corps),
        });
    }
}
