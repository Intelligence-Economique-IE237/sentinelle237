/**
 * Annonces de l'admin à tous les utilisateurs (ou aux admins, ou à une région) :
 * - dans l'app : un bandeau en haut de l'accueil, jusqu'à ce que l'utilisateur le ferme ;
 * - en notification push, sur les appareils où elle est activée ;
 * - par e-mail, seulement si l'admin le demande.
 * L'envoi part en arrière-plan ; l'historique garde les compteurs.
 */
import { Prisma } from "@prisma/client";
import { db } from "../config/db";
import { HttpException } from "../utils/HttpExceptions";
import { getFrontendUrl } from "../utils/frontendUrl";
import sharp, { type Metadata, type Sharp } from "sharp";
import PushService from "./PushService";
import { MailService, type BlocEmail } from "./MailService";

export type DemandeAnnonce = {
    titre: string;
    message: string;
    lien?: string | null;
    audience: string;
    dans_app: boolean;
    push: boolean;
    email: boolean;
    /** Contenu de l'e-mail en blocs ; vide = le message seul */
    blocs?: BlocEmail[] | null;
    /** Envoi d'essai à l'admin seul : rien n'est enregistré dans l'historique */
    test?: boolean;
};

const push = new PushService();
const mail = new MailService();
const DUREE_VISIBLE_JOURS = 30;

function filtreAudience(audience: string): Prisma.UserWhereInput {
    if (audience === "admins") return { role: "admin" };
    if (audience.startsWith("region:")) return { region: audience.slice(7) };
    return {};
}

/** Lien absolu pour l'e-mail ; un chemin de l'app reste un chemin pour le push. */
function lienAbsolu(lien: string | null | undefined) {
    if (!lien) return null;
    return lien.startsWith("/") ? `${getFrontendUrl()}${lien}` : lien;
}

/** Blocs prêts pour l'e-mail : liens de l'app rendus absolus, blocs vides retirés. */
function blocsPourEmail(blocs: unknown): BlocEmail[] | null {
    if (!Array.isArray(blocs) || blocs.length === 0) return null;
    const sortie: BlocEmail[] = [];
    for (const b of blocs as BlocEmail[]) {
        if (b.type === "texte" && b.texte?.trim()) sortie.push({ type: "texte", texte: b.texte });
        else if (b.type === "image" && b.url) sortie.push({ type: "image", url: b.url, alt: b.alt ?? "", lien: lienAbsolu(b.lien) });
        else if (b.type === "bouton" && b.texte && b.lien) sortie.push({ type: "bouton", texte: b.texte, lien: lienAbsolu(b.lien) as string });
        else if (b.type === "separateur") sortie.push({ type: "separateur" });
    }
    return sortie.length ? sortie : null;
}

/** Envoie à une liste par paquets, sans bloquer le serveur. */
async function parPaquets<T>(liste: T[], taille: number, fn: (x: T) => Promise<boolean>) {
    let ok = 0;
    for (let i = 0; i < liste.length; i += taille) {
        const r = await Promise.all(liste.slice(i, i + taille).map((x) => fn(x).catch(() => false)));
        ok += r.filter(Boolean).length;
    }
    return ok;
}

export class AnnonceService {
    async apercu(audience: string) {
        const where = filtreAudience(audience);
        const [utilisateurs, avecPush] = await Promise.all([
            db.user.count({ where }),
            db.user.count({ where: { ...where, pushSubscriptions: { some: {} } } }),
        ]);
        return { utilisateurs, avecPush };
    }

    async envoyer(adminId: string, d: DemandeAnnonce) {
        if (!d.dans_app && !d.push && !d.email) throw new HttpException(400, "Choisis au moins un canal.");
        if (d.lien && !/^(\/|https:\/\/)/.test(d.lien)) throw new HttpException(400, "Le lien doit être un chemin de l'app (/cauri) ou une adresse https.");

        if (d.test) {
            const admin = await db.user.findUnique({ where: { id_user: adminId }, select: { id_user: true, mail: true, pseudo: true } });
            if (!admin) throw new HttpException(404, "Compte introuvable");
            const r = { push: 0, email: 0 };
            if (d.push) r.push = await push.sendToUser(admin.id_user, null, { title: `[Essai] ${d.titre}`, body: d.message.slice(0, 180), url: d.lien ?? "/", tag: "annonce-essai" });
            if (d.email) {
                try {
                    await mail.sendAnnonceEmail(admin.mail, admin.pseudo, `[Essai] ${d.titre}`, d.message, lienAbsolu(d.lien), blocsPourEmail(d.blocs));
                    r.email = 1;
                } catch (e) {
                    console.error("[annonces] e-mail d'essai :", e);
                    throw new HttpException(502, `L’e-mail n’a pas pu partir : ${e instanceof Error ? e.message : String(e)}`);
                }
            }
            return { test: true, ...r };
        }

        const annonce = await db.annonce.create({
            data: {
                titre: d.titre,
                message: d.message,
                lien: d.lien || null,
                audience: d.audience,
                dans_app: d.dans_app,
                push: d.push,
                email: d.email,
                blocs: d.email && d.blocs?.length ? (d.blocs as Prisma.InputJsonValue) : Prisma.JsonNull,
                auteur_id: adminId,
                statut: d.push || d.email ? "en_cours" : "terminee",
                destinataires: await db.user.count({ where: filtreAudience(d.audience) }),
                fin_at: d.push || d.email ? null : new Date(),
            },
        });
        if (d.push || d.email) void this.diffuser(annonce.id_annonce);
        return { test: false, annonce };
    }

    private async diffuser(id: string) {
        const a = await db.annonce.findUniqueOrThrow({ where: { id_annonce: id } });
        const where = filtreAudience(a.audience);
        try {
            if (a.push) {
                const ids = await db.user.findMany({ where: { ...where, pushSubscriptions: { some: {} } }, select: { id_user: true } });
                const n = await parPaquets(ids, 10, async (u) =>
                    (await push.sendToUser(u.id_user, null, { title: a.titre, body: a.message.slice(0, 180), url: a.lien ?? "/", tag: `annonce-${a.id_annonce}` })) > 0
                );
                await db.annonce.update({ where: { id_annonce: id }, data: { push_envoyes: n } });
            }
            if (a.email) {
                const users = await db.user.findMany({ where, select: { mail: true, pseudo: true } });
                const lien = lienAbsolu(a.lien);
                const blocs = blocsPourEmail(a.blocs);
                // Paquets de 5 : le serveur d'envoi limite souvent le débit
                const n = await parPaquets(users, 5, async (u) => {
                    await mail.sendAnnonceEmail(u.mail, u.pseudo, a.titre, a.message, lien, blocs);
                    return true;
                });
                await db.annonce.update({ where: { id_annonce: id }, data: { emails_envoyes: n } });
            }
        } catch (e) {
            console.error("[annonces] diffusion interrompue :", e instanceof Error ? e.message : e);
        } finally {
            await db.annonce.update({ where: { id_annonce: id }, data: { statut: "terminee", fin_at: new Date() } }).catch(() => undefined);
        }
    }

    /** HTML exact de l'e-mail, pour l'aperçu de l'admin. */
    async apercuEmail(adminId: string, d: { titre: string; message: string; lien?: string | null; blocs?: unknown }) {
        const admin = await db.user.findUnique({ where: { id_user: adminId }, select: { pseudo: true } });
        return mail.annonceHtml(admin?.pseudo ?? "Aïcha", d.titre || "Titre de l’annonce", d.message || "", lienAbsolu(d.lien), blocsPourEmail(d.blocs));
    }

    /**
     * Image envoyée par l'admin : orientée, réduite à 1200 px de large, réencodée
     * (JPEG, ou PNG si elle a de la transparence), métadonnées retirées. Gardée en base.
     */
    async enregistrerImage(adminId: string, fichier: { buffer: Buffer; originalname?: string }) {
        let entree: Sharp;
        let meta: Metadata;
        try {
            entree = sharp(fichier.buffer, { failOn: "error", limitInputPixels: 50_000_000 }).rotate();
            meta = await entree.metadata();
        } catch {
            throw new HttpException(400, "Cette image est illisible.");
        }
        const transparente = !!meta.hasAlpha && meta.format === "png";
        const redim = entree.resize({ width: 1200, withoutEnlargement: true });
        const { data, info } = transparente
            ? await redim.png({ compressionLevel: 9, palette: true }).toBuffer({ resolveWithObject: true })
            : await redim.flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer({ resolveWithObject: true });
        const image = await db.annonceImage.create({
            data: {
                donnees: new Uint8Array(data),
                type: transparente ? "image/png" : "image/jpeg",
                largeur: info.width,
                hauteur: info.height,
                taille: info.size,
                nom: fichier.originalname?.slice(0, 200) ?? null,
                auteur_id: adminId,
            },
            select: { id_image: true, largeur: true, hauteur: true, taille: true, type: true },
        });
        return image;
    }

    async image(id: string) {
        if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
        return db.annonceImage.findUnique({ where: { id_image: id }, select: { donnees: true, type: true } });
    }

    async historique() {
        const annonces = await db.annonce.findMany({
            orderBy: { createdAt: "desc" },
            take: 50,
            include: { auteur: { select: { pseudo: true } }, _count: { select: { lues: true } } },
        });
        return annonces.map(({ _count, ...a }) => ({ ...a, lues: _count.lues }));
    }

    async supprimer(id: string) {
        await db.annonce.delete({ where: { id_annonce: id } }).catch(() => {
            throw new HttpException(404, "Annonce introuvable");
        });
    }

    /** Annonces visibles dans l'app pour cet utilisateur : récentes, pas encore fermées. */
    async pourUtilisateur(userId: string) {
        const u = await db.user.findUnique({ where: { id_user: userId }, select: { role: true, region: true } });
        if (!u) return [];
        const audiences = ["tous", ...(u.role === "admin" ? ["admins"] : []), ...(u.region ? [`region:${u.region}`] : [])];
        return db.annonce.findMany({
            where: {
                dans_app: true,
                audience: { in: audiences },
                createdAt: { gte: new Date(Date.now() - DUREE_VISIBLE_JOURS * 86_400_000) },
                lues: { none: { user_id: userId } },
            },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: { id_annonce: true, titre: true, message: true, lien: true, createdAt: true },
        });
    }

    async marquerLue(userId: string, id: string) {
        await db.annonceLue.upsert({
            where: { annonce_id_user_id: { annonce_id: id, user_id: userId } },
            create: { annonce_id: id, user_id: userId },
            update: {},
        });
    }
}
