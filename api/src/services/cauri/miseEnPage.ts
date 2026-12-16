/**
 * Cauri IA : met la note rédigée dans le modèle de l'utilisateur, au même format que lui.
 * - Word : le document du modèle est gardé (en-têtes, pieds, styles). Repères {{titre}}, {{date}},
 *   {{contenu}} ; sans {{contenu}}, la note est ajoutée avant la fin du document. Les rubriques
 *   déjà écrites dans le modèle sont remplies sur place quand le modèle en contient.
 * - PDF : la première page du modèle sert de papier à en-tête. Sans modèle, page A4 blanche.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFEmbeddedPage } from "pdf-lib";
import JSZip from "jszip";
import { couper, dateLongue, echapperXml, winAnsi } from "../RevueDePresseService";
import type { ReponseCauri } from "./structures";

export type SourceNote = { n: number; titre: string; source: string; lien: string; date: Date };

type Entete = { titre: string; libelle: string; periode: string };

/* --------------------------------- PDF --------------------------------- */

export async function notePdf(modele: Buffer | null, entete: Entete, note: ReponseCauri, sources: SourceNote[]): Promise<Buffer> {
    const doc = await PDFDocument.create();
    let fond: PDFEmbeddedPage | null = null;
    let W = 595.28;
    let H = 841.89;
    if (modele) {
        const [p] = await doc.embedPdf(await PDFDocument.load(modele), [0]);
        fond = p;
        W = p.width;
        H = p.height;
    }
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const gras = await doc.embedFont(StandardFonts.HelveticaBold);
    const encre = rgb(0.08, 0.08, 0.11);
    const gris = rgb(0.31, 0.31, 0.33);
    const indigo = rgb(0.29, 0.29, 0.64);

    const marge = Math.round(W * 0.09);
    const haut = fond ? H * 0.83 : H - marge;
    const bas = fond ? H * 0.1 : marge;
    const largeur = W - 2 * marge;

    let page!: PDFPage;
    let y = 0;
    const nouvellePage = () => {
        page = doc.addPage([W, H]);
        if (fond) page.drawPage(fond, { x: 0, y: 0, width: W, height: H });
        y = haut;
    };
    const ecrire = (texte: string, f: PDFFont, taille: number, couleur = encre, interligne = 1.4, retrait = 0) => {
        for (const l of couper(winAnsi(texte), f, taille, largeur - retrait)) {
            if (y - taille < bas) nouvellePage();
            page.drawText(l, { x: marge + retrait, y: y - taille, size: taille, font: f, color: couleur });
            y -= taille * interligne;
        }
    };

    nouvellePage();
    ecrire(entete.libelle.toUpperCase(), gras, 9, indigo);
    y -= 2;
    ecrire(entete.titre, gras, 19, encre, 1.25);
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
        ecrire(r.titre, gras, 13, indigo, 1.3);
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
        ecrire("Sources", gras, 11, indigo);
        for (const s of sources) ecrire(`[${s.n}] ${s.source} - ${s.titre} (${dateLongue(s.date)}) ${s.lien}`, font, 8, gris, 1.35);
    }
    y -= 10;
    if (y - 20 < bas) nouvellePage();
    ecrire("Note rédigée par Cauri IA à partir des articles cités. À relire avant diffusion.", font, 7.5, gris);
    return Buffer.from(await doc.save());
}

/* --------------------------------- Word -------------------------------- */

const texteDuParagraphe = (p: string) =>
    [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)]
        .map((t) => t[1])
        .join("")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
const cle = (s: string) =>
    s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/^\s*(?:[ivxlc]+|\d+|[a-z])[.)\-–]\s+/i, "")
        .replace(/[^a-z0-9]+/gi, " ")
        .trim()
        .toLowerCase();

export async function noteDocx(modele: Buffer, entete: Entete, note: ReponseCauri, sources: SourceNote[]): Promise<Buffer> {
    const zip = await JSZip.loadAsync(modele);
    let docXml = await zip.file("word/document.xml")!.async("string");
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

    const run = (t: string, o: { gras?: boolean; taille?: number; couleur?: string } = {}) =>
        `<w:r><w:rPr>${o.gras ? "<w:b/>" : ""}${o.couleur ? `<w:color w:val="${o.couleur}"/>` : ""}${o.taille ? `<w:sz w:val="${o.taille * 2}"/>` : ""}</w:rPr><w:t xml:space="preserve">${echapperXml(t)}</w:t></w:r>`;
    const para = (contenu: string, style?: string | null, apres = 120, retrait = 0) =>
        `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}<w:spacing w:after="${apres}"/>${retrait ? `<w:ind w:left="${retrait}" w:hanging="240"/>` : ""}</w:pPr>${contenu}</w:p>`;
    const corpsRubrique = (r: ReponseCauri["rubriques"][number]) =>
        r.paragraphes.map((p) => para(run(p), null, 120)).join("") +
        r.puces.map((p) => (puce ? para(run(p), puce, 60) : para(run(`• ${p}`), null, 60, 480))).join("");

    const now = new Date();
    const restantes = [...note.rubriques];

    // Rubriques déjà présentes dans le modèle : on écrit sous chaque titre, à la place du texte d'exemple
    const paragraphes = [...docXml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((m) => ({ xml: m[0], i: m.index! }));
    const titresModele = paragraphes
        .map((p) => ({ ...p, cle: cle(texteDuParagraphe(p.xml)) }))
        .filter((p) => p.cle && restantes.some((r) => cle(r.titre) === p.cle));
    if (titresModele.length >= 2) {
        // Du dernier au premier, pour garder les positions valables
        for (let k = titresModele.length - 1; k >= 0; k--) {
            const t = titresModele[k];
            const r = restantes.find((x) => cle(x.titre) === t.cle);
            if (!r) continue;
            const debut = t.i + t.xml.length;
            // Fin : le prochain titre reconnu, sinon le repère {{contenu}} ou la fin du corps
            const suivant = titresModele[k + 1]?.i ?? fin(docXml, debut);
            const entre = docXml.slice(debut, suivant);
            // Seul le texte d'exemple part (vide, [..], « … », « rédiger ici », lorem) ; le reste
            // (signature, tableau, mention fixe) est gardé après la rubrique
            const garde = entre.replace(/<w:p\b[\s\S]*?<\/w:p>/g, (p) => (exemple(texteDuParagraphe(p)) ? "" : p));
            docXml = docXml.slice(0, debut) + corpsRubrique(r) + garde + docXml.slice(suivant);
            restantes.splice(restantes.indexOf(r), 1);
        }
    }

    let corps = "";
    if (!docXml.includes("{{titre}}")) {
        corps += para(run(entete.libelle.toUpperCase(), { gras: true, taille: 9, couleur: "4B4BA4" }), null, 40);
        corps += para(run(entete.titre, h1 ? {} : { gras: true, taille: 18 }), h1, 80);
        corps += para(run(`${dateLongue(now)} · ${entete.periode}`, { couleur: "505055", taille: 10 }), null, 240);
    }
    if (note.resume && restantes.length === note.rubriques.length) corps += para(run(note.resume), null, 200);
    for (const r of restantes) {
        corps += para(run(r.titre, h2 ? {} : { gras: true, taille: 13, couleur: "4B4BA4" }), h2, 120);
        corps += corpsRubrique(r);
    }
    if (sources.length) {
        corps += para(run("Sources", h2 ? {} : { gras: true, taille: 12, couleur: "4B4BA4" }), h2, 80);
        for (const s of sources) {
            corps += para(run(`[${s.n}] ${s.source} — ${s.titre} (${dateLongue(s.date)}) ${s.lien}`, { taille: 8, couleur: "505055" }), null, 40);
        }
    }
    corps += para(run("Note rédigée par Cauri IA à partir des articles cités. À relire avant diffusion.", { taille: 7, couleur: "737377" }), null, 0);

    docXml = docXml.split("{{titre}}").join(echapperXml(entete.titre)).split("{{date}}").join(dateLongue(now));
    const repere = docXml.match(/<w:p\b(?:(?!<\/w:p>)[\s\S])*?\{\{contenu\}\}(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/);
    if (repere) docXml = docXml.replace(repere[0], () => corps);
    else {
        const i = fin(docXml, 0);
        docXml = docXml.slice(0, i) + corps + docXml.slice(i);
    }
    zip.file("word/document.xml", docXml);
    return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

const exemple = (t: string) =>
    !t || /^[\s.…_\-]*$/.test(t) || /^\[.*\]$/.test(t) || /\{\{(?!titre|date|contenu)[^}]*\}\}/.test(t) ||
    /lorem ipsum|r[ée]diger ici|ins[ée]rer ici|texte ici|à compl[ée]ter|xxx/i.test(t);

/** Position d'insertion en fin de corps : avant {{contenu}}, sinon avant le dernier sectPr. */
function fin(docXml: string, depuis: number) {
    const rep = docXml.indexOf("{{contenu}}", depuis);
    if (rep > -1) return Math.max(docXml.lastIndexOf("<w:p>", rep), docXml.lastIndexOf("<w:p ", rep));
    const finBody = docXml.lastIndexOf("</w:body>");
    const sect = docXml.lastIndexOf("<w:sectPr");
    return sect > -1 && sect < finBody ? sect : finBody;
}
