import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import JSZip from "jszip";
import { bandesPng, dessinerPapier, docxAvecCorps, papierPdf } from "./modeles/papierEnTete";
import { docxVersPdf, docxVierge } from "./modeles/formats";
import { POLICES, policesPdf, rFonts, texteImprimable, typographie, type Typographie } from "./modeles/polices";
import { LIBELLES_CATEGORIES, filtreCategories, sansDoublons, type Categorie } from "./modeles/categories";
import fs from "fs/promises";
import { db } from "../config/db";
import { HttpException } from "../utils/HttpExceptions";
import { controlerDocument, type TypeDocument } from "../utils/documentSafety";

export const TYPES_NOTE = ["revue_de_presse", "note_synthese", "note_veille", "note_alerte", "note_profil"] as const;
export type TypeNote = (typeof TYPES_NOTE)[number];

type ArticleRevue = {
    titre: string;
    resume: string | null;
    description: string | null;
    lien: string;
    date_publication: Date | null;
    createdAt: Date;
    categorie: string | null;
    flux: { nom: string };
};

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const dateLongue = (d: Date) => `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;

/** Polices standard du PDF : on remplace les caractères hors de leur alphabet (WinAnsi). */
export function winAnsi(s: string) {
    return s
        .replace(/[‘’ʼ]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, "-")
        .replace(/…/g, "...")
        .replace(/[  ]/g, " ")
        .replace(/[^\x20-\x7e -ÿŒœŸ€]/g, "")
        .trim();
}

export function couper(texte: string, font: PDFFont, taille: number, largeur: number): string[] {
    const lignes: string[] = [];
    let ligne = "";
    for (const mot of texte.split(/\s+/).filter(Boolean)) {
        const essai = ligne ? `${ligne} ${mot}` : mot;
        if (font.widthOfTextAtSize(essai, taille) <= largeur) ligne = essai;
        else {
            if (ligne) lignes.push(ligne);
            // Mot plus long que la ligne (adresse web) : on le coupe
            let reste = mot;
            while (font.widthOfTextAtSize(reste, taille) > largeur && reste.length > 1) {
                let n = reste.length;
                while (n > 1 && font.widthOfTextAtSize(reste.slice(0, n), taille) > largeur) n--;
                lignes.push(reste.slice(0, n));
                reste = reste.slice(n);
            }
            ligne = reste;
        }
    }
    if (ligne) lignes.push(ligne);
    return lignes;
}

export const echapperXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const texteSimple = (s: string | null) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export class RevueDePresseService {
    /* ------------------------------ Modèles ------------------------------ */

    async uploadTemplate(userId: string, nom: string, contenu: Buffer, typeNote: TypeNote = "revue_de_presse") {
        const type = await controlerDocument(contenu);
        const nb = await db.modelePdf.count({ where: { user_id: userId } });
        if (nb >= 30) throw new HttpException(400, "Tu as déjà 30 modèles. Supprimes-en un avant d’en ajouter.");
        const base = nom.replace(/\.(pdf|docx)$/i, "").replace(/[^\p{L}\p{N} ._()'-]/gu, "").trim().slice(0, 120) || "Modèle";
        const modele = await db.modelePdf.create({
            data: { user: { connect: { id_user: userId } }, nom: `${base}.${type}`, type, contenu: new Uint8Array(contenu), taille: contenu.length, type_note: typeNote },
            select: { id_modele: true, nom: true, type: true, taille: true, type_note: true, createdAt: true },
        });
        return { ...modele, disponible: true };
    }

    async getMesTemplates(userId: string) {
        const modeles = await db.modelePdf.findMany({
            where: { user_id: userId },
            orderBy: { createdAt: "desc" },
            select: { id_modele: true, nom: true, type: true, taille: true, type_note: true, createdAt: true, chemin_fichier: true },
        });
        // Les anciens modèles étaient sur le disque du conteneur : perdus s'il a été recréé
        const avecContenu = new Set(
            (
                await db.modelePdf.findMany({
                    where: { user_id: userId, contenu: { not: null } },
                    select: { id_modele: true },
                })
            ).map((m) => m.id_modele)
        );
        return Promise.all(
            modeles.map(async ({ chemin_fichier, ...m }) => ({
                ...m,
                disponible:
                    avecContenu.has(m.id_modele) ||
                    (chemin_fichier ? await fs.access(chemin_fichier).then(() => true, () => false) : false),
            }))
        );
    }

    async supprimerTemplate(userId: string, id_modele: string) {
        await this.assertOwnsTemplate(userId, id_modele);
        await db.$transaction([
            db.revueDePresse.deleteMany({ where: { modele_id: id_modele, user_id: userId } }),
            db.modelePdf.delete({ where: { id_modele } }),
        ]);
    }

    async assertOwnsTemplate(userId: string, id_modele: string) {
        const modele = await db.modelePdf.findUnique({ where: { id_modele } });
        if (!modele || modele.user_id !== userId) throw new HttpException(404, "Modèle introuvable");
        return modele;
    }

    async octetsModele(modele: { contenu: Uint8Array | null; chemin_fichier: string | null }): Promise<Buffer> {
        if (modele.contenu) return Buffer.from(modele.contenu);
        if (modele.chemin_fichier) {
            const b = await fs.readFile(modele.chemin_fichier).catch(() => null);
            if (b) return b;
        }
        throw new HttpException(410, "Le fichier de ce modèle a été perdu lors d’une mise à jour. Supprime-le et charge-le à nouveau.");
    }

    /* ------------------------------ Revue ------------------------------- */

    async genererRevue(
        userId: string,
        params: { modele_id: string; titre: string; dossier_id?: string; flux_ids?: string[]; jours?: number; categories?: Categorie[] }
    ) {
        const modele = await this.assertOwnsTemplate(userId, params.modele_id);
        const jours = Math.min(31, Math.max(1, params.jours ?? 7));

        let fluxIds = params.flux_ids ?? [];
        if (params.dossier_id) {
            const dossier = await db.dossier.findUnique({ where: { id_dossier: params.dossier_id }, select: { user_id: true } });
            if (!dossier || dossier.user_id !== userId) throw new HttpException(404, "Enquête introuvable");
            fluxIds = (await db.dossierFlux.findMany({ where: { dossier_id: params.dossier_id } })).map((d) => d.flux_id);
            if (fluxIds.length === 0) throw new HttpException(400, "Cette enquête ne suit encore aucune source.");
        }

        // Seulement les sources accessibles : suivies, ou du catalogue
        const depuis = new Date(Date.now() - jours * 86_400_000);
        const trouves: ArticleRevue[] = await db.article.findMany({
            where: {
                flux_id: { in: fluxIds },
                flux: { OR: [{ subscribers: { some: { user_id: userId } } }, { is_suggestion: true }] },
                OR: [{ date_publication: { gte: depuis } }, { date_publication: null, createdAt: { gte: depuis } }],
                ...(params.categories?.length ? { AND: [filtreCategories(params.categories)] } : {}),
            },
            orderBy: [{ date_publication: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
            take: 80,
            select: {
                titre: true,
                resume: true,
                description: true,
                lien: true,
                date_publication: true,
                createdAt: true,
                categorie: true,
                flux: { select: { nom: true } },
            },
        });
        const articles = sansDoublons(trouves).slice(0, 40);
        if (articles.length === 0) {
            throw new HttpException(
                404,
                params.categories?.length
                    ? `Aucun article de ces catégories ces ${jours} derniers jours. Choisis d’autres catégories ou une période plus longue.`
                    : `Aucun article publié par ces sources ces ${jours} derniers jours. Choisis d’autres sources ou une période plus longue.`
            );
        }

        const octets = await this.octetsModele(modele);
        const format: TypeDocument = modele.type === "docx" ? "docx" : "pdf";
        const titre = params.titre.trim().slice(0, 160);
        const u = await db.user.findUnique({ where: { id_user: userId }, select: { police_titres: true, police_texte: true } });
        const { docx, pdf } = await this.deuxFormats(octets, format, titre, articles, jours, params.categories, typographie(u));
        const contenu = format === "docx" ? docx : pdf;

        return db.revueDePresse.create({
            data: {
                user: { connect: { id_user: userId } },
                modele: { connect: { id_modele: modele.id_modele } },
                dossier_id: params.dossier_id ?? null,
                titre,
                contenu: new Uint8Array(contenu),
                contenu_pdf: new Uint8Array(pdf),
                contenu_docx: new Uint8Array(docx),
                format,
                nb_articles: articles.length,
            },
            select: { id_revue: true, titre: true, format: true, nb_articles: true, createdAt: true },
        });
    }

    /**
     * Word et PDF. Modèle Word : PDF converti du Word (LibreOffice), sinon PDF simple.
     * Modèle PDF : Word vierge avec l'en-tête et le pied du modèle en image.
     */
    private async deuxFormats(octets: Buffer, format: TypeDocument, titre: string, articles: ArticleRevue[], jours: number, categories: Categorie[] | undefined, typo: Typographie) {
        if (format === "docx") {
            const docx = await this.genererDocx(octets, titre, articles, jours, categories, typo);
            const pdf = (await docxVersPdf(docx)) ?? (await this.genererPdf(null, titre, articles, jours, categories, typo));
            return { docx, pdf };
        }
        const pdf = await this.genererPdf(octets, titre, articles, jours, categories, typo);
        const docx = await this.genererDocx(await docxVierge(await bandesPng(octets)), titre, articles, jours, categories, typo);
        return { docx, pdf };
    }

    /** Par catégorie, dans l'ordre du sommaire ; les articles sans catégorie à la fin. */
    private grouper(articles: ArticleRevue[], demandees: Categorie[] = []) {
        const parCategorie = new Map<string, ArticleRevue[]>();
        const ordre = [...Object.keys(LIBELLES_CATEGORIES), "autres"];
        for (const c of ordre) parCategorie.set(c, []);
        // Article pas encore classé, retenu pour une seule catégorie demandée : il va dans celle-là
        const parDefaut = demandees.length === 1 ? demandees[0] : "autres";
        for (const a of articles) parCategorie.get(a.categorie && a.categorie in LIBELLES_CATEGORIES ? a.categorie : parDefaut)!.push(a);
        return new Map([...parCategorie].filter(([, l]) => l.length).map(([c, l]) => [LIBELLES_CATEGORIES[c] ?? "Autres", l]));
    }

    /**
     * PDF : seule la revue est écrite. Du modèle, on ne reprend que l'en-tête et le pied de page
     * (leur dessin seulement : ni liens, ni actions, ni formulaires), jamais son contenu d'exemple.
     */
    private async genererPdf(modele: Buffer | null, titre: string, articles: ArticleRevue[], jours: number, categories: Categorie[] | undefined, typo: Typographie): Promise<Buffer> {
        const doc = await PDFDocument.create();
        const papier = await papierPdf(doc, modele);
        const W = papier.largeur;
        const pol = await policesPdf(doc, typo);
        const font = pol.texte;
        const gras = pol.texteGras;
        const k = pol.echelleTitre;
        const encre = rgb(0.08, 0.08, 0.11);
        const gris = rgb(0.31, 0.31, 0.33);
        const indigo = rgb(0.29, 0.29, 0.64);

        const marge = Math.round(W * 0.09);
        const largeur = W - 2 * marge;

        let page!: PDFPage;
        let y = 0;
        const nouvellePage = () => {
            page = doc.addPage([W, papier.hauteur]);
            dessinerPapier(page, papier);
            y = papier.haut;
        };
        const ecrire = (texte: string, f: PDFFont, taille: number, couleur = encre, interligne = 1.35) => {
            for (const l of couper(texteImprimable(texte), f, taille, largeur)) {
                if (y - taille < papier.bas) nouvellePage();
                page.drawText(l, { x: marge, y: y - taille, size: taille, font: f, color: couleur });
                y -= taille * interligne;
            }
        };

        nouvellePage();
        ecrire(titre, pol.titre, 22 * k, encre, 1.15);
        y -= 4;
        ecrire(`${dateLongue(new Date())} - ${articles.length} articles des ${jours} derniers jours`, font, 10, gris);
        y -= 14;

        for (const [rubrique, liste] of this.grouper(articles, categories)) {
            if (y - 60 < papier.bas) nouvellePage();
            y -= 6;
            ecrire(rubrique, pol.titre, 15 * k, indigo, 1.15);
            y -= 4;
            for (const a of liste) {
                if (y - 50 < papier.bas) nouvellePage();
                ecrire(a.titre, gras, 12, encre, 1.3);
                const resume = texteSimple(a.resume ?? a.description);
                if (resume) ecrire(resume.length > 420 ? `${resume.slice(0, 417)}...` : resume, font, 10, gris, 1.4);
                ecrire(`${a.flux.nom} - ${dateLongue(a.date_publication ?? a.createdAt)} - ${a.lien}`, font, 8, indigo);
                y -= 10;
            }
        }
        return Buffer.from(await doc.save());
    }

    /**
     * Word : seule la revue est écrite. Du modèle, on garde les en-têtes et pieds de page, les styles,
     * la mise en page et un éventuel logo en tête ; son contenu d'exemple est retiré.
     */
    private async genererDocx(modele: Buffer, titre: string, articles: ArticleRevue[], jours: number, categories: Categorie[] | undefined, typo: Typographie): Promise<Buffer> {
        const zip = await JSZip.loadAsync(modele);
        const styles = (await zip.file("word/styles.xml")?.async("string")) ?? "";

        // Identifiant d'un style d'après son nom (« heading 1 » s'appelle Titre1, Heading1… selon la langue)
        const styleId = (nom: string) => {
            for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
                if (new RegExp(`<w:name w:val="${nom}"`, "i").test(m[2])) return m[1];
            }
            return null;
        };
        const h1 = styleId("heading 1") ?? styleId("Title");
        const h2 = styleId("heading 2");

        const kT = POLICES[typo.titres].echelleTitre;
        const run = (t: string, o: { gras?: boolean; taille?: number; couleur?: string; titre?: boolean } = {}) =>
            `<w:r><w:rPr>${rFonts(o.titre ? typo.titres : typo.texte)}${o.gras ? "<w:b/>" : ""}${o.couleur ? `<w:color w:val="${o.couleur}"/>` : ""}${o.taille ? `<w:sz w:val="${o.taille * 2}"/>` : ""}</w:rPr><w:t xml:space="preserve">${echapperXml(t)}</w:t></w:r>`;
        const para = (contenu: string, style?: string | null, apres = 120) =>
            `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}<w:spacing w:after="${apres}"/></w:pPr>${contenu}</w:p>`;

        const now = new Date();
        let corps = para(run(titre, { titre: true, gras: true, taille: Math.round(22 * kT) }), h1, 80);
        corps += para(run(`${dateLongue(now)} · ${articles.length} articles des ${jours} derniers jours`, { couleur: "505055", taille: 10 }), null, 240);
        for (const [rubrique, liste] of this.grouper(articles, categories)) {
            corps += para(run(rubrique, { titre: true, gras: true, taille: Math.round(15 * kT), couleur: "4B4BA4" }), h2, 120);
            for (const a of liste) {
                const resume = texteSimple(a.resume ?? a.description);
                corps += para(run(a.titre, { gras: true, taille: 12 }), null, 40);
                if (resume) corps += para(run(resume.length > 600 ? `${resume.slice(0, 597)}…` : resume, { taille: 10 }), null, 40);
                corps += para(run(`${a.flux.nom} · ${dateLongue(a.date_publication ?? a.createdAt)} · ${a.lien}`, { taille: 8, couleur: "4B4BA4" }), null, 200);
            }
        }
        return docxAvecCorps(modele, corps, { titre, date: dateLongue(now) }, typo);
    }

    async getRevue(userId: string, id_revue: string, voulu?: "pdf" | "docx") {
        const revue = await db.revueDePresse.findUnique({ where: { id_revue } });
        if (!revue || revue.user_id !== userId) throw new HttpException(404, "Revue introuvable");
        // Format demandé s'il a été produit (revues récentes), sinon le format d'origine
        const autre = voulu === "pdf" ? revue.contenu_pdf : voulu === "docx" ? revue.contenu_docx : null;
        if (voulu && autre) return { titre: revue.titre, format: voulu, contenu: Buffer.from(autre) };
        let contenu: Buffer | null = revue.contenu ? Buffer.from(revue.contenu) : null;
        if (!contenu && revue.chemin_fichier) contenu = await fs.readFile(revue.chemin_fichier).catch(() => null);
        if (!contenu) throw new HttpException(410, "Le fichier de cette revue n’existe plus. Génère-la à nouveau.");
        return { titre: revue.titre, format: revue.format, contenu };
    }

    async getMesRevues(userId: string) {
        return db.revueDePresse.findMany({
            where: { user_id: userId },
            orderBy: { createdAt: "desc" },
            take: 50,
            select: {
                id_revue: true,
                titre: true,
                format: true,
                nb_articles: true,
                createdAt: true,
                modele: { select: { nom: true } },
            },
        });
    }
}
