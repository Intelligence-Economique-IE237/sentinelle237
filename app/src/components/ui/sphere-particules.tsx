import { useEffect, useRef } from "react"

/**
 * Sphère de particules qui tourne lentement, dessinée sur un canvas.
 * Points indigo, plus pâles à l'arrière : pas de halo ni de flou.
 * Avec « réduire les animations », la sphère reste immobile.
 */
export default function SphereParticules({ points = 900, couleur = "75, 75, 164" }: { points?: number; couleur?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Répartition régulière sur la sphère (spirale de Fibonacci)
    const pts: [number, number, number][] = []
    const or = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < points; i++) {
      const y = 1 - (i / (points - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const t = or * i
      pts.push([Math.cos(t) * r, y, Math.sin(t) * r])
    }

    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let angle = 0
    let image = 0
    let visible = true

    const taille = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const { width, height } = canvas.getBoundingClientRect()
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const dessiner = () => {
      const { width, height } = canvas.getBoundingClientRect()
      ctx.clearRect(0, 0, width, height)
      const rayon = Math.min(width, height) * 0.46
      const cx = width / 2
      const cy = height / 2
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const incl = 0.35
      const ci = Math.cos(incl)
      const si = Math.sin(incl)
      for (const [x, y, z] of pts) {
        // rotation autour de l'axe vertical, puis légère inclinaison
        const x1 = x * cos + z * sin
        const z1 = -x * sin + z * cos
        const y2 = y * ci - z1 * si
        const z2 = y * si + z1 * ci
        const profondeur = (z2 + 1) / 2 // 0 à l'arrière, 1 devant
        ctx.fillStyle = `rgba(${couleur}, ${0.15 + profondeur * 0.75})`
        const r = 0.6 + profondeur * 1.3
        ctx.beginPath()
        ctx.arc(cx + x1 * rayon, cy + y2 * rayon, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const boucle = () => {
      if (visible) {
        angle += 0.0035
        dessiner()
      }
      image = requestAnimationFrame(boucle)
    }

    taille()
    dessiner()
    if (!reduit) image = requestAnimationFrame(boucle)

    const ro = new ResizeObserver(() => {
      taille()
      dessiner()
    })
    ro.observe(canvas)
    // Pas de calcul quand la sphère est hors de l'écran
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(canvas)

    return () => {
      cancelAnimationFrame(image)
      ro.disconnect()
      io.disconnect()
    }
  }, [points, couleur])

  return <canvas ref={ref} aria-hidden className="h-full w-full" />
}
