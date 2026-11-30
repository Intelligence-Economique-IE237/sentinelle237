import { Prisma } from "@prisma/client";
import { extractText } from "./sanitize";

/**
 * Règles de qualité éditoriale de Sentinelle :
 * - un article n'est publié que s'il a une image ET une description ;
 * - un flux n'est visible que s'il a un logo.
 * Avant d'écarter un article, on tente de récupérer l'image et la description
 * depuis la page de l'article (balises Open Graph), et le logo depuis le site.
 */

/** Longueur minimale d'une description pour qu'elle compte. */
export const MIN_DESCRIPTION_LENGTH = 30;

/** Flux affichables : avec un logo. */
export const FLUX_WITH_LOGO: Prisma.FluxWhereInput = { logo: { not: null }, NOT: { logo: "" } };

/** Articles affichables : image + description, et flux avec logo. */
export const ARTICLE_COMPLETE: Prisma.ArticleWhereInput = {
  image: { not: null },
  description: { not: null },
  NOT: [{ image: "" }, { description: "" }],
  flux: FLUX_WITH_LOGO,
};

/** Même règle pour les requêtes SQL brutes sur la table articles. */
export const ARTICLE_COMPLETE_SQL = Prisma.sql`
  image IS NOT NULL AND image <> '' AND description IS NOT NULL AND description <> ''
  AND flux_id IN (SELECT id_flux FROM flux WHERE logo IS NOT NULL AND logo <> '')`;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

const MAX_HTML_BYTES = 600_000;

async function fetchText(url: string, timeoutMs = 8000): Promise<{ html: string; finalUrl: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: "follow", signal: controller.signal });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type && !/html|xml/i.test(type)) return null;
    const html = (await res.text()).slice(0, MAX_HTML_BYTES);
    return { html, finalUrl: res.url || url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Vérifie qu'une URL pointe vraiment vers une image (utilisé pour les logos devinés). */
async function isImageUrl(url: string, timeoutMs = 6000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: "follow", signal: controller.signal });
    const type = res.headers.get("content-type") ?? "";
    const ok = res.ok && /^image\//i.test(type);
    await res.body?.cancel().catch(() => {});
    return ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function absolute(href: string | null | undefined, base: string): string | null {
  if (!href) return null;
  const clean = decodeEntities(href.trim());
  if (!clean || clean.startsWith("data:")) return null;
  try {
    const u = new URL(clean, base);
    return /^https?:$/.test(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripHtml(s: string) {
  return decodeEntities(s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** Valeur d'une balise <meta property|name="key" content="…">, quel que soit l'ordre des attributs. */
function meta(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const k = key.replace(/[.*+?^${}()|[\]\\:]/g, "\\$&");
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)["']`, "i");
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, "i");
    const m = html.match(re1) ?? html.match(re2);
    if (m?.[1]?.trim()) return m[1].trim();
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Articles                                                            */
/* ------------------------------------------------------------------ */

type AnyItem = Record<string, unknown> & {
  link?: string;
  title?: string;
  enclosure?: { url?: string; type?: string };
  content?: string;
  contentSnippet?: string;
};

function attrUrl(node: unknown): string | null {
  if (!node) return null;
  if (typeof node === "string") return node;
  if (Array.isArray(node)) {
    for (const n of node) {
      const u = attrUrl(n);
      if (u) return u;
    }
    return null;
  }
  if (typeof node === "object") {
    const o = node as Record<string, unknown>;
    const attrs = (o.$ ?? o) as Record<string, unknown>;
    if (typeof attrs.url === "string") return attrs.url;
    if (typeof attrs.href === "string") return attrs.href;
  }
  return null;
}

/** Image d'un élément de flux : pièce jointe, media:content/thumbnail, ou première <img> du contenu. */
export function pickImage(item: AnyItem): string | null {
  const base = item.link ?? "https://example.invalid/";
  const enc = item.enclosure;
  if (enc?.url && (!enc.type || /^image\//i.test(enc.type) || /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(enc.url))) {
    const u = absolute(enc.url, base);
    if (u) return u;
  }
  for (const key of ["mediaContent", "mediaThumbnail", "itemImage"]) {
    const u = absolute(attrUrl(item[key]), base);
    if (u) return u;
  }
  for (const key of ["contentEncoded", "content"]) {
    const html = typeof item[key] === "string" ? (item[key] as string) : null;
    const m = html?.match(/<img[^>]+src=["']([^"']+)["']/i);
    const u = absolute(m?.[1], base);
    if (u) return u;
  }
  return null;
}

/** Description lisible (texte brut), ou null si absente / trop courte / identique au titre. */
export function pickDescription(item: AnyItem): string | null {
  const raw =
    extractText(item.contentSnippet as unknown) ?? extractText(item.content as unknown) ?? extractText(item.contentEncoded as unknown);
  return cleanDescription(raw, item.title);
}

export function cleanDescription(raw: string | null | undefined, title?: string | null): string | null {
  if (!raw) return null;
  const text = stripHtml(raw);
  if (text.length < MIN_DESCRIPTION_LENGTH) return null;
  if (title && text.toLowerCase() === stripHtml(title).toLowerCase()) return null;
  return text.length > 1200 ? `${text.slice(0, 1197).trimEnd()}…` : text;
}

/** Image et description Open Graph d'une page d'article. */
export async function fetchPageMeta(url: string): Promise<{ image: string | null; description: string | null }> {
  const page = await fetchText(url);
  if (!page) return { image: null, description: null };
  const image = absolute(meta(page.html, ["og:image", "og:image:url", "twitter:image", "twitter:image:src"]), page.finalUrl);
  const description = meta(page.html, ["og:description", "twitter:description", "description"]);
  return { image, description: description ? decodeEntities(description) : null };
}

export interface PreparedArticle<T> {
  item: T;
  image: string | null;
  description: string | null;
}

/**
 * Complète, pour au plus `max` articles, l'image ou la description manquante
 * depuis la page de l'article. Les articles non traités seront retentés à la prochaine collecte.
 */
export async function enrichMissing<T extends AnyItem>(prepared: PreparedArticle<T>[], max = 30, concurrency = 5) {
  const todo = prepared.filter((p) => (!p.image || !p.description) && p.item.link).slice(0, max);
  let index = 0;
  async function worker() {
    while (index < todo.length) {
      const p = todo[index++];
      const metaData = await fetchPageMeta(p.item.link as string);
      if (!p.image) p.image = metaData.image;
      if (!p.description) p.description = cleanDescription(metaData.description, p.item.title);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  return prepared;
}

/* ------------------------------------------------------------------ */
/* Logos                                                               */
/* ------------------------------------------------------------------ */

/**
 * Cherche le logo d'un site : icône Apple, icône déclarée, puis /apple-touch-icon.png et /favicon.ico,
 * et en dernier recours l'image Open Graph de la page d'accueil (photo de chaîne Telegram, etc.).
 */
export async function findSiteLogo(candidates: (string | null | undefined)[]): Promise<string | null> {
  const origins = new Set<string>();
  const pages: string[] = [];
  for (const c of candidates) {
    if (!c || !/^https?:\/\//i.test(c)) continue;
    try {
      const u = new URL(c);
      pages.push(u.toString());
      origins.add(u.origin);
    } catch {
      // URL invalide : ignorée
    }
  }

  let ogFallback: string | null = null;
  for (const pageUrl of [...new Set([...pages, ...[...origins].map((o) => `${o}/`)])]) {
    const page = await fetchText(pageUrl);
    if (!page) continue;
    const links = [...page.html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0])
    const ranked: { href: string; score: number }[] = [];
    for (const tag of links) {
      const rel = tag.match(/rel=["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "";
      const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
      if (!href || !/icon/.test(rel)) continue;
      const size = Number(tag.match(/sizes=["'](\d+)x\d+["']/i)?.[1] ?? 0);
      const score = (rel.includes("apple-touch-icon") ? 1000 : 0) + size + (/\.svg(\?|$)/i.test(href) ? 200 : 0);
      ranked.push({ href, score });
    }
    ranked.sort((a, b) => b.score - a.score);
    for (const r of ranked) {
      const u = absolute(r.href, page.finalUrl);
      if (u && (await isImageUrl(u))) return u;
    }
    ogFallback ??= absolute(meta(page.html, ["og:image", "twitter:image"]), page.finalUrl);
  }

  for (const origin of origins) {
    for (const path of ["/apple-touch-icon.png", "/favicon.ico"]) {
      const u = `${origin}${path}`;
      if (await isImageUrl(u)) return u;
    }
  }

  if (ogFallback && (await isImageUrl(ogFallback))) return ogFallback;
  return null;
}
