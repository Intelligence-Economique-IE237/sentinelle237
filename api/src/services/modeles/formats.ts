/**
 * Chaque revue et chaque note existe en Word et en PDF.
 * - Modèle Word : le PDF est la conversion fidèle du Word (LibreOffice sur le serveur).
 * - Modèle PDF : le Word part d'un document vierge, avec l'en-tête et le pied du modèle en image.
 * - Sans modèle : Word vierge et PDF simple.
 */
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import JSZip from "jszip";
import type { BandesPng } from "./papierEnTete";

/* --------------------------- Word vierge -------------------------------- */

const W_NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:b/><w:color w:val="15151C"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="15151C"/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="4B4BA4"/><w:sz w:val="26"/></w:rPr></w:style>
</w:styles>`;

/** Image ancrée à la page (pleine largeur), pour l'en-tête ou le pied de page. */
function imageAncree(rid: string, id: number, largeurPt: number, hauteurPt: number, enBas: boolean, hauteurPagePt: number) {
    const emu = (pt: number) => Math.round(pt * 12700);
    const y = enBas ? emu(hauteurPagePt - hauteurPt) : 0;
    return `<w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${y}</wp:posOffset></wp:positionV><wp:extent cx="${emu(largeurPt)}" cy="${emu(hauteurPt)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Papier ${id}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="papier${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(largeurPt)}" cy="${emu(hauteurPt)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
}

/** Word vierge au format de la page du modèle, avec son en-tête et son pied de page en image s'ils existent. */
export async function docxVierge(papier?: BandesPng | null): Promise<Buffer> {
    const zip = new JSZip();
    const largeur = papier?.largeur ?? 595.28;
    const hauteur = papier?.hauteur ?? 841.89;
    const tw = (pt: number) => Math.round(pt * 20);
    const marge = 0.09 * largeur;
    const haut = Math.max(56, (papier?.entete?.hauteur ?? 0) + 18);
    const bas = Math.max(56, (papier?.pied?.hauteur ?? 0) + 18);

    const relsDoc: string[] = ['<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'];
    let refs = "";
    if (papier?.entete) {
        zip.file("word/media/entete.png", papier.entete.png);
        zip.file(
            "word/header1.xml",
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W_NS}>${imageAncree("rIdImg", 1, largeur, papier.entete.hauteur, false, hauteur)}</w:hdr>`
        );
        zip.file(
            "word/_rels/header1.xml.rels",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/entete.png"/></Relationships>'
        );
        relsDoc.push('<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>');
        refs += '<w:headerReference w:type="default" r:id="rIdHdr"/>';
    }
    if (papier?.pied) {
        zip.file("word/media/pied.png", papier.pied.png);
        zip.file(
            "word/footer1.xml",
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W_NS}>${imageAncree("rIdImg", 2, largeur, papier.pied.hauteur, true, hauteur)}</w:ftr>`
        );
        zip.file(
            "word/_rels/footer1.xml.rels",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/pied.png"/></Relationships>'
        );
        relsDoc.push('<Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>');
        refs += '<w:footerReference w:type="default" r:id="rIdFtr"/>';
    }

    zip.file(
        "[Content_Types].xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${papier?.entete ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ""}${papier?.pied ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ""}</Types>`
    );
    zip.file(
        "_rels/.rels",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    );
    zip.file(
        "word/_rels/document.xml.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relsDoc.join("")}</Relationships>`
    );
    zip.file("word/styles.xml", STYLES);
    zip.file(
        "word/document.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W_NS}><w:body><w:p/><w:sectPr>${refs}<w:pgSz w:w="${tw(largeur)}" w:h="${tw(hauteur)}"/><w:pgMar w:top="${tw(haut)}" w:right="${tw(marge)}" w:bottom="${tw(bas)}" w:left="${tw(marge)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`
    );
    return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

/* ---------------------- Word → PDF (LibreOffice) ------------------------ */

const SOFFICE = process.env.SOFFICE_BIN || "soffice";
let file: Promise<unknown> = Promise.resolve();

/**
 * PDF fidèle d'un Word, par LibreOffice sans interface. Une conversion à la fois (mémoire du serveur).
 * Renvoie null si LibreOffice n'est pas installé ou échoue : l'appelant produit alors un PDF simple.
 */
export function docxVersPdf(docx: Buffer): Promise<Buffer | null> {
    const tache = file.then(async () => {
        const dossier = await mkdtemp(path.join(tmpdir(), "s237-pdf-"));
        try {
            const entree = path.join(dossier, "document.docx");
            await writeFile(entree, docx);
            await new Promise<void>((ok, ko) =>
                execFile(
                    SOFFICE,
                    ["--headless", "--norestore", "--nolockcheck", `-env:UserInstallation=file://${dossier}/profil`, "--convert-to", "pdf", "--outdir", dossier, entree],
                    { timeout: 120_000 },
                    (err) => (err ? ko(err) : ok())
                )
            );
            return await readFile(path.join(dossier, "document.pdf"));
        } catch (e) {
            console.warn("[formats] conversion Word → PDF impossible :", e instanceof Error ? e.message.split("\n")[0] : e);
            return null;
        } finally {
            await rm(dossier, { recursive: true, force: true }).catch(() => undefined);
        }
    });
    file = tache.catch(() => undefined);
    return tache;
}
