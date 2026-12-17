/**
 * Gabarit des e-mails Sentinelle 237, d'après le canevas « E-mails Sentinelle 237 ».
 *
 * HTML pensé pour les messageries : tableaux de mise en page, styles en ligne, pas de flexbox ni de grille.
 * Outfit est chargée quand la messagerie l'accepte (Apple Mail, iOS) ; ailleurs, Arial prend le relais.
 * Les coins arrondis disparaissent dans Outlook pour Windows, sans gêner la lecture.
 */
import { getFrontendUrl } from "../../utils/frontendUrl";

export const COULEURS = {
    pri: "#4B4BA4",
    pri12: "#E9E9F4",
    peche: "#F1B67D",
    peche25: "#FCEDDE",
    sarc25: "#E2EFF0",
    encre: "#15151C",
    encre2: "#505055",
    encre3: "#737377",
    ligne: "#E3E3E4",
    groupe: "#F3F3F4",
    blanc: "#FFFFFF",
} as const;

const C = COULEURS;
export const POLICE = "Outfit,'Segoe UI',Helvetica,Arial,sans-serif";

/** Échappe un texte destiné au HTML. */
export const esc = (t: string | number | null | undefined) =>
    String(t ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

/** Adresse d'une page de l'application. */
export const lienApp = (chemin = "/") => `${getFrontendUrl()}${chemin.startsWith("/") ? chemin : `/${chemin}`}`;

/** Un texte brut en paragraphes : lignes vides = paragraphes, retours simples = <br>. */
export function texteEnParagraphes(texte: string, style = `font-size:16px;line-height:24px;color:${C.encre2}`) {
    return texte
        .trim()
        .split(/\n{2,}/)
        .map((p) => `<p style="margin:0 0 14px;${style}">${esc(p).replace(/\n/g, "<br>")}</p>`)
        .join("");
}

export function logo(taille = 30, couleurTexte: string = C.encre) {
    const src = lienApp("/icons/logo-mark.png");
    const hauteurTexte = Math.round(taille * 0.7);
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>
<td style="padding:0 8px 0 0;vertical-align:middle"><img src="${src}" alt="" height="${taille}" style="display:block;height:${taille}px;width:auto;border:0"></td>
<td style="vertical-align:middle;font-family:${POLICE};font-size:${hauteurTexte}px;line-height:${taille}px;font-weight:600;color:${couleurTexte};white-space:nowrap">Sentinelle <span style="font-weight:300">237</span></td>
</tr></table>`;
}

/** Bouton pilule. « principal » : indigo avec la flèche dans un rond blanc ; « secondaire » : indigo pâle. */
export function bouton(texte: string, href: string, variante: "principal" | "secondaire" = "principal") {
    if (variante === "secondaire") {
        return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;display:inline-table"><tr>
<td bgcolor="${C.pri12}" style="border-radius:999px;background:${C.pri12}"><a href="${esc(href)}" style="display:inline-block;padding:14px 22px;font-family:${POLICE};font-size:15px;line-height:20px;font-weight:600;color:${C.pri};text-decoration:none;border-radius:999px">${esc(texte)}</a></td>
</tr></table>`;
    }
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;display:inline-table"><tr>
<td bgcolor="${C.pri}" style="border-radius:999px;background:${C.pri};padding:6px 6px 6px 22px">
<a href="${esc(href)}" style="font-family:${POLICE};font-size:16px;line-height:36px;font-weight:600;color:${C.blanc};text-decoration:none;white-space:nowrap">${esc(texte)}&nbsp;&nbsp;<span style="display:inline-block;width:36px;height:36px;line-height:36px;border-radius:50%;background:${C.blanc};color:${C.pri};text-align:center;font-size:18px;vertical-align:middle">&#8594;</span></a>
</td></tr></table>`;
}

export function titre(texte: string, opts: { taille?: number; couleur?: string; align?: "left" | "center" } = {}) {
    const t = opts.taille ?? 30;
    return `<h1 style="margin:0;font-family:${POLICE};font-size:${t}px;line-height:${Math.round(t * 1.15)}px;font-weight:600;letter-spacing:-0.02em;color:${opts.couleur ?? C.encre};text-align:${opts.align ?? "left"}">${esc(texte)}</h1>`;
}

/** Paragraphe : le contenu est du HTML déjà échappé par l'appelant. */
export function paragraphe(html: string, opts: { taille?: number; couleur?: string; align?: "left" | "center"; marge?: string } = {}) {
    const t = opts.taille ?? 16;
    return `<p style="margin:${opts.marge ?? "0"};font-family:${POLICE};font-size:${t}px;line-height:${Math.round(t * 1.55)}px;color:${opts.couleur ?? C.encre2};text-align:${opts.align ?? "left"}">${html}</p>`;
}

/** Bloc de couleur arrondi (en-têtes, encadrés). */
export function encart(fond: string, html: string, opts: { padding?: string; align?: "left" | "center"; rayon?: number } = {}) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr>
<td bgcolor="${fond}" style="background:${fond};border-radius:${opts.rayon ?? 20}px;padding:${opts.padding ?? "28px"};text-align:${opts.align ?? "left"};font-family:${POLICE}">${html}</td>
</tr></table>`;
}

/** Espace vertical. */
export const espace = (h: number) => `<div style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</div>`;

export const separateur = () =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.ligne};font-size:1px;line-height:1px">&nbsp;</td></tr></table>`;

/** Étapes numérotées, pastilles indigo (le HTML de chaque étape est déjà échappé). */
export function etapes(items: string[]) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${items
        .map(
            (html, i) => `<tr>
<td width="56" style="vertical-align:top;padding:0 14px 18px 0"><span style="display:inline-block;width:48px;height:30px;line-height:30px;border-radius:999px;background:${C.pri};color:${C.blanc};font-family:${POLICE};font-size:15px;font-weight:600;text-align:center">${i + 1}</span></td>
<td style="vertical-align:top;padding:4px 0 18px;font-family:${POLICE};font-size:16px;line-height:24px;color:${C.encre2}">${html}</td>
</tr>`
        )
        .join("")}</table>`;
}

/** Libellé à gauche, valeur à droite, séparés par un filet. */
export function lignes(paires: [string, string][]) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${paires
        .map(
            ([l, v], i) => `<tr>
<td style="padding:12px 0;${i < paires.length - 1 ? `border-bottom:1px solid ${C.ligne};` : ""}font-family:${POLICE};font-size:15px;color:${C.encre2}">${esc(l)}</td>
<td align="right" style="padding:12px 0;${i < paires.length - 1 ? `border-bottom:1px solid ${C.ligne};` : ""}font-family:${POLICE};font-size:15px;font-weight:600;color:${C.encre};text-align:right">${esc(v)}</td>
</tr>`
        )
        .join("")}</table>`;
}

/** Image pleine largeur, coins arrondis, lien facultatif. */
export function image(src: string, alt: string, lien?: string | null, bordure?: string) {
    const img = `<img src="${esc(src)}" alt="${esc(alt)}" width="100%" style="display:block;width:100%;max-width:100%;height:auto;border-radius:16px;${bordure ? `border:4px solid ${bordure};` : "border:0;"}">`;
    return lien ? `<a href="${esc(lien)}" style="text-decoration:none">${img}</a>` : img;
}

/** Une liste à puces indigo (HTML déjà échappé). */
export function coches(items: string[]) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${items
        .map(
            (html) => `<tr><td style="vertical-align:top;padding:0 10px 10px 0;font-family:${POLICE};font-size:16px;line-height:22px;color:${C.pri};font-weight:700">&#10003;</td><td style="padding:0 0 10px;font-family:${POLICE};font-size:15px;line-height:22px;color:${C.encre2}">${html}</td></tr>`
        )
        .join("")}</table>`;
}

export interface Pied {
    /** Liens sous le logo : [texte, adresse] */
    liens?: [string, string][];
    /** Pourquoi la personne reçoit cet e-mail (HTML déjà échappé) */
    mention?: string;
    /** Logo dans le pied de page */
    logo?: boolean;
}

function piedDePage(p: Pied) {
    const liens = (p.liens ?? [])
        .map(([t, h]) => `<a href="${esc(h)}" style="font-family:${POLICE};font-size:14px;color:${C.pri};text-decoration:none;margin:0 10px">${esc(t)}</a>`)
        .join("");
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:28px 16px 8px;text-align:center">
${p.logo === false ? "" : `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 14px"><tr><td>${logo(22)}</td></tr></table>`}
${liens ? `<p style="margin:0 0 14px">${liens}</p>` : ""}
${p.mention ? `<p style="margin:0 auto 10px;max-width:440px;font-family:${POLICE};font-size:13px;line-height:20px;color:${C.encre3}">${p.mention}</p>` : ""}
<p style="margin:0;font-family:${POLICE};font-size:13px;line-height:20px;color:${C.encre3}">Think-Do Tank Intelligence Économique 237 · Yaoundé, Cameroun</p>
</td></tr></table>`;
}

/**
 * Page complète. `contenu` est le HTML de la carte blanche.
 * `serre` : carte avec une marge intérieure de 12 px (pour un en-tête de couleur qui touche presque les bords).
 */
export function page(opts: { titre: string; preheader?: string; contenu: string; pied?: Pied; serre?: boolean }) {
    const padding = opts.serre ? "12px" : "36px 32px 32px";
    return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(opts.titre)}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600&amp;family=Tangerine:wght@700&amp;display=swap" rel="stylesheet">
<style>
body{margin:0;padding:0;background:${C.groupe}}
a{color:${C.pri}}
@media (max-width:620px){.carte{padding:24px 18px 20px !important}.serre{padding:8px !important}.exterieur{padding:16px 8px !important}}
</style>
</head>
<body style="margin:0;padding:0;background:${C.groupe}">
${opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(opts.preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.groupe}" style="background:${C.groupe}"><tr>
<td align="center" class="exterieur" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;border-collapse:separate"><tr>
<td class="${opts.serre ? "serre" : "carte"}" bgcolor="${C.blanc}" style="background:${C.blanc};border-radius:24px;padding:${padding};font-family:${POLICE};color:${C.encre}">
${opts.contenu}
</td></tr>
<tr><td>${piedDePage(opts.pied ?? {})}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** Bloc de contenu d'une carte « serrée » : marges intérieures normales. */
export const interieur = (html: string, padding = "0 20px") => `<div style="padding:${padding}">${html}</div>`;
