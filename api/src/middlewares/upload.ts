import multer from "multer";
import path from "path";

/**
 * Modèles de notes (PDF ou Word .docx) : gardés en mémoire puis contrôlés
 * (voir utils/documentSafety) et stockés en base. Le type annoncé par le navigateur
 * n'est qu'un premier filtre : le contenu réel est vérifié ensuite.
 */
const MODELE_MIME_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/zip",
];

export const uploadModele = multer({
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (![".pdf", ".docx"].includes(ext) || !MODELE_MIME_TYPES.includes(file.mimetype)) {
            return cb(new Error("Seuls les fichiers PDF et Word (.docx) sont acceptés"));
        }
        cb(null, true);
    },
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

/** Ancien nom, gardé pour compatibilité. */
export const uploadPdfTemplate = uploadModele;

/** Logos de flux envoyés depuis l'admin : gardés en mémoire puis stockés en base (data URL). */
export const LOGO_MIME_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "image/x-icon",
    "image/vnd.microsoft.icon",
];

export const uploadLogo = multer({
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        if (!LOGO_MIME_TYPES.includes(file.mimetype)) return cb(new Error("Formats acceptés : PNG, JPG, WEBP, GIF, SVG ou ICO"));
        cb(null, true);
    },
    limits: { fileSize: 1024 * 1024 },
});

/** Photo de profil : gardée en mémoire puis recompressée par sharp (10 Mo au plus avant compression). */
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];

export const uploadAvatar = multer({
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        if (!AVATAR_MIME_TYPES.includes(file.mimetype)) return cb(new Error("Formats acceptés : JPG, PNG, WEBP ou HEIC"));
        cb(null, true);
    },
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

/** Image d'une annonce par e-mail : JPG, PNG ou WebP, 5 Mo au plus, recompressée ensuite par sharp. */
export const IMAGE_ANNONCE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const uploadImageAnnonce = multer({
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        if (!IMAGE_ANNONCE_MIME_TYPES.includes(file.mimetype)) return cb(new Error("Formats acceptés : JPG, PNG ou WebP"));
        cb(null, true);
    },
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
