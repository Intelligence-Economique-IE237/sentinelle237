/**
 * Support client dans l'application : une conversation par abonné avec l'équipe.
 * - L'abonné écrit depuis Aide → Écrire au support ; les admins sont prévenus (push, et e-mail si
 *   SUPPORT_EMAIL est défini).
 * - Un admin répond depuis Admin → Support ; l'abonné est prévenu en push.
 */
import { Role } from "@prisma/client";
import { db } from "../config/db";
import { HttpException } from "../utils/HttpExceptions";
import { getFrontendUrl } from "../utils/frontendUrl";
import PushService from "./PushService";
import { MailService } from "./MailService";

const push = new PushService();
const mail = new MailService();
const MAX_PAR_HEURE = 20;

const selectionMessage = { id_message: true, auteur: true, texte: true, createdAt: true, auteur_id: true } as const;

async function pseudos(ids: (string | null)[]) {
    const uniques = [...new Set(ids.filter((x): x is string => !!x))];
    if (!uniques.length) return new Map<string, string>();
    const u = await db.user.findMany({ where: { id_user: { in: uniques } }, select: { id_user: true, pseudo: true } });
    return new Map(u.map((x) => [x.id_user, x.pseudo]));
}

export class SupportService {
    /* ------------------------------- Abonné ------------------------------ */

    /** Conversation de l'abonné ; l'ouvrir marque les réponses comme lues. */
    async monFil(userId: string) {
        const fil = await db.supportFil.findUnique({
            where: { user_id: userId },
            include: { messages: { orderBy: { createdAt: "asc" }, take: 200, select: selectionMessage } },
        });
        if (!fil) return { fil: null, messages: [] };
        if (fil.non_lus_client) await db.supportFil.update({ where: { id_fil: fil.id_fil }, data: { non_lus_client: 0 } });
        const noms = await pseudos(fil.messages.map((m) => m.auteur_id));
        return {
            fil: { id_fil: fil.id_fil, statut: fil.statut },
            messages: fil.messages.map(({ auteur_id, ...m }) => ({ ...m, nom: m.auteur === "support" ? (auteur_id && noms.get(auteur_id)) || "Équipe Sentinelle237" : null })),
        };
    }

    async nonLusClient(userId: string) {
        const fil = await db.supportFil.findUnique({ where: { user_id: userId }, select: { non_lus_client: true } });
        return fil?.non_lus_client ?? 0;
    }

    async ecrire(userId: string, texte: string) {
        const recent = await db.supportMessage.count({
            where: { fil: { user_id: userId }, auteur: "client", createdAt: { gte: new Date(Date.now() - 3_600_000) } },
        });
        if (recent >= MAX_PAR_HEURE) throw new HttpException(429, "Tu as envoyé beaucoup de messages en une heure. L’équipe va te répondre.");

        const fil = await db.supportFil.upsert({
            where: { user_id: userId },
            create: { user_id: userId, non_lus_support: 1 },
            update: { statut: "ouvert", non_lus_support: { increment: 1 }, derniere_activite: new Date() },
        });
        const message = await db.supportMessage.create({ data: { fil_id: fil.id_fil, auteur: "client", texte }, select: selectionMessage });
        void this.prevenirEquipe(userId, texte).catch(() => undefined);
        return { ...message, nom: null };
    }

    private async prevenirEquipe(userId: string, texte: string) {
        const client = await db.user.findUnique({ where: { id_user: userId }, select: { pseudo: true, mail: true } });
        const admins = await db.user.findMany({ where: { role: Role.admin }, select: { id_user: true } });
        await Promise.all(
            admins.map((a) =>
                push.sendToUser(a.id_user, null, {
                    title: `Support · ${client?.pseudo ?? "un abonné"}`,
                    body: texte.slice(0, 160),
                    url: "/admin?vue=support",
                    tag: `support-${userId}`,
                })
            )
        );
        const adresse = process.env.SUPPORT_EMAIL?.trim();
        if (adresse && client) {
            await mail.sendAnnonceEmail(
                adresse,
                "équipe",
                `Support : message de ${client.pseudo}`,
                `${client.pseudo} (${client.mail}) a écrit :\n\n${texte}`,
                `${getFrontendUrl()}/admin?vue=support`
            );
        }
    }

    /* -------------------------------- Admin ------------------------------ */

    async fils(statut?: string, q?: string) {
        const fils = await db.supportFil.findMany({
            where: {
                ...(statut === "ouvert" || statut === "resolu" ? { statut } : {}),
                ...(q ? { user: { OR: [{ pseudo: { contains: q, mode: "insensitive" } }, { mail: { contains: q, mode: "insensitive" } }] } } : {}),
            },
            orderBy: [{ non_lus_support: "desc" }, { derniere_activite: "desc" }],
            take: 100,
            include: {
                user: { select: { id_user: true, pseudo: true, mail: true, avatar: true, organisation: true } },
                messages: { orderBy: { createdAt: "desc" }, take: 1, select: { texte: true, auteur: true, createdAt: true } },
            },
        });
        const [ouverts, nonLus] = await Promise.all([
            db.supportFil.count({ where: { statut: "ouvert" } }),
            db.supportFil.aggregate({ _sum: { non_lus_support: true } }),
        ]);
        return {
            fils: fils.map(({ messages, ...f }) => ({ ...f, dernier: messages[0] ?? null })),
            ouverts,
            nonLus: nonLus._sum.non_lus_support ?? 0,
        };
    }

    async filAdmin(id: string) {
        const fil = await db.supportFil.findUnique({
            where: { id_fil: id },
            include: {
                user: { select: { id_user: true, pseudo: true, mail: true, avatar: true, organisation: true, fonction: true, region: true, createdAt: true } },
                messages: { orderBy: { createdAt: "asc" }, take: 500, select: selectionMessage },
            },
        });
        if (!fil) throw new HttpException(404, "Conversation introuvable");
        if (fil.non_lus_support) await db.supportFil.update({ where: { id_fil: id }, data: { non_lus_support: 0 } });
        const noms = await pseudos(fil.messages.map((m) => m.auteur_id));
        return {
            ...fil,
            non_lus_support: 0,
            messages: fil.messages.map(({ auteur_id, ...m }) => ({ ...m, nom: m.auteur === "support" ? (auteur_id && noms.get(auteur_id)) || "Équipe" : null })),
        };
    }

    async repondre(adminId: string, id: string, texte: string) {
        const fil = await db.supportFil.findUnique({ where: { id_fil: id }, select: { id_fil: true, user_id: true } });
        if (!fil) throw new HttpException(404, "Conversation introuvable");
        const [message] = await db.$transaction([
            db.supportMessage.create({ data: { fil_id: id, auteur: "support", auteur_id: adminId, texte }, select: selectionMessage }),
            db.supportFil.update({ where: { id_fil: id }, data: { non_lus_client: { increment: 1 }, derniere_activite: new Date() } }),
        ]);
        void push
            .sendToUser(fil.user_id, null, { title: "Réponse du support Sentinelle237", body: texte.slice(0, 160), url: "/aide?support=1", tag: "support" })
            .catch(() => 0);
        const noms = await pseudos([adminId]);
        const { auteur_id: _a, ...m } = message;
        return { ...m, nom: noms.get(adminId) ?? "Équipe" };
    }

    async changerStatut(id: string, statut: "ouvert" | "resolu") {
        return db.supportFil.update({ where: { id_fil: id }, data: { statut } }).catch(() => {
            throw new HttpException(404, "Conversation introuvable");
        });
    }
}
