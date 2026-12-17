import nodemailer from "nodemailer";
import dotenv from "dotenv";
import {
    COULEURS as C,
    POLICE,
    bouton,
    coches,
    encart,
    esc,
    espace,
    etapes,
    image,
    interieur,
    lienApp,
    logo,
    page,
    paragraphe,
    separateur,
    texteEnParagraphes,
    titre,
} from "./mail/gabarit";

dotenv.config();

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, APP_URL } = process.env as { [key: string]: string };

/** Bloc de contenu d'une annonce envoyée par e-mail. */
export type BlocEmail =
    | { type: "texte"; texte: string }
    | { type: "image"; url: string; alt: string; lien?: string | null }
    | { type: "bouton"; texte: string; lien: string }
    | { type: "separateur" };

export interface ResultatAlerteEmail {
    titre: string;
    lien: string;
    date?: Date | null;
    description?: string | null;
}

const centre = (html: string) =>
    `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td>${html}</td></tr></table>`;

/** « il y a 2 h », « hier », « le 12/12 » */
function depuis(date: Date) {
    const min = Math.round((Date.now() - date.getTime()) / 60000);
    if (min < 60) return `il y a ${Math.max(1, min)} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `il y a ${h} h`;
    if (h < 48) return "hier";
    return `le ${date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Africa/Douala" })}`;
}

const jourLong = (d: Date) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Douala" });
const dateLongue = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Douala" });
const fcfa = (n: number) => `${n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")} FCFA`;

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

    private envoyer(to: string, subject: string, html: string, text: string) {
        return this.transporter.sendMail({ from: MAIL_FROM, to, subject, html, text });
    }

    /* --------------------------- Inscription et compte --------------------------- */

    /** Code à 6 chiffres de l'inscription (canevas : Bienvenue · code d'inscription). */
    async sendSignupCodeEmail(to: string, code: string, minutes: number) {
        await this.envoyer(
            to,
            `${code} est ton code Sentinelle 237`,
            this.codeHtml(code, minutes),
            `Bienvenue sur Sentinelle 237.\n\nTon code : ${code}\nIl expire dans ${minutes} minutes.\n\nTu n'as pas demandé ce code ? Ignore cet e-mail.`
        );
    }

    codeHtml(code: string, minutes: number) {
        const codeAffiche = code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
        const fort = (t: string) => `<strong style="color:${C.encre};font-weight:600">${t}</strong>`;
        const contenu = `
${centre(logo(34))}
${espace(28)}
${encart(
    C.pri,
    `${titre("Bienvenue sur Sentinelle 237", { couleur: C.blanc })}
${paragraphe("Voici ton code pour finir l’inscription. Saisis-le dans l’application.", { couleur: "#DCDCF0", marge: "12px 0 18px" })}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td bgcolor="${C.blanc}" style="background:${C.blanc};border-radius:16px;padding:12px 24px;font-size:34px;line-height:42px;font-weight:600;letter-spacing:6px;color:${C.pri};white-space:nowrap">${esc(codeAffiche)}</td></tr></table>
${paragraphe(`Ce code expire dans ${minutes} minutes.`, { taille: 14, couleur: "#DCDCF0", marge: "14px 0 0" })}`,
    { padding: "32px 28px" }
)}
${espace(30)}
${titre("Ce qui t’attend", { taille: 22, align: "center" })}
${espace(20)}
${etapes([
    `Ton fil ${fort("« Pour toi »")} apprend de tes lectures, et ${fort("Ma zone")} suit ta région.`,
    `Les ${fort("textes officiels")} de la BEAC, de la COBAC ou du MINFI arrivent avec leur PDF.`,
    `${fort("Cauri IA")} rédige tes notes sourcées, en Word et en PDF, sur ton papier à en-tête.`,
    `${fort("14 jours d’essai complet")} offerts, sans carte bancaire.`,
])}
${separateur()}
${paragraphe("Tu n’as pas demandé ce code ? Ignore cet e-mail : aucun compte ne sera créé.", { taille: 14, couleur: C.encre3, align: "center", marge: "20px 0 0" })}`;
        return page({
            titre: "Ton code Sentinelle 237",
            preheader: `Ton code : ${code}. Il expire dans ${minutes} minutes.`,
            contenu,
            pied: { logo: false, liens: [["Aide et support", lienApp("/aide")]] },
        });
    }

    /** Ancien parcours : lien de vérification de l'adresse. */
    async sendVerificationEmail(to: string, pseudo: string, rawToken: string) {
        const lien = `${APP_URL}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;
        const contenu = `
${centre(logo(34))}
${espace(28)}
${encart(
    C.pri,
    `${titre("Confirme ton adresse e-mail", { couleur: C.blanc })}
${paragraphe(`Bonjour ${esc(pseudo)}, un clic suffit pour activer ton compte. Le lien expire dans 15 minutes.`, { couleur: "#DCDCF0", marge: "12px 0 22px" })}
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${C.blanc}" style="background:${C.blanc};border-radius:999px"><a href="${esc(lien)}" style="display:inline-block;padding:14px 24px;font-size:16px;font-weight:600;color:${C.pri};text-decoration:none">Confirmer mon adresse</a></td></tr></table>`,
    { padding: "32px 28px" }
)}
${paragraphe(`Le bouton ne marche pas ? Copie ce lien : <span style="word-break:break-all">${esc(lien)}</span>`, { taille: 13, couleur: C.encre3, marge: "20px 0 0" })}`;
        await this.envoyer(
            to,
            "Confirme ton adresse Sentinelle 237",
            page({ titre: "Confirme ton adresse", contenu, pied: { logo: false, liens: [["Aide et support", lienApp("/aide")]] } }),
            `Bonjour ${pseudo},\n\nConfirme ton adresse Sentinelle 237 : ${lien}\nLe lien expire dans 15 minutes.`
        );
    }

    /** Quelqu'un a voulu créer un compte avec une adresse déjà inscrite. */
    async sendAccountExistsEmail(to: string, pseudo: string) {
        const lien = lienApp("/login");
        const contenu = `
${centre(logo(34))}
${espace(28)}
${titre("Tu as déjà un compte", { align: "center" })}
${paragraphe(`Bonjour ${esc(pseudo)}, une inscription a été demandée avec cette adresse, mais un compte Sentinelle 237 existe déjà.`, { align: "center", marge: "12px 0 24px" })}
${centre(bouton("Me connecter", lien))}
${paragraphe(`<a href="${esc(lienApp("/mot-de-passe-oublie"))}" style="color:${C.pri};font-weight:600;text-decoration:none">Mot de passe oublié ?</a>`, { align: "center", marge: "18px 0 24px", taille: 15 })}
${separateur()}
${paragraphe("Ce n’était pas toi ? Ignore cet e-mail : ton compte n’a pas changé.", { taille: 14, couleur: C.encre3, align: "center", marge: "20px 0 0" })}`;
        await this.envoyer(
            to,
            "Tu as déjà un compte Sentinelle 237",
            page({ titre: "Tu as déjà un compte", contenu, pied: { logo: false, liens: [["Aide et support", lienApp("/aide")]] } }),
            `Bonjour ${pseudo}, un compte Sentinelle 237 existe déjà avec cette adresse. Connecte-toi : ${lien}`
        );
    }

    /** Lien de réinitialisation du mot de passe (canevas : Mot de passe oublié). */
    async sendResetPasswordEmail(to: string, pseudo: string, rawToken: string, hours = 1) {
        const lien = lienApp(`/reset-password?token=${encodeURIComponent(rawToken)}`);
        const duree = hours > 1 ? `${hours} heures` : "une heure";
        const cadenas = `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td width="72" height="72" bgcolor="${C.pri12}" style="width:72px;height:72px;border-radius:50%;background:${C.pri12};text-align:center;font-size:30px;line-height:72px">&#128274;</td></tr></table>`;
        const contenu = `
${centre(logo(32))}
${espace(26)}
${cadenas}
${espace(22)}
${titre("Choisis un nouveau mot de passe", { align: "center" })}
${paragraphe(`Bonjour ${esc(pseudo)}, tu as demandé à réinitialiser ton mot de passe. Le lien ci-dessous est valable ${duree}.`, { align: "center", marge: "12px 0 24px" })}
${centre(bouton("Choisir mon mot de passe", lien))}
${espace(26)}
${encart(
    C.groupe,
    paragraphe("Tu n’es pas à l’origine de cette demande ? Ignore cet e-mail : ton mot de passe actuel reste valable. L’équipe Sentinelle 237 ne te demandera jamais ton mot de passe.", { taille: 14 }),
    { padding: "18px 20px", rayon: 16 }
)}
${paragraphe(`Le bouton ne marche pas ? Copie ce lien : <span style="word-break:break-all">${esc(lien)}</span>`, { taille: 13, couleur: C.encre3, align: "center", marge: "18px 0 0" })}`;
        await this.envoyer(
            to,
            "Réinitialise ton mot de passe Sentinelle 237",
            page({ titre: "Mot de passe oublié", preheader: `Le lien est valable ${duree}.`, contenu, pied: { logo: false, liens: [["Aide et support", lienApp("/aide")]] } }),
            `Bonjour ${pseudo},\n\nChoisis un nouveau mot de passe : ${lien}\nLe lien est valable ${duree}.\n\nTu n'es pas à l'origine de cette demande ? Ignore cet e-mail.`
        );
    }

    /* ---------------------------------- Alertes ---------------------------------- */

    /** Nouveaux résultats d'une alerte (canevas : Digest d'alertes). */
    async sendAlerteDigest(to: string, motCle: string, items: ResultatAlerteEmail[], frequence: string = "quotidien") {
        const n = items.length;
        const sujet = `${n} ${n > 1 ? "nouveaux articles" : "nouvel article"} pour « ${motCle} »`;
        await this.envoyer(
            to,
            sujet,
            this.alerteHtml(motCle, items, frequence),
            `${sujet} :\n\n${items.map((i) => `- ${i.titre}\n  ${i.lien}`).join("\n")}\n\nTes alertes : ${lienApp("/?vue=alertes")}`
        );
    }

    alerteHtml(motCle: string, items: ResultatAlerteEmail[], frequence: string) {
        const n = items.length;
        const etiquette = frequence === "hebdomadaire" ? "Alerte hebdomadaire" : frequence === "immediat" ? "Alerte" : "Alerte quotidienne";
        const periode = frequence === "hebdomadaire" ? "Les 7 derniers jours" : frequence === "immediat" ? "Les nouveautés" : "Les dernières 24 heures";
        const liste = items
            .map((it, i) => {
                let hote = "";
                try {
                    hote = new URL(it.lien).hostname.replace(/^www\./, "");
                } catch {
                    /* lien invalide : pas de source affichée */
                }
                const meta = [hote, it.date ? depuis(it.date) : ""].filter(Boolean).join(" · ");
                const resume = it.description ? it.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
                return `<tr><td style="padding:16px 0;${i < n - 1 ? `border-bottom:1px solid ${C.ligne};` : ""}font-family:${POLICE}">
${meta ? `<p style="margin:0 0 4px;font-size:13px;line-height:18px;color:${C.encre3}">${esc(meta)}</p>` : ""}
<a href="${esc(it.lien)}" style="font-size:17px;line-height:24px;font-weight:600;color:${C.encre};text-decoration:none">${esc(it.titre)}</a>
${resume ? `<p style="margin:6px 0 0;font-size:14px;line-height:21px;color:${C.encre2}">${esc(resume.length > 180 ? `${resume.slice(0, 177)}…` : resume)}</p>` : ""}
</td></tr>`;
            })
            .join("");
        const contenu = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td>${logo(30)}</td>
<td align="right" style="font-family:${POLICE};font-size:14px;color:${C.encre3};text-align:right">${esc(jourLong(new Date()))}</td>
</tr></table>
${espace(24)}
${encart(
    C.sarc25,
    `<span style="display:inline-block;background:${C.blanc};border-radius:999px;padding:6px 14px;font-size:14px;font-weight:600;color:${C.encre}">${esc(etiquette)}</span>
${espace(14)}
${titre(`${n} ${n > 1 ? "nouveaux articles" : "nouvel article"} pour « ${motCle} »`, { taille: 28 })}
${paragraphe(`${periode} dans tes sources, du plus récent au plus ancien.`, { marge: "10px 0 0" })}`,
    { padding: "28px" }
)}
${espace(8)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${liste}</table>
${espace(22)}
${centre(bouton("Tout lire dans Sentinelle 237", lienApp("/?vue=alertes")))}
${espace(24)}
${encart(
    C.groupe,
    paragraphe(`Besoin d’une synthèse ? <a href="${esc(lienApp("/cauri"))}" style="color:${C.pri};font-weight:600;text-decoration:none">Demande à Cauri IA</a> une note sur ces articles, en Word et en PDF.`, { taille: 15 }),
    { padding: "18px 20px", rayon: 16 }
)}`;
        return page({
            titre: `Alerte « ${motCle} »`,
            preheader: items[0]?.titre,
            contenu,
            pied: {
                logo: false,
                liens: [
                    ["Mes alertes", lienApp("/?vue=alertes")],
                    ["Aide et support", lienApp("/aide")],
                ],
                mention: `Tu reçois cet e-mail parce que tu suis le mot-clé « ${esc(motCle)} ». <a href="${esc(lienApp("/?vue=alertes"))}" style="color:${C.pri}">Changer la fréquence ou arrêter cette alerte</a>.`,
            },
        });
    }

    /* --------------------------------- Annonces --------------------------------- */

    /**
     * Annonce de l'équipe (canevas : Annonce · nouveautés). Sert aussi aux notifications du support.
     * Avec des blocs : l'en-tête pêche reprend le titre puis les blocs jusqu'au premier bouton compris ;
     * les blocs suivants viennent après « Bonjour … ». Sans blocs : le message en paragraphes et le lien.
     */
    async sendAnnonceEmail(to: string, pseudo: string, titreAnnonce: string, message: string, lien: string | null, blocs?: BlocEmail[] | null) {
        const texteBlocs = blocs?.length
            ? blocs
                  .map((b) => (b.type === "texte" ? b.texte : b.type === "bouton" ? `${b.texte} : ${b.lien}` : b.type === "image" ? (b.lien ?? "") : ""))
                  .filter(Boolean)
                  .join("\n\n")
            : `${message}${lien ? `\n\n${lien}` : ""}`;
        await this.envoyer(to, titreAnnonce, this.annonceHtml(pseudo, titreAnnonce, message, lien, blocs), `Bonjour ${pseudo},\n\n${titreAnnonce}\n\n${texteBlocs}`);
    }

    /** HTML d'une annonce, aussi utilisé pour l'aperçu exact dans l'admin. */
    annonceHtml(pseudo: string, titreAnnonce: string, message: string, lien: string | null, blocs?: BlocEmail[] | null) {
        const rendre = (b: BlocEmail, aligne: "left" | "center") => {
            switch (b.type) {
                case "texte":
                    return texteEnParagraphes(b.texte, `font-size:16px;line-height:25px;color:${C.encre2};text-align:${aligne}`);
                case "image":
                    return `${image(b.url, b.alt, b.lien, aligne === "center" ? C.blanc : undefined)}${espace(18)}`;
                case "bouton":
                    return `${aligne === "center" ? centre(bouton(b.texte, b.lien)) : bouton(b.texte, b.lien)}${espace(16)}`;
                case "separateur":
                    return `${espace(6)}${separateur()}${espace(20)}`;
            }
        };
        const bonjour = paragraphe(`Bonjour ${esc(pseudo)},`, { taille: 18, couleur: C.encre, marge: "0 0 14px" });

        const liste = blocs?.length ? blocs : null;
        let tete: BlocEmail[] = [];
        let suite: BlocEmail[] = [];
        if (liste) {
            const iBouton = liste.findIndex((b) => b.type === "bouton");
            tete = iBouton >= 0 ? liste.slice(0, iBouton + 1) : [];
            suite = iBouton >= 0 ? liste.slice(iBouton + 1) : liste;
        }

        const enTete = encart(
            C.peche25,
            `${centre(logo(32))}
${espace(22)}
${titre(titreAnnonce, { taille: 32, align: "center" })}
${espace(tete.length ? 22 : 6)}
${tete.map((b) => rendre(b, "center")).join("")}`,
            { padding: "32px 26px 22px", align: "center" }
        );

        const corps = liste
            ? suite.length
                ? interieur(`${bonjour}${suite.map((b) => rendre(b, "left")).join("")}`, "6px 20px 4px")
                : ""
            : interieur(`${bonjour}${texteEnParagraphes(message)}${lien ? `${espace(6)}${bouton("Ouvrir Sentinelle 237", lien)}` : ""}`, "6px 20px 8px");

        return page({
            titre: titreAnnonce,
            preheader: (liste?.find((b) => b.type === "texte") as { texte?: string } | undefined)?.texte?.slice(0, 140) ?? message.slice(0, 140),
            serre: true,
            contenu: `${enTete}${corps ? `${espace(26)}${corps}${espace(16)}` : ""}`,
            pied: {
                liens: [
                    ["Mon fil", lienApp("/")],
                    ["Aide et support", lienApp("/aide")],
                    ["Mon abonnement", lienApp("/abonnement")],
                ],
                mention: `Tu reçois cet e-mail parce que tu as un compte Sentinelle 237. <a href="${esc(lienApp("/profil/notifications"))}" style="color:${C.pri}">Gérer mes notifications</a>.`,
            },
        });
    }

    /* --------------------------------- Abonnement -------------------------------- */

    /** Rappel automatique avant la fin de l'essai (canevas : Fin d'essai · abonnement). */
    async sendFinEssaiEmail(
        to: string,
        pseudo: string,
        info: { joursRestants: number; fin: Date; textesOfficiels: number; notes: number; plusMensuel: number; organisationParUtilisateur: number }
    ) {
        const jours = `${info.joursRestants} jour${info.joursRestants > 1 ? "s" : ""}`;
        await this.envoyer(
            to,
            `Plus que ${jours} d’essai sur Sentinelle 237`,
            this.finEssaiHtml(pseudo, info),
            `Bonjour ${pseudo},\n\nTon essai Sentinelle 237 se termine le ${dateLongue(info.fin)}.\nPlus : ${fcfa(info.plusMensuel)} par mois. Organisation : ${fcfa(info.organisationParUtilisateur)} par utilisateur et par mois.\nChoisir ma formule : ${lienApp("/abonnement")}`
        );
    }

    finEssaiHtml(
        pseudo: string,
        info: { joursRestants: number; fin: Date; textesOfficiels: number; notes: number; plusMensuel: number; organisationParUtilisateur: number }
    ) {
        const jours = `${info.joursRestants} jour${info.joursRestants > 1 ? "s" : ""}`;
        const carte = (fond: string, texte: string, sous: string, nom: string, pour: string, prix: string, unite: string, bord = false) =>
            `<td width="50%" valign="top" style="padding:0 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td bgcolor="${fond}" style="background:${fond};border-radius:20px;padding:20px;${bord ? `border:1px solid ${C.ligne};` : ""}font-family:${POLICE};color:${texte}">
<p style="margin:0;font-size:18px;font-weight:600;color:${texte}">${nom}</p>
<p style="margin:4px 0 14px;font-size:13px;color:${sous}">${pour}</p>
<p style="margin:0;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-0.02em;color:${texte}">${prix}</p>
<p style="margin:4px 0 0;font-size:13px;color:${sous}">${unite}</p>
</td></tr></table></td>`;
        const fort = (t: string) => `<strong style="color:${C.encre};font-weight:600">${t}</strong>`;
        const prix = (n: number) => `<span style="white-space:nowrap">${fcfa(n).replace(" FCFA", "")}</span> <span style="font-size:14px;font-weight:600">FCFA</span>`;
        const pl = (n: number, s: string) => `${n} ${s}${n > 1 ? "s" : ""}`;
        const bilan =
            info.textesOfficiels > 0 || info.notes > 0
                ? `Pendant ton essai, ${info.textesOfficiels > 0 ? `Sentinelle 237 a repéré ${fort(`${pl(info.textesOfficiels, "texte")} officiel${info.textesOfficiels > 1 ? "s" : ""}`)}` : ""}${info.textesOfficiels > 0 && info.notes > 0 ? " et " : ""}${info.notes > 0 ? `Cauri IA a rédigé ${fort(pl(info.notes, "note"))} pour toi` : ""}. `
                : "";
        const contenu = `
${encart(
    C.pri,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td bgcolor="${C.blanc}" style="background:${C.blanc};border-radius:12px;padding:6px 10px 6px 6px">${logo(24)}</td></tr></table>
${espace(18)}
<span style="display:inline-block;background:${C.peche};color:${C.encre};border-radius:999px;padding:6px 14px;font-size:14px;font-weight:600">Plus que ${jours} d’essai</span>
${espace(14)}
${titre("Garde Cauri IA et tes revues de presse", { taille: 30, couleur: C.blanc })}
${paragraphe(`Ton essai complet se termine le ${esc(dateLongue(info.fin))}. Choisis ta formule pour continuer sans interruption.`, { couleur: "#DCDCF0", marge: "12px 0 0" })}`,
    { padding: "28px" }
)}
${espace(26)}
${interieur(
    `${paragraphe(`Bonjour ${esc(pseudo)},`, { taille: 18, couleur: C.encre, marge: "0 0 12px" })}
${paragraphe(`${bilan}Après le ${esc(dateLongue(info.fin))}, tu gardes gratuitement le fil, tes sources, tes alertes et tes anciennes notes.`)}`
)}
${espace(22)}
<div style="padding:0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
${carte(C.encre, C.blanc, "#B9B9C2", "Plus", "Pour une personne", prix(info.plusMensuel), "par mois")}
${carte(C.blanc, C.encre, C.encre3, "Organisation", "Sans limite d’utilisateurs", prix(info.organisationParUtilisateur), "par utilisateur et par mois", true)}
</tr></table></div>
${espace(22)}
${interieur(
    `${paragraphe("Les deux formules comprennent", { taille: 15, couleur: C.encre, marge: "0 0 10px" })}
${coches(["Les notes Cauri IA : synthèse, veille, revue de presse, alerte", "Les revues de presse en Word et en PDF", "Ton papier à en-tête et ta typographie"])}
${espace(12)}
${bouton("Choisir ma formule", lienApp("/abonnement"))}
${paragraphe("L’équipe IE237 t’envoie le devis en FCFA, puis active ta formule.", { taille: 14, couleur: C.encre3, marge: "12px 0 0" })}`
)}
${espace(22)}
<div style="padding:0 8px 8px">${encart(
    C.sarc25,
    paragraphe(`Une équipe à équiper ? <a href="${esc(lienApp("/aide?support=1"))}" style="color:${C.pri};font-weight:600;text-decoration:none">Écris-nous dans Aide et support</a> avec le nombre d’utilisateurs.`, { taille: 15 }),
    { padding: "18px 20px", rayon: 16 }
)}</div>`;
        return page({
            titre: "Fin de ton essai",
            preheader: `Ton essai se termine le ${dateLongue(info.fin)}.`,
            serre: true,
            contenu,
            pied: {
                liens: [
                    ["Mon abonnement", lienApp("/abonnement")],
                    ["Aide et support", lienApp("/aide")],
                ],
                mention: "Tu reçois cet e-mail parce que ton essai Sentinelle 237 se termine bientôt.",
            },
        });
    }
}
