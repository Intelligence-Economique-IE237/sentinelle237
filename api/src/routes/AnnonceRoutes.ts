import { Router, type NextFunction, type Request, type Response } from "express";
import { Role } from "@prisma/client";
import Auth, { type AuthRequest } from "../middlewares/Auth";
import ValidateRequest from "../middlewares/ValidateRequest";
import { annonceSchema, apercuEmailSchema } from "../validations/AnnonceValidations";
import { AnnonceService } from "../services/AnnonceService";
import { uploadImageAnnonce } from "../middlewares/upload";
import { HttpException } from "../utils/HttpExceptions";

const router = Router();
const auth = new Auth();
const annonces = new AnnonceService();
const admin = auth.verifyRoles([Role.admin]);

const route =
    (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            await fn(req, res);
        } catch (err) {
            next(err);
        }
    };

/** Adresse publique de l'API (APP_URL, sinon celle de la requête, derrière le proxy). */
const baseApi = (req: Request) => (process.env.APP_URL?.trim() || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");

/** Envoi d'une image : erreurs de multer traduites (taille, format). */
const recevoirImage = (req: Request, res: Response, next: NextFunction) =>
    uploadImageAnnonce.single("image")(req, res, (err?: unknown) => {
        if (!err) return next();
        const code = (err as { code?: string }).code;
        next(new HttpException(400, code === "LIMIT_FILE_SIZE" ? "L’image dépasse 5 Mo." : err instanceof Error ? err.message : "Image refusée"));
    });

router
    // Utilisateur : annonces à afficher, et fermeture
    .get("/", route(async (req, res) => res.json({ annonces: await annonces.pourUtilisateur(req.user!.id_user) })))
    .post("/:id/lue", route(async (req, res) => {
        await annonces.marquerLue(req.user!.id_user, req.params.id as string);
        res.status(204).end();
    }))
    // Admin : envoi, aperçu du nombre de destinataires, historique
    .get("/admin", admin, route(async (_req, res) => res.json({ annonces: await annonces.historique() })))
    .get("/admin/apercu", admin, route(async (req, res) => res.json(await annonces.apercu(String(req.query.audience ?? "tous")))))
    .post("/admin/apercu-email", admin, ValidateRequest(apercuEmailSchema), route(async (req, res) => {
        res.type("html").send(await annonces.apercuEmail(req.user!.id_user, req.body));
    }))
    .post("/admin/images", admin, recevoirImage, route(async (req, res) => {
        if (!req.file) throw new HttpException(400, "Aucune image reçue.");
        const image = await annonces.enregistrerImage(req.user!.id_user, req.file);
        res.status(201).json({ ...image, url: `${baseApi(req)}/api/images/annonces/${image.id_image}` });
    }))
    .post("/admin", admin, ValidateRequest(annonceSchema), route(async (req, res) => res.status(201).json(await annonces.envoyer(req.user!.id_user, req.body))))
    .delete("/admin/:id", admin, route(async (req, res) => {
        await annonces.supprimer(req.params.id as string);
        res.status(204).end();
    }));

/** Images des annonces, publiques : les messageries les chargent sans être connectées. */
const images = Router();
images.get("/annonces/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const image = await annonces.image(req.params.id as string);
        if (!image) return res.status(404).end();
        res.set({
            "Content-Type": image.type,
            "Cache-Control": "public, max-age=31536000, immutable",
            "Cross-Origin-Resource-Policy": "cross-origin",
            "X-Content-Type-Options": "nosniff",
        });
        res.send(Buffer.from(image.donnees));
    } catch (err) {
        next(err);
    }
});

export { router as AnnonceRoutes, images as ImagesPubliquesRoutes };
