import type { Response, NextFunction } from "express";
import { RevueDePresseService, TYPES_NOTE, type TypeNote } from "../services/RevueDePresseService";
import type { AuthRequest } from "../middlewares/Auth";
import { HttpException } from "../utils/HttpExceptions";

const revueDePresseService = new RevueDePresseService();

const MIME = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

export default class RevueController {
    async uploadTemplate(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            const file = (req as AuthRequest & { file?: { buffer: Buffer; originalname: string } }).file;
            if (!file) throw new HttpException(400, "Choisis un fichier PDF ou Word (.docx)");
            const typeNote = TYPES_NOTE.includes(req.body?.type_note) ? (req.body.type_note as TypeNote) : "revue_de_presse";
            // Nom envoyé en latin1 par multer : on le relit en UTF-8
            const nom = Buffer.from(file.originalname, "latin1").toString("utf8");
            const modele = await revueDePresseService.uploadTemplate(req.user.id_user, nom, file.buffer, typeNote);
            res.status(201).json({ modele });
        } catch (err) {
            next(err);
        }
    }

    async getMesTemplates(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            res.status(200).json({ templates: await revueDePresseService.getMesTemplates(req.user.id_user) });
        } catch (err) {
            next(err);
        }
    }

    async supprimerTemplate(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            await revueDePresseService.supprimerTemplate(req.user.id_user, req.params.id as string);
            res.status(204).end();
        } catch (err) {
            next(err);
        }
    }

    async genererRevue(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            const revue = await revueDePresseService.genererRevue(req.user.id_user, req.body);
            res.status(201).json({ revue });
        } catch (err) {
            next(err);
        }
    }

    async getMesRevues(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            res.status(200).json({ revues: await revueDePresseService.getMesRevues(req.user.id_user) });
        } catch (err) {
            next(err);
        }
    }

    async telecharger(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) throw new HttpException(401, "Unauthorized");
            const voulu = req.query.format === "pdf" || req.query.format === "docx" ? req.query.format : undefined;
            const { titre, format, contenu } = await revueDePresseService.getRevue(req.user.id_user, req.params.id as string, voulu);
            const ext = format === "docx" ? "docx" : "pdf";
            const nom = `${titre.replace(/[\\/:*?"<>|]+/g, " ").trim() || "revue"}.${ext}`;
            res.setHeader("Content-Type", MIME[ext]);
            res.setHeader("Content-Disposition", `attachment; filename="revue.${ext}"; filename*=UTF-8''${encodeURIComponent(nom)}`);
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Cache-Control", "private, no-store");
            res.status(200).send(contenu);
        } catch (err) {
            next(err);
        }
    }
}
