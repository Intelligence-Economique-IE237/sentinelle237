/**
 * Cauri IA : met la note rédigée au format du modèle de l'utilisateur.
 * Le fichier produit ne contient que la note : du modèle, on ne reprend que l'habillage
 * (en-tête, pied de page, logo, styles), jamais son contenu d'exemple.
 * Sans modèle : PDF sur page A4 blanche.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import JSZip from "jszip";
import { dessinerPapier, docxAvecCorps, papierPdf } from "../modeles/papierEnTete";
import { couper, dateLongue, echapperXml } from "../RevueDePresseService";
import { POLICES, TYPO_DEFAUT, policesPdf, rFonts, texteImprimable, type Typographie } from "../modeles/polices";
import type { ReponseCauri } from "./structures";

export type SourceNote = { n: number; titre: string; source: string; lien: string; date: Date };

type Entete = { titre: string; libelle: string; periode: string };

/* --------------------------------- PDF --------------------------------- */

export async function notePdf(modele: Buffer | null, entete: Entete, note: ReponseCauri, sources: SourceNote[], typo: Typographie = TYPO_DEFAUT): Promise<Buffer> {
    const doc = await PDFDocument.create();
    const papier = await papierPdf(doc, modele);
    const W = papier.largeur;
    const H = papier.hauteur;
    const pol = await policesPdf(doc, typo);
    const font = pol.texte;
    const gras = pol.texteGras;
    const k = pol.echelleTitre;
    const encre = rgb(0.08, 0.08, 0.11);
    const gris = rgb(0.31, 0.31, 0.33);
    const indigo = rgb(0.29, 0.29, 0.64);

    const marge = Math.round(W * 0.09);
    const haut = papier.haut;
    const bas = papier.bas;
    const largeur = W - 2 * marge;

    let page!: PDFPage;
    let y = 0;
    const nouvellePage = () => {
        page = doc.addPage([W, H]);
        dessinerPapier(page, papier);
        y = haut;
    };
    const ecrire = (texte: string, f: PDFFont, taille: number, couleur = encre, interligne = 1.4, retrait = 0) => {
        for (const l of couper(texteImprimable(texte), f, taille, largeur - retrait)) {
            if (y - taille < bas) nouvellePage();
            page.drawText(l, { x: marge + retrait, y: y - taille, size: taille, font: f, color: couleur });
            y -= taille * interligne;
        }
    };

    nouvellePage();
    ecrire(entete.libelle.toUpperCase(), gras, 9, indigo);
    y -= 2;
    ecrire(entete.titre, pol.titre, 21 * k, encre, 1.15);
    y -= 2;
    ecrire(`${dateLongue(new Date())} - ${entete.periode}`, font, 10, gris);
    y -= 12;
    if (note.resume) {
        ecrire(note.resume, font, 11, encre, 1.45);
        y -= 8;
    }
    for (const r of note.rubriques) {
        if (y - 70 < bas) nouvellePage();
        y -= 6;
        ecrire(r.titre, pol.titre, 14 * k, indigo, 1.15);
        y -= 2;
        for (const p of r.paragraphes) {
            ecrire(p, font, 10.5, encre, 1.45);
            y -= 5;
        }
        for (const p of r.puces) {
            const avant = y;
            ecrire(p, font, 10.5, encre, 1.45, 14);
            // Puce sur la première ligne (si la ligne n'a pas changé de page)
            if (y < avant) page.drawText("-", { x: marge + 3, y: Math.min(avant, haut) - 10.5, size: 10.5, font, color: indigo });
            y -= 3;
        }
        y -= 4;
    }
    if (sources.length) {
        if (y - 60 < bas) nouvellePage();
        y -= 8;
        ecrire("Sources", pol.titre, 12 * k, indigo, 1.15);
        for (const s of sources) ecrire(`[${s.n}] ${s.source} - ${s.titre} (${dateLongue(s.date)}) ${s.lien}`, font, 8, gris, 1.35);
    }
    y -= 10;
    if (y - 20 < bas) nouvellePage();
    ecrire("Note rédigée par Cauri IA à partir des articles cités. À relire avant diffusion.", font, 7.5, gris);
    return Buffer.from(await doc.save());
}

/* --------------------------------- Word -------------------------------- */

export async function noteDocx(modele: Buffer, entete: Entete, note: ReponseCauri, sources: SourceNote[], typo: Typographie = TYPO_DEFAUT): Promise<Buffer> {
    const zip = await JSZip.loadAsync(modele);
    const styles = (await zip.file("word/styles.xml")?.async("string")) ?? "";
    const styleId = (nom: string) => {
        for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
            if (new RegExp(`<w:name w:val="${nom}"`, "i").test(m[2])) return m[1];
        }
        return null;
    };
    const h1 = styleId("heading 1") ?? styleId("Title");
    const h2 = styleId("heading 2") ?? styleId("heading 1");
    const puce = styleId("List Bullet") ?? styleId("List Paragraph");

    const kT = POLICES[typo.titres].echelleTitre;
    const run = (t: string, o: { gras?: boolean; taille?: number; couleur?: string; titre?: boolean } = {}) =>
        `<w:r><w:rPr>${rFonts(o.titre ? typo.titres : typo.texte)}${o.gras ? "<w:b/>" : ""}${o.couleur ? `<w:color w:val="${o.couleur}"/>` : ""}${o.taille ? `<w:sz w:val="${o.taille * 2}"/>` : ""}</w:rPr><w:t xml:space="preserve">${echapperXml(t)}</w:t></w:r>`;
    const para = (contenu: string, style?: string | null, apres = 120, retrait = 0) =>
        `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}<w:spacing w:after="${apres}"/>${retrait ? `<w:ind w:left="${retrait}" w:hanging="240"/>` : ""}</w:pPr>${contenu}</w:p>`;
    const corpsRubrique = (r: ReponseCauri["rubriques"][number]) =>
        r.paragraphes.map((p) => para(run(p), null, 120)).join("") +
        r.puces.map((p) => (puce ? para(run(p), puce, 60) : para(run(`• ${p}`), null, 60, 480))).join("");

    const now = new Date();
    let corps = "";
    corps += para(run(entete.libelle.toUpperCase(), { gras: true, taille: 9, couleur: "4B4BA4" }), null, 40);
    corps += para(run(entete.titre, { titre: true, gras: true, taille: Math.round(21 * kT) }), h1, 80);
    corps += para(run(`${dateLongue(now)} · ${entete.periode}`, { couleur: "505055", taille: 10 }), null, 240);
    if (note.resume) corps += para(run(note.resume), null, 200);
    for (const r of note.rubriques) {
        corps += para(run(r.titre, { titre: true, gras: true, taille: Math.round(14 * kT), couleur: "4B4BA4" }), h2, 120);
        corps += corpsRubrique(r);
    }
    if (sources.length) {
        corps += para(run("Sources", { titre: true, gras: true, taille: Math.round(12 * kT), couleur: "4B4BA4" }), h2, 80);
        for (const s of sources) {
            corps += para(run(`[${s.n}] ${s.source} — ${s.titre} (${dateLongue(s.date)}) ${s.lien}`, { taille: 8, couleur: "505055" }), null, 40);
        }
    }
    corps += para(run("Note rédigée par Cauri IA à partir des articles cités. À relire avant diffusion.", { taille: 7, couleur: "737377" }), null, 0);

    return docxAvecCorps(modele, corps, { titre: entete.titre, date: dateLongue(now) }, typo);
}
