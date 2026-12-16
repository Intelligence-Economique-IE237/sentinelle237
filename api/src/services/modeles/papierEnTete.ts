/**
 * Papier à en-tête d'un modèle : on ne reprend du modèle que son habillage (en-tête, pied de page,
 * logo, styles). Son contenu d'exemple n'apparaît jamais dans le document produit.
 *
 * - PDF : on repère les bandes d'en-tête et de pied de page, puis on n'en reprend qu'une image.
 *   Les lignes répétées d'une page à l'autre près des bords (titre courant, numéro de page)
 *   délimitent les bandes. L'image ne contient que ces bandes : aucun texte du modèle ne se
 *   retrouve dans le fichier produit. Un modèle d'une seule page sans texte au milieu (papier à
 *   lettre) est repris entier, en vectoriel.
 * - Word : on garde les en-têtes et pieds de page (fichiers header/footer), les styles et la mise
 *   en page ; le corps du modèle est remplacé par la revue ou la note. Seul un logo placé en tête
 *   du corps est conservé.
 */
import { PDFDocument, type PDFEmbeddedPage, type PDFImage, type PDFPage } from "pdf-lib";
import JSZip from "jszip";
import { embarquerPolicesDocx, type Typographie } from "./polices";

/* --------------------------------- PDF --------------------------------- */

type Ligne = { texte: string; y: number; h: number };

export type PapierPdf = {
    largeur: number;
    hauteur: number;
    /** Ce qui est dessiné sur chaque page : la page entière (papier à lettre) ou des bandes en image */
    bandes: ({ page: PDFEmbeddedPage; x: number; y: number } | { image: PDFImage; x: number; y: number; largeur: number; hauteur: number })[];
    /** Zone libre pour écrire, en points depuis le bas de la page */
    haut: number;
    bas: number;
};

const cleLigne = (t: string) =>
    t
        .toLowerCase()
        .replace(/\d+/g, "#")
        .replace(/\s+/g, " ")
        .trim();

async function lignesParPage(octets: Buffer): Promise<{ hauteur: number; lignes: Ligne[] }[]> {
    const { getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(octets));
    const pages: { hauteur: number; lignes: Ligne[] }[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) {
        const p = await pdf.getPage(i);
        const hauteur = p.getViewport({ scale: 1 }).height;
        const contenu = await p.getTextContent();
        // Regroupe les morceaux de texte par ligne (même hauteur à 2 pt près)
        const parY = new Map<number, Ligne>();
        for (const it of contenu.items as { str?: string; transform?: number[]; height?: number }[]) {
            if (!it.str?.trim() || !it.transform) continue;
            const y = Math.round(it.transform[5] / 2) * 2;
            const l = parY.get(y) ?? { texte: "", y, h: it.height || Math.abs(it.transform[3]) || 10 };
            l.texte += ` ${it.str}`;
            l.h = Math.max(l.h, it.height || 0);
            parY.set(y, l);
        }
        pages.push({ hauteur, lignes: [...parY.values()] });
    }
    return pages;
}

/**
 * Bandes d'en-tête et de pied de page d'un modèle PDF.
 * Renvoie les limites en points depuis le bas : l'en-tête va de `haut` au sommet, le pied du bas à `bas`.
 */
async function bandes(octets: Buffer, H: number): Promise<{ page: number; haut: number; bas: number; entier: boolean }> {
    let pages: { hauteur: number; lignes: Ligne[] }[] = [];
    try {
        pages = await lignesParPage(octets);
    } catch {
        return { page: 0, haut: H * 0.84, bas: H * 0.08, entier: false };
    }
    const moitie = H / 2;

    if (pages.length >= 2) {
        // Lignes présentes sur au moins deux pages, à la même hauteur : titre courant, pagination
        const vues = new Map<string, { pages: Set<number>; ys: number[]; h: number }>();
        pages.forEach((p, i) => {
            for (const l of p.lignes) {
                const k = `${cleLigne(l.texte)}@${Math.round(l.y / 6)}`;
                const v = vues.get(k) ?? { pages: new Set<number>(), ys: [], h: l.h };
                v.pages.add(i);
                v.ys.push(l.y);
                vues.set(k, v);
            }
        });
        const repetees = [...vues.values()].filter((v) => v.pages.size >= 2);
        // Seulement près des bords : un exemple qui se répète au milieu n'est pas un en-tête
        const enHaut = repetees.filter((v) => Math.min(...v.ys) > H * 0.82);
        const enBas = repetees.filter((v) => Math.max(...v.ys) < H * 0.14);
        if (enHaut.length || enBas.length) {
            // Page d'où l'on prend le dessin : la première qui porte ces lignes répétées
            const source = Math.min(...[...enHaut, ...enBas].flatMap((v) => [...v.pages]));
            // Seul le bloc collé au bord compte : on s'arrête au premier vide (un exemple qui se
            // répète juste en dessous, au même endroit sur chaque page, n'est pas l'en-tête)
            const bloc = (lignes: { y: number; h: number }[], depuisLeHaut: boolean) => {
                const triees = [...lignes].sort((a, b) => (depuisLeHaut ? b.y - a.y : a.y - b.y));
                const gardees = triees.slice(0, 1);
                for (const l of triees.slice(1)) {
                    const prec = gardees[gardees.length - 1];
                    if (Math.abs(prec.y - l.y) > Math.max(prec.h, l.h) * 2.2) break;
                    gardees.push(l);
                }
                return gardees;
            };
            const lh = bloc(enHaut.map((v) => ({ y: Math.min(...v.ys), h: v.h })), true);
            const lb = bloc(enBas.map((v) => ({ y: Math.max(...v.ys), h: v.h })), false);
            const haut = lh.length ? Math.min(...lh.map((l) => l.y)) - 10 : H - 24;
            const bas = lb.length ? Math.max(...lb.map((l) => l.y + l.h)) + 8 : 24;
            return { page: source, haut: Math.max(haut, H * 0.8), bas: Math.min(bas, H * 0.16), entier: false };
        }
    }

    // Une seule page (ou rien de répété) : papier à lettre si le milieu est vide
    const p = pages[0];
    const milieu = (p?.lignes ?? []).filter((l) => l.y < H * 0.8 && l.y > H * 0.12).reduce((n, l) => n + l.texte.length, 0);
    if (milieu < 200) {
        const textes = p?.lignes ?? [];
        const haut = Math.min(H * 0.86, ...textes.filter((l) => l.y > moitie).map((l) => l.y - 10));
        const bas = Math.max(H * 0.07, ...textes.filter((l) => l.y <= moitie).map((l) => l.y + l.h + 8));
        return { page: 0, haut, bas, entier: true };
    }
    // Page pleine d'exemple : on ne garde que le haut et le bas de la page
    return { page: 0, haut: H * 0.84, bas: H * 0.08, entier: false };
}

/** Prépare le papier à en-tête dans `doc` ; sans modèle, page A4 blanche. */
export async function papierPdf(doc: PDFDocument, modele: Buffer | null): Promise<PapierPdf> {
    if (!modele) {
        const W = 595.28;
        const H = 841.89;
        return { largeur: W, hauteur: H, bandes: [], haut: H - 54, bas: 54 };
    }
    const source = await PDFDocument.load(modele);
    const premiere = source.getPage(0);
    const { width: W, height: H } = premiere.getSize();
    const b = await bandes(modele, H);

    if (b.entier) {
        const [entiere] = await doc.embedPdf(source, [b.page]);
        return { largeur: W, hauteur: H, bandes: [{ page: entiere, x: 0, y: 0 }], haut: b.haut - 18, bas: b.bas + 18 };
    }
    // Bandes en image (216 dpi) : le contenu d'exemple du modèle ne passe pas dans le fichier
    const liste: PapierPdf["bandes"] = [];
    const png = await bandesPng(modele, b);
    if (png?.entete) liste.push({ image: await doc.embedPng(png.entete.png), x: 0, y: b.haut, largeur: W, hauteur: H - b.haut });
    if (png?.pied) liste.push({ image: await doc.embedPng(png.pied.png), x: 0, y: 0, largeur: W, hauteur: b.bas });
    return { largeur: W, hauteur: H, bandes: liste, haut: b.haut - 18, bas: b.bas + 18 };
}

export type BandesPng = {
    largeur: number;
    hauteur: number;
    entete: { png: Buffer; hauteur: number } | null;
    pied: { png: Buffer; hauteur: number } | null;
};

/**
 * En-tête et pied de page d'un modèle PDF, en images PNG (216 dpi), avec leur hauteur en points.
 * Servent au papier à en-tête du PDF produit et à l'en-tête du Word produit à partir d'un modèle PDF.
 */
export async function bandesPng(modele: Buffer, connues?: { page: number; haut: number; bas: number }): Promise<BandesPng | null> {
    try {
        const source = await PDFDocument.load(modele);
        const { width: W, height: H } = source.getPage(0).getSize();
        const b = connues ?? (await bandes(modele, H));
        const { renderPageAsImage } = await import("unpdf");
        const echelle = 3;
        // pdf-parse (collecte) installe ses propres Path2D / DOMMatrix globaux, d'une autre copie du
        // moteur de dessin : on prête les nôtres le temps du rendu, puis on remet les siens
        const canvas = await import("@napi-rs/canvas");
        const g = globalThis as Record<string, unknown>;
        const avant = { Path2D: g.Path2D, DOMMatrix: g.DOMMatrix, ImageData: g.ImageData };
        Object.assign(g, { Path2D: canvas.Path2D, DOMMatrix: canvas.DOMMatrix, ImageData: canvas.ImageData });
        let rendu: ArrayBuffer;
        try {
            rendu = await renderPageAsImage(new Uint8Array(modele), b.page + 1, { canvasImport: async () => canvas, scale: echelle });
        } finally {
            Object.assign(g, avant);
        }
        const png = Buffer.from(rendu);
        const sharp = (await import("sharp")).default;
        const meta = await sharp(png).metadata();
        const lp = meta.width ?? Math.round(W * echelle);
        const hp = meta.height ?? Math.round(H * echelle);
        const decoupe = async (haut: number, bas: number) => {
            const top = Math.max(0, Math.round((H - haut) * (hp / H)));
            const height = Math.min(hp - top, Math.round((haut - bas) * (hp / H)));
            if (height < 4) return null;
            return { png: await sharp(png).extract({ left: 0, top, width: lp, height }).png().toBuffer(), hauteur: haut - bas };
        };
        return {
            largeur: W,
            hauteur: H,
            entete: b.haut < H - 4 ? await decoupe(H, b.haut) : null,
            pied: b.bas > 4 ? await decoupe(b.bas, 0) : null,
        };
    } catch (e) {
        // Rendu impossible : page blanche plutôt que le contenu d'exemple du modèle
        console.error("[modeles] en-tête PDF non rendu :", e instanceof Error ? e.message : e);
        return null;
    }
}

export function dessinerPapier(page: PDFPage, papier: PapierPdf) {
    for (const b of papier.bandes) {
        if ("page" in b) page.drawPage(b.page, { x: b.x, y: b.y });
        else page.drawImage(b.image, { x: b.x, y: b.y, width: b.largeur, height: b.hauteur });
    }
}

/* --------------------------------- Word -------------------------------- */

/**
 * Remplace le corps du modèle Word par `corps`. On garde :
 * - les éléments en tête du corps qui portent une image (logo), avant le premier texte ;
 * - la mise en page finale (sectPr), qui relie les en-têtes et pieds de page.
 * Les repères {{titre}} et {{date}} des en-têtes et pieds de page sont remplis.
 */
export async function docxAvecCorps(modele: Buffer, corps: string, reperes: { titre: string; date: string }, typo?: Typographie): Promise<Buffer> {
    const zip = await JSZip.loadAsync(modele);
    const docXml = await zip.file("word/document.xml")!.async("string");
    const debutBody = docXml.indexOf(">", docXml.indexOf("<w:body")) + 1;
    const finBody = docXml.lastIndexOf("</w:body>");
    const interieur = docXml.slice(debutBody, finBody);
    const enfants = enfantsDuCorps(interieur);

    // Mise en page finale : le dernier enfant direct du corps (les sauts de section du modèle partent avec son contenu)
    const dernier = enfants[enfants.length - 1];
    const sect = dernier && dernier.startsWith("<w:sectPr") ? dernier : "";

    // Logo en tête du corps : éléments avec image, tant qu'aucun texte n'a été rencontré
    let logo = "";
    for (const el of enfants) {
        if (el.startsWith("<w:sectPr")) break;
        const texte = [...el.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join("").trim();
        const image = /<w:drawing\b|<w:pict\b/.test(el);
        // Un logo est une image seule (pas une zone de texte d'exemple)
        if (image && texte.length < 40 && !/<w:txbxContent\b/.test(el)) {
            logo += el.replace(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g, "");
            continue;
        }
        if (texte || image) break;
    }

    const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    // Garde-fou : si le logo repris casse la structure, on écrit sans lui
    const avecLogo = logo + corps + sect;
    const sur = equilibre(avecLogo) ? avecLogo : corps + sect;
    zip.file("word/document.xml", docXml.slice(0, debutBody) + sur + docXml.slice(finBody));

    // En-têtes et pieds de page : on garde tout, on remplit seulement les repères
    for (const nom of Object.keys(zip.files).filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n))) {
        const xml = await zip.file(nom)!.async("string");
        if (!xml.includes("{{")) continue;
        zip.file(
            nom,
            xml
                .split("{{titre}}")
                .join(echapper(reperes.titre))
                .split("{{date}}")
                .join(reperes.date)
                .replace(/\{\{contenu\}\}/g, "")
        );
    }
    if (typo) await embarquerPolicesDocx(zip, typo);
    return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

/* Découpage XML minimal, sans dépendance : balises ouvrantes, fermantes et autofermantes. */
const BALISE = /<(\/?)([A-Za-z][\w:.-]*)\b[^>]*?(\/?)>/g;

/** Enfants directs du corps du document (paragraphes, tableaux, contrôles de contenu, sectPr…). */
function enfantsDuCorps(xml: string): string[] {
    const enfants: string[] = [];
    let profondeur = 0;
    let debut = -1;
    for (const m of xml.matchAll(BALISE)) {
        if (m[0].startsWith("<?") || m[0].startsWith("<!")) continue;
        const fermante = m[1] === "/";
        const auto = m[3] === "/";
        if (!fermante && profondeur === 0) debut = m.index!;
        if (auto) {
            if (profondeur === 0) enfants.push(xml.slice(debut, m.index! + m[0].length));
            continue;
        }
        if (fermante) {
            profondeur--;
            if (profondeur === 0) enfants.push(xml.slice(debut, m.index! + m[0].length));
        } else profondeur++;
    }
    return enfants;
}

/** Vrai si chaque balise ouverte est refermée, dans l'ordre. */
function equilibre(xml: string): boolean {
    const pile: string[] = [];
    for (const m of xml.matchAll(BALISE)) {
        if (m[3] === "/") continue;
        if (m[1] === "/") {
            if (pile.pop() !== m[2]) return false;
        } else pile.push(m[2]);
    }
    return pile.length === 0;
}
