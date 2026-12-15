/** Teintes et initiales des sources (même source, même couleur partout). */
const TEINTES = ["bg-peche text-[#15151c]", "bg-sarc text-[#15151c]", "bg-pri25 text-encre"]

export function initiales(nom: string) {
  const mots = nom.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean)
  return ((mots[0]?.[0] ?? "") + (mots[1]?.[0] ?? "")).toUpperCase() || "?"
}

export function teinte(nom: string) {
  let h = 0
  for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return TEINTES[h % TEINTES.length]
}

