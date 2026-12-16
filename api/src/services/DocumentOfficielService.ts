/**
 * Lecture des documents officiels (PDF) collectés sur les sites sans RSS :
 * texte intégral, résumé de tête, et repérage des PDF scannés (image sans texte).
 * Un PDF scanné n'est pas lu (pas de reconnaissance de texte) : il est signalé avec son lien.
 */
import { PDFParse } from "pdf-parse";
import { WebPageFeedService } from "./WebPageFeedService";

const web = new WebPageFeedService();
const TEXTE_MAX = 100_000;
/** En dessous, le PDF est considéré comme scanné */
const TEXTE_MIN = 200;

/** Lignes d'en-tête administratif qui ne disent rien du contenu */
const ENTETE =
    /^(r[ée]publique du cameroun|republic of cameroon|paix[\s–-]+travail[\s–-]+patrie|peace[\s–-]+work[\s–-]+fatherland|minist[eè]re .{0,80}|ministry .{0,80}|secr[ée]tariat g[ée]n[ée]ral|cabinet|[-–_*.\s]+|page \d+.*|\d+|--\s*\d+\s+of\s+\d+\s*--)$/i;

export type LectureDocument = { texte: string | null; resume: string | null; scanne: boolean; pages: number };

export async function lireDocument(url: string): Promise<LectureDocument> {
    const { octets } = await web.telechargerDocument(url);
    if (octets.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw new Error("le fichier n'est pas un PDF");
    }
    const parser = new PDFParse({ data: octets });
    try {
        const r = await parser.getText();
        // pdf-parse sépare les pages par « -- 1 of 3 -- » : ce n'est pas du texte du document
        const brut = (r.text ?? "").replace(/\u0000/g, "").replace(/^\s*--\s*\d+\s+of\s+\d+\s*--\s*$/gm, "");
        const lignes = brut
            .split(/\n+/)
            .map((l) => l.replace(/\s+/g, " ").trim())
            .filter(Boolean);
        const texte = lignes.join("\n").slice(0, TEXTE_MAX);
        const utile = texte.replace(/[\s\W\d]+/g, "");
        if (utile.length < TEXTE_MIN) return { texte: null, resume: null, scanne: true, pages: r.total ?? 0 };

        // Résumé de tête : on saute l'en-tête administratif, on garde ~600 caractères de phrases
        const corps = lignes.filter((l) => !ENTETE.test(l));
        let resume = "";
        for (const l of corps) {
            if (resume.length > 560) break;
            resume += (resume ? " " : "") + l;
        }
        resume = resume.length > 620 ? `${resume.slice(0, 617).replace(/\s+\S*$/, "")}…` : resume;
        return { texte, resume: resume || null, scanne: false, pages: r.total ?? 0 };
    } finally {
        await parser.destroy().catch(() => undefined);
    }
}
