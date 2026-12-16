/**
 * Rubriques d'un modèle de l'utilisateur : titres de section repérés dans un Word (styles de titre)
 * ou dans un PDF (lignes courtes en capitales ou numérotées). Sans rubrique lisible, on garde
 * celles du type de note.
 */
import JSZip from "jszip";

const decoder = (s: string) =>
    s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Retire les repères ({{…}}), les numéros (1., I., A)) et les espaces superflus. */
function nettoyer(t: string) {
    return t
        .replace(/\{\{[^}]*\}\}/g, "")
        .replace(/^\s*(?:[IVXLC]+|\d+|[A-Z])[.)\-–]\s+/, "")
        .replace(/\s+/g, " ")
        .replace(/[:.]\s*$/, "")
        .trim();
}

// Le titre du document (« Note d’alerte », « Revue de presse ») n'est pas une rubrique
const plausible = (t: string) =>
    t.length >= 3 && t.length <= 70 && /\p{L}/u.test(t) && !/^(page|date|réf|ref|objet\s*:)/i.test(t) && !/^(note|revue)\b/i.test(t);

export async function rubriquesDocx(buf: Buffer): Promise<string[]> {
    const zip = await JSZip.loadAsync(buf);
    const doc = (await zip.file("word/document.xml")?.async("string")) ?? "";
    const styles = (await zip.file("word/styles.xml")?.async("string")) ?? "";

    // Styles de titre : nom « heading 1 » à « heading 3 », « Title » exclu (c'est le titre du document)
    const titres = new Set<string>();
    for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
        if (/<w:name w:val="heading [1-3]"/i.test(m[2])) titres.add(m[1]);
    }
    const trouves: string[] = [];
    for (const p of doc.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)) {
        const style = p[0].match(/<w:pStyle w:val="([^"]+)"/)?.[1];
        const texte = nettoyer(decoder([...p[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join("")));
        if (!texte) continue;
        const enGras = /<w:b\/>|<w:b w:val="(?:1|true)"\/>/.test(p[0]) && texte.length <= 60;
        if ((style && titres.has(style)) || (enGras && /^[\p{Lu}\d]/u.test(texte))) {
            if (plausible(texte) && !trouves.includes(texte)) trouves.push(texte);
        }
    }
    return trouves.slice(0, 12);
}

export async function rubriquesPdf(buf: Buffer): Promise<string[]> {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: false });
    const lignes = (Array.isArray(text) ? text : [text]).join("\n").split(/\n+/).map((l) => l.trim());
    const trouves: string[] = [];
    for (const l of lignes) {
        const numerotee = /^\s*(?:[IVXLC]+|\d+|[A-Z])[.)\-–]\s+\S/.test(l);
        const capitales = l.length <= 60 && l === l.toUpperCase() && /\p{Lu}{3}/u.test(l);
        if (!numerotee && !capitales) continue;
        const t = nettoyer(l);
        const joli = t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
        if (plausible(joli) && !trouves.includes(joli)) trouves.push(joli);
    }
    return trouves.slice(0, 12);
}

export async function rubriquesModele(buf: Buffer, type: "pdf" | "docx"): Promise<string[]> {
    try {
        const r = type === "docx" ? await rubriquesDocx(buf) : await rubriquesPdf(buf);
        // Moins de deux rubriques : ce n'est sans doute pas une structure de note
        return r.length >= 2 ? r : [];
    } catch {
        return [];
    }
}
