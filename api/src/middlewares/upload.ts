import multer from "multer";
import path from "path";
import fs from "fs";

const { UPLOADS_DIR } = process.env as { [key: string]: string };
const templatesDir = path.join(UPLOADS_DIR || "./uploads", "templates");
fs.mkdirSync(templatesDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, templatesDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

export const uploadPdfTemplate = multer({
    storage,
    fileFilter: (_req, file, cb) => {
        if (file.mimetype !== "application/pdf") return cb(new Error("Seuls les fichiers PDF sont acceptés"));
        cb(null, true);
    },
    limits: { fileSize: 10 * 1024 * 1024 },
});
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
