import { useCallback, useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useAuth } from "@/context/AuthContext"
import { cn } from "@/lib/utils"
import { TOUR_BUREAU, TOUR_MOBILE, type TourStep } from "./tourSteps"

type Box = { top: number; left: number; width: number; height: number }

const PAD = 4
const GAP = 14
const MARGIN = 20
const DESKTOP = "(min-width: 1024px)"

/** Premier élément visible portant ce data-tour. */
function findTarget(id: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

const sameBox = (a: Box | null, b: Box | null) =>
  !a || !b
    ? a === b
    : Math.abs(a.top - b.top) < 0.5 &&
      Math.abs(a.left - b.left) < 0.5 &&
      Math.abs(a.width - b.width) < 0.5 &&
      Math.abs(a.height - b.height) < 0.5

/**
 * Visite guidée V3 (maquettes « Visite » et « VisiteBureau ») : voile sombre, découpe
 * cerclée de blanc autour de l'élément expliqué, bulle blanche avec « Étape n sur N »,
 * « Passer », points de progression, « Précédent » et « Suivant ».
 */
export function Tour({ onEnd }: { onEnd: (reason: "done" | "skip") => void; setDrawer?: (open: boolean) => void }) {
  const [desktop] = useState(() => window.matchMedia(DESKTOP).matches)
  const steps = desktop ? TOUR_BUREAU : TOUR_MOBILE
  const [index, setIndex] = useState(0)
  const step: TourStep = steps[index]
  const isLast = index === steps.length - 1
  const titleId = useId()
  const { user } = useAuth()
  const prenom = user?.pseudo.split(/\s+/)[0] ?? ""
  const titre = step.title.replace("{prenom}", prenom).replace(/, $/, "")

  const [measure, setMeasure] = useState<{ index: number; box: Box | null; missing: boolean }>({ index: -1, box: null, missing: false })
  const [popHeight, setPopHeight] = useState(200)
  const popRef = useRef<HTMLDivElement>(null)
  const current = measure.index === index ? measure : { box: null, missing: false }
  const box = step.target ? current.box : null
  const searching = Boolean(step.target) && !box && !current.missing

  const next = useCallback(() => (isLast ? onEnd("done") : setIndex((i) => i + 1)), [isLast, onEnd])
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])

  useEffect(() => {
    let raf = 0
    let scrolled = false
    const started = performance.now()
    const loop = () => {
      if (popRef.current) {
        const h = popRef.current.offsetHeight
        setPopHeight((p) => (Math.abs(p - h) > 1 ? h : p))
      }
      if (step.target) {
        const el = findTarget(step.target)
        if (el) {
          const r = el.getBoundingClientRect()
          if (!scrolled) {
            scrolled = true
            if (r.top < 60 || r.bottom > window.innerHeight - 24) el.scrollIntoView({ block: "center" })
          }
          const b = { top: r.top, left: Math.max(4, r.left), width: Math.min(r.width, window.innerWidth - Math.max(4, r.left) - 8), height: r.height }
          setMeasure((m) => (m.index === index && sameBox(m.box, b) ? m : { index, box: b, missing: false }))
        } else if (performance.now() - started > 3000) {
          setMeasure((m) => (m.index === index && m.missing ? m : { index, box: null, missing: true }))
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [index, step.target])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEnd("skip")
      else if (e.key === "ArrowRight") next()
      else if (e.key === "ArrowLeft") prev()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [next, prev, onEnd])

  useEffect(() => {
    popRef.current?.focus({ preventScroll: true })
  }, [index])

  // La visite commence en haut de l'accueil
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  const vw = window.innerWidth
  const vh = window.innerHeight
  const hole = box ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null
  const radius = Math.min(step.radius ?? 16, hole ? hole.height / 2 : 0)

  // Placement de la bulle et de sa flèche
  const width = desktop ? 360 : vw - MARGIN * 2
  let popStyle: React.CSSProperties
  let fleche: React.CSSProperties | null = null
  if (!hole) {
    popStyle = desktop
      ? { width, left: (vw - width) / 2, top: Math.max(MARGIN, (vh - popHeight) / 2) }
      : { left: MARGIN, right: MARGIN, top: Math.max(MARGIN, vh * 0.6 - popHeight / 2) }
  } else if (desktop && hole.left + hole.width <= 300) {
    // Barre latérale : bulle à droite
    const top = Math.min(Math.max(MARGIN, hole.top + hole.height / 2 - 60), vh - popHeight - MARGIN)
    popStyle = { width, left: hole.left + hole.width + GAP, top }
    fleche = { left: -7, top: Math.max(16, Math.min(popHeight - 30, hole.top + hole.height / 2 - top - 7)) }
  } else if (desktop && hole.left > vw * 0.66) {
    // Colonne de droite : bulle à gauche
    const top = Math.min(Math.max(MARGIN, hole.top + 20), vh - popHeight - MARGIN)
    popStyle = { width, left: hole.left - GAP - width, top }
    fleche = { right: -7, top: 40 }
  } else {
    const dessous = vh - (hole.top + hole.height) > popHeight + GAP + MARGIN
    const left = desktop ? Math.min(Math.max(MARGIN, hole.left + 24), vw - width - MARGIN) : MARGIN
    const pos = Math.min(Math.max(20, hole.left + hole.width / 2 - left - 7), width - 34)
    popStyle = dessous
      ? { width, left, top: hole.top + hole.height + GAP }
      : { width, left, top: Math.max(MARGIN, hole.top - GAP - popHeight) }
    fleche = dessous ? { top: -7, left: pos } : { bottom: -7, left: pos }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80]" data-tour-overlay="">
      {hole ? (
        <div
          aria-hidden
          className="pointer-events-none absolute transition-all duration-300 ease-out"
          style={{
            ...hole,
            borderRadius: radius,
            boxShadow: "0 0 0 3000px rgba(16,16,22,0.62)",
            outline: "2px solid #ffffff",
            outlineOffset: 2,
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[#101016]/62" />
      )}
      {/* Bloque les clics sur l'app pendant la visite */}
      <div className="absolute inset-0" />

      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "absolute rounded-[20px] bg-white p-5 text-[#15151c] outline-none transition-[top,left,opacity] duration-300 ease-out lg:p-6",
          searching && "opacity-0"
        )}
        style={popStyle}
      >
        {fleche && <span aria-hidden className="absolute size-3.5 rotate-45 rounded-[2px] bg-white" style={fleche} />}
        <div className="flex items-center">
          <p className="flex-1 ty-foot text-[#505055]">
            Étape {index + 1} sur {steps.length}
          </p>
          <button
            type="button"
            onClick={() => onEnd("skip")}
            className="-my-3 -mr-2 flex min-h-11 cursor-pointer items-center px-2 ty-sub font-medium text-[#4b4ba4]"
          >
            Passer
          </button>
        </div>
        <h2 id={titleId} className="mt-1 ty-t3">
          {titre}
        </h2>
        <p className="mt-2 ty-sub text-[#505055]">{step.body}</p>
        <div className="mt-5 flex items-center gap-2">
          <div aria-hidden className="flex flex-1 gap-1">
            {steps.map((s, i) => (
              <span key={s.id} className={cn("h-1.5 rounded-full", i === index ? "w-[18px] bg-[#4b4ba4]" : "w-1.5 bg-[#d2d2e8]")} />
            ))}
          </div>
          {index > 0 && (
            <button type="button" onClick={prev} className="flex min-h-11 cursor-pointer items-center px-2 ty-hl font-medium text-[#505055]">
              Précédent
            </button>
          )}
          <button type="button" onClick={next} className="flex h-11 cursor-pointer items-center rounded-full bg-[#4b4ba4] px-5 ty-hl text-white">
            {index === 0 ? "Commencer" : isLast ? "Terminer" : "Suivant"}
          </button>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Étape {index + 1} sur {steps.length} : {titre}
      </p>
    </div>,
    document.body
  )
}
