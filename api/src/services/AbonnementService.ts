import { Offre, Prisma, Role } from "@prisma/client";
import { NextFunction, Response } from "express";
import { db } from "../config/db";
import { TARIFS } from "../config/tarifs";
import { HttpException } from "../utils/HttpExceptions";
import { SupportService } from "./SupportService";
import { AuthRequest } from "../middlewares/Auth";

export type Formule = "decouverte" | "essai" | "plus" | "organisation";

export interface EtatAbonnement {
    /** Formule en vigueur aujourd'hui (une formule expirée retombe sur Découverte) */
    formule: Formule;
    /** Formule enregistrée sur le compte, même expirée */
    offre: Offre;
    /** Accès à Cauri, aux revues de presse et aux modèles */
    premium: boolean;
    /** Fin de l'essai ou de la période payée ; null = sans fin */
    fin: string | null;
    /** Jours restants avant la fin (arrondi au supérieur), null sans fin */
    joursRestants: number | null;
    /** La formule enregistrée a expiré */
    expire: boolean;
    organisation: { id: string; nom: string } | null;
    tarifs: typeof TARIFS;
}

type CompteAbonne = {
    role: Role;
    offre: Offre;
    offre_fin: Date | null;
    organisationAbonnee?: { id_organisation: string; nom: string; abonnement_fin: Date | null } | null;
};

const JOUR = 86_400_000;
const valide = (fin: Date | null | undefined, maintenant: number) => !fin || fin.getTime() > maintenant;

/** Calcule l'état d'abonnement d'un compte, sans accès à la base. */
export function etatDe(u: CompteAbonne, maintenant = Date.now()): EtatAbonnement {
    let formule: Formule = "decouverte";
    let fin: Date | null = null;
    let expire = false;
    const org = u.organisationAbonnee ?? null;

    if (u.offre === "organisation" || u.offre === "entreprise") {
        // Membre d'une organisation : la date de l'organisation prime, puis celle du compte
        fin = org ? org.abonnement_fin : u.offre_fin;
        if (valide(fin, maintenant)) formule = "organisation";
        else expire = true;
    } else if (u.offre === "plus" || u.offre === "essai") {
        fin = u.offre_fin;
        if (valide(fin, maintenant)) formule = u.offre;
        else expire = true;
    }

    const premium = formule !== "decouverte" || u.role === Role.admin;
    return {
        formule,
        offre: u.offre,
        premium,
        fin: fin ? fin.toISOString() : null,
        joursRestants: fin && !expire ? Math.max(0, Math.ceil((fin.getTime() - maintenant) / JOUR)) : null,
        expire,
        organisation: org ? { id: org.id_organisation, nom: org.nom } : null,
        tarifs: TARIFS,
    };
}

const SELECTION = {
    role: true,
    offre: true,
    offre_fin: true,
    organisationAbonnee: { select: { id_organisation: true, nom: true, abonnement_fin: true } },
} satisfies Prisma.UserSelect;

export const MESSAGE_PREMIUM =
    "Cette fonction est réservée aux abonnés Plus et Organisation. Ton essai est terminé : passe à Plus pour continuer.";

const LIBELLES: Record<"plus" | "organisation", string> = {
    plus: `Plus (${TARIFS.plusMensuel.toLocaleString("fr-FR")} FCFA par mois)`,
    organisation: `Organisation (${TARIFS.organisationParUtilisateur.toLocaleString("fr-FR")} FCFA par utilisateur et par mois)`,
};

export class AbonnementService {
    async etat(userId: string): Promise<EtatAbonnement> {
        const u = await db.user.findUnique({ where: { id_user: userId }, select: SELECTION });
        if (!u) throw new HttpException(404, "Utilisateur introuvable");
        return etatDe(u);
    }

    async exigerPremium(userId: string) {
        const e = await this.etat(userId);
        if (!e.premium) throw new HttpException(402, MESSAGE_PREMIUM);
        return e;
    }

    /** Durée d'essai pour un nouveau compte */
    essaiPourNouveauCompte(): Pick<Prisma.UserCreateInput, "offre" | "offre_fin"> {
        return { offre: Offre.essai, offre_fin: new Date(Date.now() + TARIFS.essaiJours * JOUR) };
    }

    /** Demande d'abonnement : un message arrive à l'équipe dans le support, qui active la formule après paiement. */
    async demander(userId: string, formule: "plus" | "organisation", utilisateurs?: number, message?: string) {
        const lignes = [`Demande d'abonnement : ${LIBELLES[formule]}.`];
        if (formule === "organisation" && utilisateurs) {
            const total = utilisateurs * TARIFS.organisationParUtilisateur;
            lignes.push(`Nombre d'utilisateurs : ${utilisateurs}, soit ${total.toLocaleString("fr-FR")} FCFA par mois.`);
        }
        if (message?.trim()) lignes.push(message.trim());
        await new SupportService().ecrire(userId, lignes.join("\n"));
        return { ok: true };
    }

    /* ---------- Administration ---------- */

    async definirOffreCompte(userId: string, offre: Offre, offre_fin: Date | null, organisation_id?: string | null) {
        // Nouvelle date de fin : le rappel de fin d'essai pourra repartir
        const data: Prisma.UserUncheckedUpdateInput = { offre, offre_fin, rappel_essai_at: null };
        if (organisation_id !== undefined) data.organisation_id = organisation_id;
        if (offre !== Offre.organisation && offre !== Offre.entreprise) data.organisation_id = null;
        await db.user.update({ where: { id_user: userId }, data });
        return this.etat(userId);
    }

    async listerOrganisations() {
        const orgs = await db.organisation.findMany({
            orderBy: { nom: "asc" },
            include: {
                membres: { select: { id_user: true, pseudo: true, mail: true, activated: true }, orderBy: { pseudo: "asc" } },
            },
        });
        const maintenant = Date.now();
        return orgs.map((o) => ({
            id: o.id_organisation,
            nom: o.nom,
            abonnement_fin: o.abonnement_fin,
            notes: o.notes,
            active: valide(o.abonnement_fin, maintenant),
            membres: o.membres,
            montantMensuel: o.membres.length * TARIFS.organisationParUtilisateur,
            createdAt: o.createdAt,
        }));
    }

    async creerOrganisation(nom: string, abonnement_fin: Date | null, notes?: string | null) {
        const o = await db.organisation.create({ data: { nom: nom.trim(), abonnement_fin, notes: notes || null } });
        return { id: o.id_organisation };
    }

    async modifierOrganisation(id: string, data: { nom?: string; abonnement_fin?: Date | null; notes?: string | null }) {
        await this.organisation(id);
        await db.organisation.update({
            where: { id_organisation: id },
            data: {
                ...(data.nom !== undefined ? { nom: data.nom.trim() } : {}),
                ...(data.abonnement_fin !== undefined ? { abonnement_fin: data.abonnement_fin } : {}),
                ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
            },
        });
        return { ok: true };
    }

    /** Supprime l'organisation : ses membres repassent en Découverte. */
    async supprimerOrganisation(id: string) {
        await this.organisation(id);
        await db.$transaction([
            db.user.updateMany({ where: { organisation_id: id }, data: { offre: Offre.community, offre_fin: null, organisation_id: null } }),
            db.organisation.delete({ where: { id_organisation: id } }),
        ]);
        return { ok: true };
    }

    async ajouterMembre(id: string, mail: string) {
        await this.organisation(id);
        const u = await db.user.findUnique({ where: { mail: mail.trim().toLowerCase() }, select: { id_user: true, organisation_id: true } });
        if (!u) throw new HttpException(404, "Aucun compte avec cette adresse. La personne doit d’abord s’inscrire.");
        if (u.organisation_id && u.organisation_id !== id) {
            throw new HttpException(409, "Ce compte appartient déjà à une autre organisation. Retire-le d’abord de celle-ci.");
        }
        await db.user.update({ where: { id_user: u.id_user }, data: { offre: Offre.organisation, offre_fin: null, organisation_id: id } });
        return { ok: true };
    }

    /** Retire un membre : il repasse en Découverte. */
    async retirerMembre(id: string, userId: string) {
        const u = await db.user.findFirst({ where: { id_user: userId, organisation_id: id }, select: { id_user: true } });
        if (!u) throw new HttpException(404, "Ce compte n’est pas membre de cette organisation.");
        await db.user.update({ where: { id_user: userId }, data: { offre: Offre.community, offre_fin: null, organisation_id: null } });
        return { ok: true };
    }

    private async organisation(id: string) {
        const o = await db.organisation.findUnique({ where: { id_organisation: id }, select: { id_organisation: true } });
        if (!o) throw new HttpException(404, "Organisation introuvable");
        return o;
    }
}

const service = new AbonnementService();

/** Middleware : refuse avec 402 les comptes sans formule payante ni essai en cours. */
export async function exigerPremium(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
        if (!req.user) throw new HttpException(401, "Unauthorized");
        await service.exigerPremium(req.user.id_user);
        next();
    } catch (err) {
        next(err);
    }
}

/* --------------------------- Rappel de fin d'essai --------------------------- */

const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Envoie l'e-mail « Plus que N jours d'essai » aux comptes dont l'essai finit dans 3 jours au plus.
 * Une seule fois par essai (colonne rappel_essai_at, remise à zéro quand l'admin change la formule).
 */
export async function envoyerRappelsFinEssai(joursAvant = 3) {
    const { MailService } = await import("./MailService");
    const mail = new MailService();
    const maintenant = new Date();
    const comptes = await db.user.findMany({
        where: {
            offre: Offre.essai,
            role: { not: "admin" },
            rappel_essai_at: null,
            offre_fin: { gt: maintenant, lte: new Date(maintenant.getTime() + joursAvant * JOUR_MS) },
        },
        select: { id_user: true, mail: true, pseudo: true, offre_fin: true },
        take: 500,
    });
    let envoyes = 0;
    for (const u of comptes) {
        const fin = u.offre_fin as Date;
        const debut = new Date(fin.getTime() - TARIFS.essaiJours * JOUR_MS);
        try {
            const [textesOfficiels, notes] = await Promise.all([
                db.article.count({ where: { flux: { officiel: true }, date_publication: { gte: debut } } }),
                db.noteCauri.count({ where: { user_id: u.id_user, createdAt: { gte: debut } } }),
            ]);
            await mail.sendFinEssaiEmail(u.mail, u.pseudo, {
                joursRestants: Math.max(1, Math.ceil((fin.getTime() - maintenant.getTime()) / JOUR_MS)),
                fin,
                textesOfficiels,
                notes,
                plusMensuel: TARIFS.plusMensuel,
                organisationParUtilisateur: TARIFS.organisationParUtilisateur,
            });
            await db.user.update({ where: { id_user: u.id_user }, data: { rappel_essai_at: new Date() } });
            envoyes++;
        } catch (err) {
            console.error(`[fin-essai]: échec pour ${u.mail} :`, err instanceof Error ? err.message : err);
        }
    }
    return { candidats: comptes.length, envoyes };
}
