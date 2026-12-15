/**
 * Photo de profil : feuille d'actions (prendre, choisir, supprimer), puis recadrage circulaire.
 * La photo est recadrée et réduite dans le téléphone (512 × 512, WebP), ce qui retire aussi les
 * métadonnées (EXIF, localisation) ; le serveur la recompresse ensuite (384 px, WebP 80).
 */
import { useEffect, useRef, useState } from "react"
import type React from "react"
import { Camera, ImageIcon, Minus, Plus, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Spinner } from "./ui"

const SORTIE = 512

export function FeuillePhoto({
  ouverte,
  aPhoto,
  onFermer,
  onFichier,
  onSupprimer,
}: {
  ouverte: boolean
  aPhoto: boolean
  onFermer: () => void
  onFichier: (f: File) => void
  onSupprimer: () => void
}) {
  const camera = useRef<HTMLInputElement>(null)
  const galerie = useRef<HTMLInputElement>(null)
  const premier = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!ouverte) return
    premier.current?.focus()
    const k = (e: KeyboardEvent) => e.key === "Escape" && onFermer()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [ouverte, onFermer])

  const choisi = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ""
    if (f) onFichier(f)
  }

  return (
    <>
      <input ref={camera} type="file" accept="image/*" capture="user" className="hidden" onChange={choisi} />
      <input ref={galerie} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" onChange={choisi} />
      {ouverte && (
        <div className="fixed inset-0 z-[80]">
          <button type="button" aria-label="Fermer" className="absolute inset-0 cursor-default bg-[#101016]/45" onClick={onFermer} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-photo"
            className="absolute inset-x-2 bottom-[max(34px,env(safe-area-inset-bottom))] mx-auto flex max-w-[420px] flex-col gap-2"
          >
            <div className="overflow-hidden rounded-[14px] bg-fond">
              <p id="titre-photo" className="border-b border-ligne px-4 py-3.5 text-center ty-foot text-encre2">
                Photo de profil · JPG, PNG ou HEIC, 10 Mo au plus
              </p>
              <Action ref={premier} icone={Camera} onClick={() => camera.current?.click()}>
                Prendre une photo
              </Action>
              <Action icone={ImageIcon} onClick={() => galerie.current?.click()} dernier={!aPhoto}>
                Choisir dans la galerie
              </Action>
              {aPhoto && (
                <Action icone={Trash2} onClick={onSupprimer} danger dernier>
                  Supprimer la photo
                </Action>
              )}
            </div>
            <button type="button" onClick={onFermer} className="h-14 cursor-pointer rounded-[14px] bg-fond ty-hl text-pri">
              Annuler
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Action({
  icone: Icone,
  children,
  onClick,
  danger,
  dernier,
  ref,
}: {
  icone: typeof Camera
  children: React.ReactNode
  onClick: () => void
  danger?: boolean
  dernier?: boolean
  ref?: React.Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 ty-body hover:bg-champ",
        !dernier && "border-b border-ligne",
        danger ? "text-err" : "text-encre"
      )}
    >
      <Icone className="size-[22px]" strokeWidth={1.8} aria-hidden />
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Recadrage                                                           */
/* ------------------------------------------------------------------ */

type Etat = { zoom: number; ox: number; oy: number }

export function RecadrerPhoto({
  fichier,
  onAnnuler,
  onUtiliser,
}: {
  fichier: File
  onAnnuler: () => void
  onUtiliser: (photo: Blob) => Promise<void>
}) {
  const [url] = useState(() => URL.createObjectURL(fichier))
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [etat, setEtat] = useState<Etat>({ zoom: 1, ox: 0, oy: 0 })
  const scene = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const [D, setD] = useState(320)
  const pointeurs = useRef(new Map<number, { x: number; y: number }>())
  const pince = useRef<{ dist: number; zoom: number } | null>(null)

  useEffect(() => () => URL.revokeObjectURL(url), [url])

  useEffect(() => {
    const maj = () => setD(Math.min(320, (scene.current?.clientWidth ?? 390) - 70))
    maj()
    window.addEventListener("resize", maj)
    return () => window.removeEventListener("resize", maj)
  }, [])

  // Échelle de base : l'image couvre juste le cercle
  const s0 = dims ? Math.max(D / dims.w, D / dims.h) : 1
  const s = s0 * etat.zoom

  const borner = (e: Etat): Etat => {
    if (!dims) return e
    const sc = s0 * e.zoom
    const mx = Math.max(0, (dims.w * sc - D) / 2)
    const my = Math.max(0, (dims.h * sc - D) / 2)
    return { zoom: e.zoom, ox: Math.min(mx, Math.max(-mx, e.ox)), oy: Math.min(my, Math.max(-my, e.oy)) }
  }

  function down(e: React.PointerEvent) {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointeurs.current.size === 2) {
      const [a, b] = [...pointeurs.current.values()]
      pince.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: etat.zoom }
    }
  }
  function move(e: React.PointerEvent) {
    const prec = pointeurs.current.get(e.pointerId)
    if (!prec) return
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointeurs.current.size === 2 && pince.current) {
      const [a, b] = [...pointeurs.current.values()]
      const z = (pince.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pince.current.dist
      setEtat((x) => borner({ ...x, zoom: Math.min(4, Math.max(1, z)) }))
    } else if (pointeurs.current.size === 1) {
      setEtat((x) => borner({ ...x, ox: x.ox + e.clientX - prec.x, oy: x.oy + e.clientY - prec.y }))
    }
  }
  function up(e: React.PointerEvent) {
    pointeurs.current.delete(e.pointerId)
    if (pointeurs.current.size < 2) pince.current = null
  }

  async function utiliser() {
    if (!dims || !img.current) return
    setEnvoi(true)
    setErreur(null)
    try {
      const c = document.createElement("canvas")
      c.width = SORTIE
      c.height = SORTIE
      const ctx = c.getContext("2d")!
      ctx.imageSmoothingQuality = "high"
      const sx = (dims.w * s) / 2 - etat.ox - D / 2
      const sy = (dims.h * s) / 2 - etat.oy - D / 2
      ctx.drawImage(img.current, sx / s, sy / s, D / s, D / s, 0, 0, SORTIE, SORTIE)
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85))
      const final =
        blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9))
      if (!final) throw new Error("Compression impossible")
      await onUtiliser(final)
    } catch (err) {
      setErreur(err instanceof Error && err.message !== "Compression impossible" ? err.message : "La photo n’a pas pu être préparée.")
      setEnvoi(false)
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Recadrer la photo" className="fixed inset-0 z-[90] flex flex-col bg-black text-white">
      <div className="px-5 pt-[max(54px,env(safe-area-inset-top))] text-center">
        <p className="ty-hl">Déplacer et ajuster</p>
        <p className="mt-1 ty-foot text-[#c4c4c6]">Pince pour zoomer, glisse pour cadrer.</p>
      </div>
      <div
        ref={scene}
        className="relative mt-6 h-[min(440px,52dvh)] w-full touch-none overflow-hidden select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <img
          ref={img}
          src={url}
          alt="Photo choisie"
          draggable={false}
          onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onError={() => setErreur("Ce format n’est pas lisible ici. Choisis une photo JPG ou PNG.")}
          className="absolute max-w-none"
          style={
            dims
              ? {
                  width: dims.w * s,
                  height: dims.h * s,
                  left: `calc(50% - ${(dims.w * s) / 2 - etat.ox}px)`,
                  top: `calc(50% - ${(dims.h * s) / 2 - etat.oy}px)`,
                }
              : { opacity: 0 }
          }
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_600px_rgba(0,0,0,0.6)] outline outline-1 outline-white/90"
          style={{ width: D, height: D }}
        />
      </div>
      <div className="mx-10 mt-5 flex items-center gap-3">
        <Minus className="size-[18px]" aria-hidden />
        <label htmlFor="zoom" className="sr-only">
          Zoom
        </label>
        <input
          id="zoom"
          type="range"
          min={1}
          max={4}
          step={0.05}
          value={etat.zoom}
          onChange={(e) => setEtat((x) => borner({ ...x, zoom: Number(e.target.value) }))}
          className="flex-1 accent-[#9a9aee]"
        />
        <Plus className="size-[18px]" aria-hidden />
      </div>
      <p className="mx-7 mt-4 text-center ty-foot text-[#c4c4c6]">
        Ta photo sera optimisée avant l’envoi : 512 × 512 px, quelques dizaines de Ko, sans perte visible. Les données de
        localisation sont retirées.
      </p>
      {erreur && (
        <p role="alert" className="mx-7 mt-3 text-center ty-sub text-[#f97066]">
          {erreur}
        </p>
      )}
      <div className="flex-1" />
      <div className="flex gap-3 px-5 pb-[max(34px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onAnnuler}
          className="h-[50px] flex-1 cursor-pointer rounded-full border-[1.5px] border-white/60 ty-hl"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={() => void utiliser()}
          disabled={!dims || envoi}
          className="flex h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4b4ba4] ty-hl disabled:opacity-60"
        >
          {envoi && <Spinner />}
          Utiliser
        </button>
      </div>
    </div>
  )
}
