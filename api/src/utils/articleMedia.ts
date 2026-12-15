import sharp from "sharp";
import { extractText } from "./sanitize";

/**
 * Récupération des médias manquants : image et description d'un article depuis sa page
 * (balises Open Graph), logo d'un flux depuis son site.
 */

/** Longueur minimale d'une description pour qu'elle compte. */
export const MIN_DESCRIPTION_LENGTH = 30;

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

/** Largeur annoncée dans les attributs d'un nœud média (media:content width="…"). */
function attrWidth(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  const o = node as Record<string, unknown>;
  const attrs = (o.$ ?? o) as Record<string, unknown>;
  return Number(attrs.width ?? 0) || 0;
}

/** Largeur devinée d'après l'URL (WordPress -300x200, ?w=300, /thumb/…). 0 si inconnue. */
export function largeurDansUrl(url: string): number {
  const wp = url.match(/-(\d{2,4})x\d{2,4}\.(?:jpe?g|png|webp|gif|avif)(?:\?|$)/i);
  if (wp) return Number(wp[1]);
  const q = url.match(/[?&](?:w|width|resize|fit)=(\d{2,4})/i);
  if (q) return Number(q[1]);
  if (/\/(?:thumb|thumbs|thumbnail|thumbnails|small|mini|vignette)s?\//i.test(url)) return 200;
  return 0;
}

/** Variante « pleine taille » probable d'une miniature (sans suffixe de taille ni paramètre de redimensionnement). */
export function versionPleineTaille(url: string): string | null {
  let u = url.replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|gif|avif))(?=\?|$)/i, "$1");
  try {
    const x = new URL(u);
    for (const k of ["w", "h", "width", "height", "resize", "fit", "crop"]) x.searchParams.delete(k);
    u = x.toString();
  } catch {
    return null;
  }
  return u !== url ? u : null;
}

/**
 * Image d'un élément de flux : la plus grande des images proposées (pièce jointe, media:content,
 * image, première <img> du contenu) ; les miniatures (media:thumbnail) ne servent qu'en dernier recours.
 */
export function pickImage(item: AnyItem): string | null {
  const base = item.link ?? "https://example.invalid/";
  const candidats: { url: string; largeur: number; rang: number }[] = [];
  const ajouter = (raw: string | null | undefined, largeur: number, rang: number) => {
    const u = absolute(raw, base);
    if (u && !candidats.some((c) => c.url === u)) candidats.push({ url: u, largeur: largeur || largeurDansUrl(u), rang });
  };

  const enc = item.enclosure;
  if (enc?.url && (!enc.type || /^image\//i.test(enc.type) || /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(enc.url))) ajouter(enc.url, 0, 1);
  const mc = item.mediaContent;
  for (const n of Array.isArray(mc) ? mc : mc ? [mc] : []) {
    const attrs = ((n as Record<string, unknown>)?.$ ?? n) as Record<string, unknown>;
    if (attrs?.medium && attrs.medium !== "image") continue;
    if (typeof attrs?.type === "string" && !/^image\//i.test(attrs.type)) continue;
    ajouter(attrUrl(n), attrWidth(n), 1);
  }
  ajouter(attrUrl(item.itemImage), 0, 2);
  for (const key of ["contentEncoded", "content"]) {
    const html = typeof item[key] === "string" ? (item[key] as string) : null;
    const m = html?.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
    if (m) ajouter(m[1], Number(m[0].match(/width=["']?(\d+)/i)?.[1] ?? 0), 2);
  }
  ajouter(attrUrl(item.mediaThumbnail), attrWidth(item.mediaThumbnail) || 150, 3);

  if (candidats.length === 0) return null;
  // Largeur connue d'abord (la plus grande), puis l'ordre de préférence
  candidats.sort((a, b) => (b.largeur || 700) - (a.largeur || 700) || a.rang - b.rang);
  return candidats[0].url;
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

/** Largeur réelle d'une image, lue dans ses premiers octets (null si illisible). */
export async function largeurImage(url: string, timeoutMs = 6000): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { ...HEADERS, Range: "bytes=0-196607" }, redirect: "follow", signal: controller.signal });
    if (!res.ok || !/^image\//i.test(res.headers.get("content-type") ?? "")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const m = await sharp(buf, { failOn: "none" }).metadata();
    return m.width ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** En dessous de cette largeur, l'image paraît floue sur une carte plein écran de téléphone. */
export const LARGEUR_NETTE = 800;

/**
 * Remplace une image trop petite par une version plus grande : la même sans suffixe de miniature,
 * ou l'image Open Graph de la page (souvent 1200 px). Renvoie la meilleure trouvée.
 */
export async function meilleureImage(image: string | null, pageUrl: string | null, ogConnue?: string | null): Promise<string | null> {
  const candidats: { url: string; largeur: number }[] = [];
  const mesurer = async (u: string | null | undefined) => {
    if (!u || candidats.some((c) => c.url === u)) return;
    const w = await largeurImage(u);
    if (w) candidats.push({ url: u, largeur: w });
  };
  await mesurer(image);
  if (candidats[0]?.largeur && candidats[0].largeur >= LARGEUR_NETTE) return image;
  if (image) await mesurer(versionPleineTaille(image));
  if (!candidats.some((c) => c.largeur >= LARGEUR_NETTE)) {
    const og = ogConnue !== undefined ? ogConnue : pageUrl ? (await fetchPageMeta(pageUrl)).image : null;
    await mesurer(og);
  }
  if (candidats.length === 0) return image;
  candidats.sort((a, b) => b.largeur - a.largeur);
  return candidats[0].url;
}

/**
 * Complète, pour au plus `max` articles, l'image ou la description manquante depuis la page
 * de l'article, et remplace les images trop petites (miniatures) par une version plus grande.
 * Les articles non traités seront retentés à la prochaine collecte.
 */
export async function enrichMissing<T extends AnyItem>(prepared: PreparedArticle<T>[], max = 30, concurrency = 5) {
  const todo = prepared.filter((p) => p.item.link).slice(0, max);
  let index = 0;
  async function worker() {
    while (index < todo.length) {
      const p = todo[index++];
      const lien = p.item.link as string;
      if (!p.image || !p.description) {
        const metaData = await fetchPageMeta(lien);
        if (!p.description) p.description = cleanDescription(metaData.description, p.item.title);
        p.image = p.image ? await meilleureImage(p.image, lien, metaData.image) : metaData.image;
      } else {
        p.image = await meilleureImage(p.image, lien);
      }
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
      // Les grandes icônes d'abord (apple-touch-icon fait 180 px) ; le SVG est net à toute taille
      const score = (rel.includes("apple-touch-icon") ? 1180 : 0) + size + (/\.svg(\?|$)/i.test(href) ? 1500 : 0);
      ranked.push({ href, score });
    }
    // Icônes du manifeste d'application web (souvent 192 et 512 px)
    const manifest = links.find((t) => /rel=["']manifest["']/i.test(t))?.match(/href=["']([^"']+)["']/i)?.[1];
    const manifestUrl = absolute(manifest, page.finalUrl);
    if (manifestUrl) {
      try {
        const res = await fetch(manifestUrl, { headers: HEADERS, signal: AbortSignal.timeout(6000) });
        const json = res.ok ? ((await res.json()) as { icons?: { src?: string; sizes?: string }[] }) : null;
        for (const icon of json?.icons ?? []) {
          const size = Number(icon.sizes?.match(/(\d+)x\d+/)?.[1] ?? 0);
          if (icon.src) ranked.push({ href: new URL(icon.src, manifestUrl).toString(), score: 1000 + size });
        }
      } catch {
        // manifeste illisible : ignoré
      }
    }
    const tuile = meta(page.html, ["msapplication-TileImage"]);
    if (tuile) ranked.push({ href: tuile, score: 1144 });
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
