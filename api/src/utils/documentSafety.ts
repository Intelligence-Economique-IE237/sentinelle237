/**
 * Contrôle des documents envoyés comme modèles (PDF ou Word .docx).
 *
 * On ne se fie ni au nom ni au type annoncé par le navigateur : on lit le contenu.
 * Sont refusés : tout autre format, les PDF chiffrés ou contenant du code (JavaScript,
 * lancement de programme, fichiers joints, formulaires XFA, médias actifs), les documents
 * Word avec macros, objets OLE/ActiveX ou modèle distant, et les archives anormales
 * (bombe de décompression). Si un antivirus ClamAV est configuré (CLAMAV_HOST), le fichier
 * lui est aussi soumis ; s'il est configuré mais injoignable, le document est refusé.
 */
import net from "net";
import JSZip from "jszip";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream } from "pdf-lib";
import { HttpException } from "./HttpExceptions";

export type TypeDocument = "pdf" | "docx";

const TAILLE_MAX_DECOMPRESSEE = 60 * 1024 * 1024;
const ENTREES_MAX = 3000;

function refus(message: string): never {
    throw new HttpException(400, `Document refusé : ${message}`);
}

/* ------------------------------- PDF ------------------------------- */

// Mots-clés PDF qui déclenchent du code ou embarquent des fichiers
const PDF_INTERDITS: [RegExp, string][] = [
    [/\/JavaScript\b|\/JS\b/, "il contient du JavaScript"],
    [/\/Launch\b/, "il peut lancer un programme"],
    [/\/EmbeddedFiles?\b/, "il contient des fichiers joints"],
    [/\/RichMedia\b/, "il contient un média actif"],
    [/\/XFA\b/, "il contient un formulaire XFA"],
    [/\/SubmitForm\b|\/ImportData\b/, "il envoie ou importe des données"],
    [/\/GoToR\b|\/GoToE\b/, "il ouvre d’autres documents"],
];

async function verifierPdf(buf: Buffer) {
    // Le texte brut suffit pour repérer les mots-clés, y compris dans les objets non compressés.
    // Les flux d'objets compressés sont rares pour ces clés ; pdf-lib vérifie ensuite la structure.
    const brut = buf.toString("latin1");
    for (const [re, raison] of PDF_INTERDITS) if (re.test(brut)) refus(raison);
    // Noms hexadécimaux (#4A#61…) servant à masquer ces mots-clés
    if (/\/(?:[A-Za-z]*#[0-9A-Fa-f]{2}){2,}/.test(brut)) refus("il contient des noms masqués");
    if (/\/Encrypt\b/.test(brut)) refus("il est protégé par un mot de passe");

    try {
        const doc = await PDFDocument.load(buf, { updateMetadata: false });
        if (doc.getPageCount() === 0) refus("il ne contient aucune page");
        // Second passage sur les objets décodés (y compris ceux des flux d'objets compressés)
        const clesInterdites = new Set(["JavaScript", "JS", "Launch", "EmbeddedFile", "EmbeddedFiles", "RichMedia", "XFA", "SubmitForm", "ImportData", "GoToR", "GoToE"]);
        const examiner = (o: unknown, profondeur = 0): void => {
            if (profondeur > 6) return;
            const dict = o instanceof PDFStream ? o.dict : o instanceof PDFDict ? o : null;
            if (dict) {
                for (const [k, v] of dict.entries()) {
                    const nom = k.decodeText();
                    if (clesInterdites.has(nom)) refus("il contient du code ou des fichiers joints");
                    if (nom === "S" && v instanceof PDFName && clesInterdites.has(v.decodeText())) refus("il contient une action interdite");
                    if (v instanceof PDFDict || v instanceof PDFArray) examiner(v, profondeur + 1);
                }
            } else if (o instanceof PDFArray) {
                for (const v of o.asArray()) examiner(v, profondeur + 1);
            }
        };
        for (const [, obj] of doc.context.enumerateIndirectObjects()) examiner(obj);
        if (doc.getPageCount() > 50) refus("plus de 50 pages pour un modèle");
    } catch (err) {
        if (err instanceof HttpException) throw err;
        refus("le fichier PDF est illisible ou endommagé");
    }
}

/* ------------------------------- DOCX ------------------------------ */

async function verifierDocx(buf: Buffer) {
    let zip: JSZip;
    try {
        zip = await JSZip.loadAsync(buf, { checkCRC32: true });
    } catch {
        refus("le fichier Word est illisible ou endommagé");
    }
    const noms = Object.keys(zip.files);
    if (noms.length > ENTREES_MAX) refus("l’archive contient trop de fichiers");
    if (!zip.file("[Content_Types].xml") || !zip.file("word/document.xml")) refus("ce n’est pas un document Word (.docx)");

    // Taille décompressée annoncée (bombe de décompression)
    let total = 0;
    for (const n of noms) {
        const f = zip.files[n] as unknown as { _data?: { uncompressedSize?: number } };
        total += f._data?.uncompressedSize ?? 0;
        if (total > TAILLE_MAX_DECOMPRESSEE) refus("le document décompressé est anormalement volumineux");
        if (n.includes("..") || n.startsWith("/")) refus("chemin de fichier suspect dans l’archive");
    }

    for (const n of noms) {
        const bas = n.toLowerCase();
        if (bas.endsWith("vbaproject.bin") || bas.includes("vbadata")) refus("il contient des macros");
        if (bas.startsWith("word/activex/") || bas.endsWith(".ocx")) refus("il contient des contrôles ActiveX");
        if (bas.startsWith("word/embeddings/") && !/\.(png|jpe?g|gif|emf|wmf|xlsx|docx)$/.test(bas)) {
            refus("il contient des objets incorporés exécutables");
        }
        if (/\.(exe|dll|bat|cmd|js|vbs|ps1|scr|jar|msi|hta|lnk)$/.test(bas)) refus("il contient un programme");
    }

    const types = (await zip.file("[Content_Types].xml")!.async("string")).toLowerCase();
    if (types.includes("macroenabled") || types.includes("vbaproject")) refus("il contient des macros");

    // Relations externes dangereuses : modèle distant (injection de modèle), objets OLE liés, cadres
    for (const n of noms.filter((x) => x.endsWith(".rels"))) {
        const rels = await zip.file(n)!.async("string");
        for (const m of rels.matchAll(/<Relationship\b[^>]*>/gi)) {
            const r = m[0];
            if (!/TargetMode\s*=\s*"External"/i.test(r)) continue;
            if (/attachedTemplate|oleObject|subDocument|frame|package/i.test(r)) refus("il charge un contenu distant");
            if (/Target\s*=\s*"(?:file:|\\\\|mhtml:|ms-)/i.test(r)) refus("il pointe vers des fichiers locaux");
        }
    }

    const document = await zip.file("word/document.xml")!.async("string");
    if (/<w:object\b|<o:OLEObject\b|INCLUDEPICTURE\s+"http|DDEAUTO|\bDDE\b/i.test(document)) {
        refus("il contient des champs ou objets actifs");
    }
}

/* ------------------------------ ClamAV ----------------------------- */

function analyseClamav(buf: Buffer, host: string, port: number): Promise<string> {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection({ host, port });
        let reponse = "";
        socket.setTimeout(30_000, () => socket.destroy(new Error("délai dépassé")));
        socket.on("connect", () => {
            socket.write("zINSTREAM\0");
            const MORCEAU = 64 * 1024;
            for (let i = 0; i < buf.length; i += MORCEAU) {
                const part = buf.subarray(i, i + MORCEAU);
                const taille = Buffer.alloc(4);
                taille.writeUInt32BE(part.length);
                socket.write(taille);
                socket.write(part);
            }
            socket.write(Buffer.alloc(4));
        });
        socket.on("data", (d) => (reponse += d.toString()));
        socket.on("end", () => resolve(reponse.replace(/\0/g, "").trim()));
        socket.on("error", reject);
    });
}

async function verifierAntivirus(buf: Buffer) {
    const host = process.env.CLAMAV_HOST;
    if (!host) return;
    const port = Number(process.env.CLAMAV_PORT || 3310);
    let verdict: string;
    try {
        verdict = await analyseClamav(buf, host, port);
    } catch {
        throw new HttpException(503, "L’antivirus ne répond pas : le document n’a pas pu être vérifié. Réessaie dans un instant.");
    }
    if (/FOUND$/.test(verdict)) refus("l’antivirus y a détecté une menace");
    if (!/OK$/.test(verdict)) throw new HttpException(503, "L’antivirus n’a pas pu vérifier le document.");
}

/* ------------------------------ Entrée ----------------------------- */

/** Identifie et contrôle le document ; renvoie son type réel. */
export async function controlerDocument(buf: Buffer): Promise<TypeDocument> {
    if (buf.length < 8) refus("fichier vide");
    let type: TypeDocument;
    if (buf.subarray(0, 5).toString("latin1") === "%PDF-") type = "pdf";
    else if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) type = "docx";
    else refus("seuls les fichiers PDF et Word (.docx) sont acceptés");

    if (type === "pdf") await verifierPdf(buf);
    else await verifierDocx(buf);
    await verifierAntivirus(buf);
    return type;
}
