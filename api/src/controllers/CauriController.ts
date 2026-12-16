import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../middlewares/Auth";
import { HttpException } from "../utils/HttpExceptions";
import { CauriService } from "../services/cauri/CauriService";

const cauri = new CauriService();
const MIME = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

const avecUtilisateur =
    (fn: (userId: string, req: AuthRequest, res: Response) => Promise<void>) => async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            await fn(req.user.id_user, req, res);
        } catch (err) {
            next(err);
        }
    };

export default class CauriController {
    etat = avecUtilisateur(async (_u, _req, res) => {
        const e = await cauri.etat();
        // Le détail technique (version, modèle) ne sert qu'à l'admin
        res.json({ disponible: e.disponible, enAttente: e.enAttente + e.enCours, dureeMoyenneS: e.dureeMoyenneS });
    });

    etatAdmin = avecUtilisateur(async (_u, _req, res) => {
        res.json(await cauri.etat());
    });

    demander = avecUtilisateur(async (userId, req, res) => {
        res.status(202).json({ note: await cauri.demander(userId, req.body) });
    });

    lister = avecUtilisateur(async (userId, _req, res) => {
        res.json({ notes: await cauri.mesNotes(userId) });
    });

    une = avecUtilisateur(async (userId, req, res) => {
        res.json({ note: await cauri.uneNote(userId, req.params.id as string) });
    });

    supprimer = avecUtilisateur(async (userId, req, res) => {
        await cauri.supprimer(userId, req.params.id as string);
        res.status(204).end();
    });

    telecharger = avecUtilisateur(async (userId, req, res) => {
        const voulu = req.query.format === "pdf" || req.query.format === "docx" ? req.query.format : undefined;
        const { titre, format, contenu } = await cauri.fichier(userId, req.params.id as string, voulu);
        const ext = format === "docx" ? "docx" : "pdf";
        const nom = `${titre.replace(/[\\/:*?"<>|]+/g, " ").trim() || "note"}.${ext}`;
        res.setHeader("Content-Type", MIME[ext]);
        res.setHeader("Content-Disposition", `attachment; filename="note.${ext}"; filename*=UTF-8''${encodeURIComponent(nom)}`);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");
        res.status(200).send(contenu);
    });
}
