/**
 * Typographie des documents produits (revues de presse, notes Cauri).
 * Par défaut : titres en Tangerine (calligraphique), texte en Source Sans 3 (lisible).
 * L'abonné choisit les deux dans Cauri IA → Typographie.
 * Les polices (licence SIL OFL) sont livrées avec l'API, dans assets/polices :
 * intégrées au PDF, et embarquées dans le Word pour s'afficher même sans être installées.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { PDFDocument, PDFFont } from "pdf-lib";
import type JSZip from "jszip";

export const POLICES = {
    tangerine: { nom: "Tangerine", fichier: "Tangerine", titresSeulement: true, echelleTitre: 1.9 },
    "eb-garamond": { nom: "EB Garamond", fichier: "EBGaramond", titresSeulement: false, echelleTitre: 1.05 },
    outfit: { nom: "Outfit", fichier: "Outfit", titresSeulement: false, echelleTitre: 1 },
    "source-sans-3": { nom: "Source Sans 3", fichier: "SourceSans3", titresSeulement: false, echelleTitre: 1.05 },
} as const;
export type ClePolice = keyof typeof POLICES;
export const CLES_POLICES = Object.keys(POLICES) as ClePolice[];
export const POLICES_TEXTE = CLES_POLICES.filter((c) => !POLICES[c].titresSeulement);

export type Typographie = { titres: ClePolice; texte: ClePolice };
export const TYPO_DEFAUT: Typographie = { titres: "tangerine", texte: "source-sans-3" };

/** Typographie d'un abonné, avec repli sur le défaut si une valeur est inconnue. */
export function typographie(u?: { police_titres?: string | null; police_texte?: string | null } | null): Typographie {
    const titres = u?.police_titres && u.police_titres in POLICES ? (u.police_titres as ClePolice) : TYPO_DEFAUT.titres;
    const texte =
        u?.police_texte && u.police_texte in POLICES && !POLICES[u.police_texte as ClePolice].titresSeulement
            ? (u.police_texte as ClePolice)
            : TYPO_DEFAUT.texte;
    return { titres, texte };
}

const DOSSIER = path.resolve(__dirname, "../../../assets/polices");
const cache = new Map<string, Buffer>();
function octets(cle: ClePolice, gras: boolean): Buffer {
    const nom = `${POLICES[cle].fichier}-${gras ? "Bold" : "Regular"}.ttf`;
    let b = cache.get(nom);
    if (!b) {
        b = readFileSync(path.join(DOSSIER, nom));
        cache.set(nom, b);
    }
    return b;
}

/* --------------------------------- PDF --------------------------------- */

export type PolicesPdf = { titre: PDFFont; texte: PDFFont; texteGras: PDFFont; echelleTitre: number };

export async function policesPdf(doc: PDFDocument, typo: Typographie): Promise<PolicesPdf> {
    const fontkit = (await import("@pdf-lib/fontkit")).default;
    doc.registerFontkit(fontkit);
    // Pas de sous-ensemble : le découpage de pdf-lib perd des lettres avec certaines polices (Source Sans)
    const [titre, texte, texteGras] = await Promise.all([
        doc.embedFont(octets(typo.titres, true), { subset: false, features: { liga: false, clig: false, dlig: false } }),
        doc.embedFont(octets(typo.texte, false), { subset: false, features: { liga: false, clig: false, dlig: false } }),
        doc.embedFont(octets(typo.texte, true), { subset: false, features: { liga: false, clig: false, dlig: false } }),
    ]);
    return { titre, texte, texteGras, echelleTitre: POLICES[typo.titres].echelleTitre };
}

/** Retire ce qu'aucune police de texte ne sait dessiner (émojis, caractères de contrôle). */
export function texteImprimable(t: string) {
    return t
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F​-‏﻿]/g, "")
        .replace(/\p{Extended_Pictographic}/gu, "")
        .replace(/\s+/g, " ")
        .trim();
}

/* --------------------------------- Word -------------------------------- */

/** Propriétés de police d'un passage Word. */
export const rFonts = (cle: ClePolice) => {
    const n = POLICES[cle].nom;
    return `<w:rFonts w:ascii="${n}" w:hAnsi="${n}" w:cs="${n}" w:eastAsia="${n}"/>`;
};

/**
 * Polices obscurcies selon la norme Office (XOR des 32 premiers octets avec la clé GUID),
 * pour qu'elles s'affichent dans Word et LibreOffice sans être installées.
 */
function obscurcir(police: Buffer, cleGuid: string): Buffer {
    const hex = cleGuid.replace(/[{}-]/g, "");
    const cle = Buffer.alloc(16);
    for (let i = 0; i < 16; i++) cle[i] = parseInt(hex.substr(30 - i * 2, 2), 16);
    const out = Buffer.from(police);
    for (let i = 0; i < 32; i++) out[i] ^= cle[i % 16];
    return out;
}

export async function embarquerPolicesDocx(zip: JSZip, typo: Typographie) {
    const voulues: { cle: ClePolice; gras: boolean[] }[] = [
        { cle: typo.titres, gras: [true] },
        { cle: typo.texte, gras: [false, true] },
    ];
    // Une même police pour titres et texte : une seule entrée
    const parNom = new Map<ClePolice, Set<boolean>>();
    for (const v of voulues) for (const g of v.gras) parNom.set(v.cle, (parNom.get(v.cle) ?? new Set()).add(g));

    let table =
        (await zip.file("word/fontTable.xml")?.async("string")) ??
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"></w:fonts>';
    if (!/xmlns:r=/.test(table.slice(0, 600))) table = table.replace("<w:fonts ", '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    let rels =
        (await zip.file("word/_rels/fontTable.xml.rels")?.async("string")) ??
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';

    let n = 0;
    for (const [cle, graisses] of parNom) {
        const nom = POLICES[cle].nom;
        let embarques = "";
        for (const gras of graisses) {
            const guid = `{${randomUUID().toUpperCase()}}`;
            const rid = `rIdS237Police${++n}`;
            const fichier = `fonts/s237-${POLICES[cle].fichier}-${gras ? "Bold" : "Regular"}.odttf`;
            zip.file(`word/${fichier}`, obscurcir(octets(cle, gras), guid));
            rels = rels.replace(
                "</Relationships>",
                `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="${fichier}"/></Relationships>`
            );
            embarques += `<w:${gras ? "embedBold" : "embedRegular"} r:id="${rid}" w:fontKey="${guid}"/>`;
        }
        // On remplace une éventuelle entrée du modèle pour la même police
        table = table.replace(new RegExp(`<w:font w:name="${nom}"[\\s\\S]*?</w:font>`, "g"), "");
        table = table.replace("</w:fonts>", `<w:font w:name="${nom}"><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>${embarques}</w:font></w:fonts>`);
    }
    zip.file("word/fontTable.xml", table);
    zip.file("word/_rels/fontTable.xml.rels", rels);

    // Déclarations : type de fichier, lien du document vers la table des polices, réglage « polices incorporées »
    let types = (await zip.file("[Content_Types].xml")!.async("string")) as string;
    if (!/Extension="odttf"/i.test(types))
        types = types.replace("<Default ", '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Default ');
    if (!/PartName="\/word\/fontTable\.xml"/.test(types))
        types = types.replace(
            "</Types>",
            '<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/></Types>'
        );
    zip.file("[Content_Types].xml", types);

    let relsDoc = (await zip.file("word/_rels/document.xml.rels")!.async("string")) as string;
    if (!/Target="fontTable\.xml"/.test(relsDoc))
        relsDoc = relsDoc.replace(
            "</Relationships>",
            '<Relationship Id="rIdS237FontTable" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/></Relationships>'
        );
    zip.file("word/_rels/document.xml.rels", relsDoc);

    const reglages = await zip.file("word/settings.xml")?.async("string");
    if (reglages) {
        if (!reglages.includes("embedTrueTypeFonts")) {
            zip.file("word/settings.xml", reglages.replace(/(<w:settings\b[^>]*>)/, "$1<w:embedTrueTypeFonts/>"));
        }
    } else {
        zip.file(
            "word/settings.xml",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:embedTrueTypeFonts/></w:settings>'
        );
        zip.file(
            "[Content_Types].xml",
            types.replace(
                "</Types>",
                '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>'
            )
        );
        zip.file(
            "word/_rels/document.xml.rels",
            relsDoc.replace(
                "</Relationships>",
                '<Relationship Id="rIdS237Settings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>'
            )
        );
    }
}
